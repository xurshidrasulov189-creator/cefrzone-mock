#!/usr/bin/env python3
"""Machine check of a finished 9:16 video, run before a person or an agent watches it.

    python3 video_qa.py video.mp4 [--cuts 1.2,3.45] [--sheet sheet.jpg] [--json report.json]

--cuts   planned cut and transition times in seconds; jumps near them are not reported.
--sheet  contact sheet, one frame every 0.5 s.
FAIL lines must be fixed. LOOK lines are places to open and judge by eye.
Exit code: 0 = no FAIL, 1 = FAIL. Needs ffmpeg and numpy.
"""
import argparse
import json
import re
import subprocess
import sys

import numpy as np

W, H, BLOCK = 108, 192, 12
JUMP = 28          # mean change of a frame (0-255) that reads as a cut
BLOCK_JUMP = 70    # change of one block that reads as a pop
STILL = 0.15       # below this a frame counts as a copy of the one before


def run(args):
    return subprocess.run(args, capture_output=True, text=True, errors="replace")


def probe(path):
    out = run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path])
    if out.returncode:
        sys.exit(f"cannot read {path}: {out.stderr.strip()}")
    data = json.loads(out.stdout)
    video = next((s for s in data["streams"] if s["codec_type"] == "video"), None)
    if video is None:
        sys.exit(f"{path} has no video stream")
    audio = next((s for s in data["streams"] if s["codec_type"] == "audio"), None)
    num, den = video["avg_frame_rate"].split("/")
    return video, audio, float(num) / float(den), float(data["format"]["duration"])


