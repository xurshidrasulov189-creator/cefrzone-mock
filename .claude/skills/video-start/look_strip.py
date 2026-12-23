#!/usr/bin/env python3
"""Puts a new video above the last finished ones, so a repeated look is seen at once.

    python3 look_strip.py new.mp4 [--last 8] [--out look.jpg]
    python3 look_strip.py still1.png still2.png ...     (draft stills instead of a video)

One row per video: five frames from start to end; the new one is the top row.
Open the picture and judge by eye. Needs ffmpeg and Pillow.
"""
import argparse
import glob
import io
import os
import subprocess
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageDraw

ROOT = "/mnt/project-files/"
PLACES = ["target-ads/kreativ/*/*.mp4", "reels/*/*.mp4"]
MARKS = (0.02, 0.25, 0.5, 0.75, 0.95)
W, H, LABEL = 180, 320, 22


def frame(path, share):
    length = float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
        capture_output=True, text=True, check=True).stdout)
    data = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", f"{length * share:.2f}", "-i", path, "-frames:v", "1",
         "-vf", f"scale={W}:{H}:force_original_aspect_ratio=decrease", "-f", "image2pipe", "-c:v", "png", "-"],
        capture_output=True).stdout
    return Image.open(io.BytesIO(data)).convert("RGB") if data else Image.new("RGB", (W, H))


def still(path):
    image = Image.open(path).convert("RGB")
    image.thumbnail((W, H))
    return image


def recent(skip, count):
    files = [f for place in PLACES for f in glob.glob(ROOT + place)]
    files = [f for f in files if ".eski." not in f and os.path.realpath(f) != skip]
    return sorted(files, key=os.path.getmtime, reverse=True)[:count]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("new", nargs="+")
    parser.add_argument("--last", type=int, default=8)
    parser.add_argument("--out", default="look.jpg")
    args = parser.parse_args()

    is_video = args.new[0].lower().endswith((".mp4", ".mov", ".webm"))
    old = recent(os.path.realpath(args.new[0]), args.last)
    videos = args.new[:1] + old if is_video else old
    with ThreadPoolExecutor(4) as pool:
        frames = list(pool.map(lambda job: frame(*job), [(v, m) for v in videos for m in MARKS]))
    rows = [(os.path.basename(v), frames[i * len(MARKS):(i + 1) * len(MARKS)]) for i, v in enumerate(videos)]
    if not is_video:
        rows.insert(0, ("draft", [still(p) for p in args.new[:len(MARKS)]]))

    sheet = Image.new("RGB", (len(MARKS) * W, len(rows) * (H + LABEL)), "#777")
    draw = ImageDraw.Draw(sheet)
    for r, (name, images) in enumerate(rows):
        top = r * (H + LABEL)
        draw.text((6, top + 5), ("NEW  " if r == 0 else "") + name, fill="#ff0" if r == 0 else "#fff")
        for c, image in enumerate(images):
            sheet.paste(image, (c * W + (W - image.width) // 2, top + LABEL))
    sheet.save(args.out, quality=88)
    print(args.out, len(rows), "rows")


if __name__ == "__main__":
    main()
