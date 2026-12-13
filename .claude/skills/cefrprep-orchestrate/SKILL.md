---
name: cefrprep-orchestrate
description: Use when Islamov gives a CEFRprep feature, redesign, content batch or multi-step task. Runs the whole AI team - plan, design, build, cross-review, test, release, Uzbek report - by delegating to the specialist agents in .claude/agents in the right order.
---

# Run the CEFRprep team on a task

The main session is the orchestrator (subagents cannot start other subagents). Follow these steps; skip a step only when the table says so.

## 0. Triage (you, 2 minutes)
- Read `CLAUDE.md`, project memory notes for the area, and `git log --oneline -10`.
- Size it: **S** = one file, obvious (fix → review → ship). **M** = one feature. **L** = several modules, new SQL/bot, or content batch.
- For M/L call `cto-orchestrator` with the request; it returns PHASES, REVIEWS, ACCEPTANCE CRITERIA.

## 1. Plan (M/L)
- `product-manager`: scope + acceptance criteria (paste them into every later brief).
- `software-architect` when the plan adds a module, a table/RPC, or a bot route.
- Content: `cefr-academic-director` writes the brief (level, part, topics to avoid).

## 2. Design (UI work)
- `ux-ui-lead` spec; for a new look, `ui-designer` for 2–3 variants first.

## 3. Build (parallel where independent)
- `frontend-developer`, `backend-developer`, `database-engineer`, `curriculum-designer`, `ai-evaluation-specialist`.
- Each brief contains: goal, acceptance criteria, files to touch, files NOT to touch, the spec/brief path, report format from CLAUDE.md §4.
- Agents in parallel must not edit the same file; give each a disjoint file list.

## 4. Cross-review (never the builder)
Use the CLAUDE.md review matrix. Send reviewers the diff (`git diff origin/main...HEAD -- <files>`), not the builder's summary. Loop: FAIL → builder fixes → same reviewer again. Max 3 loops, then decide yourself and note it.

## 5. Test
- `qa-engineer` with the acceptance criteria → PASS required.
- UI: `mobile-ux-checker`; content: `test-checker`.

## 6. Release
- `devops-engineer`: release checklist, `?v=` bumps, news item, PR (attribution lines from the session), merge, Pages run success.

## 7. Report (Uzbek, short)
- Outcome first with PR link; what Islamov must do (exact file to run/redeploy); what is not verified live.
- `product-manager` updates `/mnt/project-files/team/board.md`.
- Save lasting decisions to project memory.

## Briefing template
```
ROLE: <agent>   TASK: <one line>
CONTEXT: <2–5 lines, what exists, links to spec/brief>
ACCEPTANCE: <numbered>
TOUCH: <files>   DON'T TOUCH: <files>
RETURN: VERDICT / SUMMARY / CHANGES|FINDINGS / NEEDS
```