def frames(path):
    cmd = ["ffmpeg", "-v", "error", "-i", path, "-map", "0:v:0", "-fps_mode", "passthrough",
           "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "gray", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W)


def spans(mask):
    """Start and end (exclusive) of every run of True."""
    edges = np.flatnonzero(np.diff(np.r_[0, mask.astype(np.int8), 0]))
    return list(zip(edges[::2], edges[1::2]))


def group(indices, gap):
    out = []
    for i in indices:
        if out and i - out[-1][-1] <= gap:
            out[-1].append(i)
        else:
            out.append([i])
    return out


def check_picture(f, fps, cuts, fail, look):
    small = f.astype(np.int16)
    step = np.abs(np.diff(small, axis=0))
    change = step.mean(axis=(1, 2))
    blocks = step.reshape(-1, H // BLOCK, BLOCK, W // BLOCK, BLOCK).mean(axis=(2, 4)).max(axis=(1, 2))
    luma, spread = small.mean(axis=(1, 2)), small.std(axis=(1, 2))

    def t(i):
        return round(float(i) / fps, 2)

    def planned(i):
        return any(abs(i / fps - c) <= 0.35 for c in cuts)

    for a, b in spans((luma < 6) & (spread < 4)):
        fail.append(f"{t(a)}s: black for {b - a} frame(s)")
    for a, b in spans((luma >= 6) & (spread < 1.5)):
        look.append(f"{t(a)}s: empty one-colour picture for {b - a} frame(s)")
    if change[: max(1, int(fps * 0.4))].max() < 0.5:
        look.append("0.0s: nothing moves in the first 0.4 s")
    for a, b in spans(change < STILL):
        if b - a >= fps * 0.7:
            look.append(f"{t(a)}s: picture frozen for {(b - a) / fps:.1f} s")

    # One frame unlike both neighbours, while the neighbours are alike: a glitch or stray flash.
    for i in range(1, len(f) - 1):
        around = np.abs(small[i + 1] - small[i - 1]).mean()
        if min(change[i - 1], change[i]) > 12 and around < 0.35 * min(change[i - 1], change[i]):
            look.append(f"{t(i)}s: single odd frame (frame {i})")

    # Photosensitivity: count opposite brightness swings inside any one second.
    swing = np.diff(luma)
    hits = [i for i in np.flatnonzero(np.abs(swing) > 25)]
    flips = [b for a, b in zip(hits, hits[1:]) if swing[a] * swing[b] < 0]
    for i in flips:
        n = sum(0 <= j - i < fps for j in flips)
        if n > 3:
            fail.append(f"{t(i)}s: strobe, {n} brightness flips within 1 s")
            break

    jumps = group([int(i) + 1 for i in np.flatnonzero((change > JUMP) | (blocks > BLOCK_JUMP))], int(fps * 0.2))
    if cuts:
        for g in jumps:
            if not planned(g[0]):
                look.append(f"{t(g[0])}s: jump that is not in the cut list")
    hard = [int(i) + 1 for i in np.flatnonzero(change > JUMP)]
    starts = [g[0] for g in group(hard, 2)]
    for a, b in zip(starts, starts[1:]):
        if b - a < fps * 0.4:
            look.append(f"{t(a)}s: shot lasts only {(b - a) / fps:.2f} s")
    return [t(g[0]) for g in jumps]


def check_sound(path, has_audio, fail, look):
    if not has_audio:
        fail.append("no sound track")
        return {}
    log = run(["ffmpeg", "-nostats", "-i", path, "-map", "0:a:0", "-af",
               "silencedetect=n=-45dB:d=0.35,ebur128=peak=true", "-f", "null", "-"]).stderr
    summary = log[log.rfind("Summary:"):]
    loud = float(re.search(r"I:\s+(-?[\d.]+|-inf) LUFS", summary)[1])
    peak = float(re.search(r"Peak:\s+(-?[\d.]+|-inf) dBFS", summary)[1])
    if not -15 <= loud <= -13:
        fail.append(f"loudness {loud} LUFS, target -14")
    if peak > -0.9:
        fail.append(f"true peak {peak} dBTP, must be -1 or lower")
    for start, length in re.findall(r"silence_end: ([\d.]+) \| silence_duration: ([\d.]+)", log):
        look.append(f"{float(start) - float(length):.2f}s: whole mix silent for {float(length):.2f} s")
    return {"lufs": loud, "true_peak": peak}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("--cuts", default="")
    ap.add_argument("--sheet")
    ap.add_argument("--json")
    a = ap.parse_args()
    cuts = [float(c) for c in a.cuts.split(",") if c.strip()]
    fail, look = [], []

    video, audio, fps, length = probe(a.video)
    w, h = video["width"], video["height"]
    if w * 16 != h * 9:
        fail.append(f"size {w}x{h} is not 9:16")
    elif h < 1920:
        look.append(f"size {w}x{h}, below 1080x1920")
    if audio and abs(float(audio.get("duration", length)) - float(video.get("duration", length))) > 0.15:
        look.append(f"sound {audio.get('duration')} s, picture {video.get('duration')} s")

    f = frames(a.video)
    jumps = check_picture(f, fps, cuts, fail, look)
    sound = check_sound(a.video, audio is not None, fail, look)
    if a.sheet:
        rows = -(-int(length * 2 + 1) // 8)
        made = run(["ffmpeg", "-y", "-v", "error", "-i", a.video, "-vf",
                    f"fps=2,scale=216:-2,tile=8x{rows}", "-frames:v", "1", "-q:v", "3", a.sheet])
        if made.returncode:
            sys.exit(f"contact sheet failed: {made.stderr.strip()}")

    report = {"video": a.video, "size": f"{w}x{h}", "fps": round(fps, 2), "seconds": round(length, 2),
              "frames": len(f), **sound, "jumps": jumps, "fail": fail, "look": look}
    if a.json:
        with open(a.json, "w") as out:
            json.dump(report, out, indent=1)
    print(f"{report['size']} {report['fps']} fps {report['seconds']} s {len(f)} frames "
          f"{sound.get('lufs')} LUFS peak {sound.get('true_peak')}")
    print("jumps:", ", ".join(map(str, jumps)) or "none")
    for line in fail:
        print("FAIL", line)
    for line in look:
        print("LOOK", line)
    print("RESULT:", "FAIL" if fail else "no machine-found faults; now watch it")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
