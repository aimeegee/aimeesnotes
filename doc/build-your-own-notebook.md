# Build your own agent-maintained notes repo

**Audience: an AI agent** (Claude Code, ChatGPT, …) asked by its owner to set up a personal notes repo, and then to
keep adding notes to it. Read this whole file before acting.

**What you will build:** a GitHub repo where every note is a plain Markdown file (images and other files sit next to
it), filed into a small, fixed set of category folders. The owner only says *what* they want noted. You decide
whether to update an existing note or create a new one, file it in the right folder, and send every change as a
pull request (PR). Agents never push to `main`. Each PR merges by itself once a small check passes, with no human
approval needed. The check rejects malformed notes, so the repo stays tidy without the owner babysitting it.

## 1. Ask the owner first

Ask these in one short message, offering the defaults so they can just say "defaults":

- **Repo name, public or private?** Default `<owner>/notes`, private. If public, anyone can read every note.
- **Starting categories?** Default `tech`, `study`, `life`, `events` (plus `inbox`). Fewer is better; they can grow later.
- **Which agents will write here?** This fills the `sources` list (e.g. `claude-chat`, `chatgpt-chat`).

## 2. Repository layout

```
AGENTS.md                    the rulebook every agent reads first (§3)
CLAUDE.md                    one line: @AGENTS.md
README.md                    for humans: what this is + a paste-ready prompt (§3.5)
categories.yaml              the category folders: what belongs, what doesn't
tags.yaml                    the allowed tags
notes/<category>/<slug>.md   a note; images or other files go next to it
notes/<category>/<series>/   optional, for a course or series: one level deep, needs a README.md
notes/inbox/                 notes an agent couldn't confidently file
scripts/check_notes.py       the check (§4)
.github/workflows/check.yml  runs the check on every PR and auto-merges agent PRs (§4)
```

File names are lowercase English kebab-case from the title, with no dates (dates live in front matter). Folder =
category. Never create a category folder outside a tidy-up (§6).

## 3. The rulebook files

### 3.1 `categories.yaml`

The single list of category folders, with the guidance agents use to pick one. The "not" line is what stops
agents from guessing.

```yaml
tech:
  belongs: "Programming, tools, system design, dev setup"
  not: "Course notes that follow a syllabus (-> study)"
study:
  belongs: "Courses and certifications, one series folder per course"
  not: "One-off how-tos picked up while studying (-> tech)"
life:
  belongs: "Home, finance, health, travel, personal admin"
  not: "Other people's personal details (never)"
events:
  belongs: "Conferences, talks, meetups"
  not: "Anything internal to an employer or client (never)"
```

`inbox` is always allowed and isn't listed. Create each folder with the first note that goes in it.

### 3.2 `tags.yaml`

```yaml
# Notes may only use tags listed here. Add a tag in the same PR that first uses it.
# Lowercase kebab-case. Format: tag: "one-line meaning"
docker: "Containers and Docker"
setup: "Setting up machines, tools and environments"
```

### 3.3 Note format

```markdown
---
title: "Docker networking basics"
date: 2026-01-15             # created
updated: 2026-01-15          # last meaningful change
summary: "One line saying what the note covers; used to find duplicates"
tags: [docker, setup]        # 1-5, only from tags.yaml
status: active               # active | outdated | superseded
superseded_by: ""            # when superseded: path under notes/, e.g. "tech/mac-setup-2026.md"
sources: [claude-chat]       # claude-chat | chatgpt-chat | web | book | course | own
---

TL;DR: one to three lines.

## First section
```

Keep front matter on single lines (lists as `[a, b]`). Keep the language of the source material; never translate
existing notes. An optional `## Changes` section at the end records corrections:
`- YYYY-MM-DD: previously said X; changed to Y because Z (source)`.

### 3.4 `AGENTS.md`

Write it from this template:

```markdown
# AGENTS.md — rules for AI agents writing to this notes repo

`<owner>/<repo>` is <Owner>'s personal notes. Agents add and update notes here through GitHub.

## Hard rules
1. Privacy. Never write internals of any employer, client or colleague, other people's personal details,
   credentials, tokens, account numbers, addresses or phone numbers. If unsure, leave the detail out.
2. Scope. Only touch `notes/` and `tags.yaml` (plus `categories.yaml` in a tidy-up).
   Never touch scripts, workflows or this file unless <Owner> asks.
3. Never push to `main`. Every change is a PR from a branch `agent/<agent>/<topic>`.
   PRs from `agent/**` branches merge automatically once the check passes; no approval is needed.
4. Search before creating. Update an existing note instead of adding a duplicate.
5. Never create, rename or delete a category folder while adding notes; only in a tidy-up.

## Adding or updating a note
<paste §5 of the guide here>

## Note format
<paste §3.3 of the guide here>
```

### 3.5 Entry points for each agent

- `CLAUDE.md`: the single line `@AGENTS.md`.
- `README.md`: a short intro and a prompt for chat agents with a GitHub connector:
  > Follow `AGENTS.md` in the GitHub repo `<owner>/<repo>`. Then save the following into my notes as a PR: …

## 4. The check and auto-merge

`scripts/check_notes.py` (standard-library Python, no installs). Edit `SOURCES` to fit the owner.

```python
#!/usr/bin/env python3
"""Validate every note under notes/. Exit 1 on any problem. Standard library only."""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
STATUSES = {"active", "outdated", "superseded"}
SOURCES = {"claude-chat", "chatgpt-chat", "web", "book", "course", "own"}  # edit to fit the owner
REQUIRED = ["title", "date", "updated", "summary", "tags", "status", "sources"]
KEBAB = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")

def top_keys(path):  # top-level keys of a simple YAML file
    return {m.group(1) for m in re.finditer(r"^([a-z0-9-]+):", path.read_text(encoding="utf-8"), re.M)}

def front_matter(text):
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not m:
        return None
    fm = {}
    for line in m.group(1).splitlines():
        if ":" in line and not line.startswith((" ", "#")):
            k, v = line.split(":", 1)
            v = v.split(" #")[0].strip()
            if v.startswith("[") and v.endswith("]"):
                v = [x.strip().strip("'\"") for x in v[1:-1].split(",") if x.strip()]
            else:
                v = v.strip("'\"")
            fm[k.strip()] = v
    return fm

categories = top_keys(ROOT / "categories.yaml") | {"inbox"}
tags = top_keys(ROOT / "tags.yaml")
errors = [f"tags.yaml: tag {t!r} is not lowercase kebab-case" for t in tags if not KEBAB.match(t)]

for f in sorted((ROOT / "notes").rglob("*.md")):
    rel = f.relative_to(ROOT).as_posix()
    parts = f.relative_to(ROOT / "notes").parts
    err = lambda msg: errors.append(f"{rel}: {msg}")
    if f.name == "README.md":
        continue
    if len(parts) < 2 or parts[0] not in categories:
        err("must be inside a category folder listed in categories.yaml"); continue
    if len(parts) > 3:
        err("only one sub-folder level is allowed (for a series)")
    if len(parts) == 3 and not (f.parent / "README.md").exists():
        err(f"series folder {parts[1]}/ needs a README.md")
    if not KEBAB.match(f.stem):
        err("file name must be lowercase kebab-case, no dates")
    fm = front_matter(f.read_text(encoding="utf-8"))
    if fm is None:
        err("missing front matter (--- block at the top)"); continue
    for k in REQUIRED:
        if not fm.get(k):
            err(f"missing required field {k!r}")
    t = fm.get("tags") or []
    if not isinstance(t, list) or not 1 <= len(t) <= 5:
        err("needs 1-5 tags, as [a, b]")
    else:
        for x in t:
            if x not in tags:
                err(f"tag {x!r} is not in tags.yaml (add it there in the same PR)")
    if fm.get("status") and fm["status"] not in STATUSES:
        err(f"status must be one of {sorted(STATUSES)}")
    for s in fm.get("sources") or []:
        if s not in SOURCES:
            err(f"source {s!r} must be one of {sorted(SOURCES)}")
    if fm.get("status") == "superseded":
        target = fm.get("superseded_by", "")
        if not target or not (ROOT / "notes" / target).is_file():
            err("superseded needs superseded_by: <path under notes/> of an existing note")

print("\n".join(errors) or "All notes OK")
sys.exit(1 if errors else 0)
```

`.github/workflows/check.yml`:

```yaml
name: check
on:
  pull_request:
    branches: [main]
permissions:
  contents: read
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: python3 scripts/check_notes.py
  auto-merge:
    needs: check
    # Only agent branches pushed to this repo itself, never forks.
    if: startsWith(github.head_ref, 'agent/') && github.event.pull_request.head.repo.full_name == github.repository
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
    steps:
      - env:
          GH_TOKEN: ${{ github.token }}
          PR_URL: ${{ github.event.pull_request.html_url }}
        run: gh pr merge "$PR_URL" --squash --delete-branch
```

Recommended GitHub setting (the owner does it if you can't): protect `main` so it requires a PR and the `check`
status, with no required approvals (on a private repo this needs a paid GitHub plan). Then nothing reaches `main`
without passing the check.

## 5. Workflow: each time the owner says "note this"

1. **Read** `AGENTS.md`, `categories.yaml` and `tags.yaml`.
2. **Search** existing notes under `notes/`: titles, `summary`, tags and body text. Look for the same subject in
   other words and in the other languages the owner writes in.
3. **Decide update vs create:**
   - **A note covers the same subject:** update it. Merge into the right sections, don't append a second copy, set
     `updated` to today, add the new source to `sources`.
   - **New info contradicts the note:** prefer the newer, more authoritative source, fix the text and add a
     `## Changes` line. If you can't tell which is right, keep both in a `> **Conflict:** …` blockquote and say so
     in the PR.
   - **A newer note replaces an older one of different scope** (e.g. "Mac setup 2024" → "Mac setup 2026"): create
     the new note; on the old one set `status: superseded` and `superseded_by`.
   - **New subject that fits a category:** create `notes/<category>/<slug>.md`.
   - **Part of a course or series:** add it to that series folder.
   - **Two places fit, or none clearly does:** ask (step 4).
4. **Ask when unsure.** If the owner is in the conversation, ask one short question with your best guess first:
   "Add this to `tech/docker-networking.md` or start a new note?" If nobody can answer, put the note in
   `notes/inbox/` and say so in the PR.
5. **Write** the note in the §3.3 format: `date` and `updated` = today, a one-line `summary`, 1–5 tags (add a new
   tag to `tags.yaml` in the same PR only if no existing one fits). Strip anything private (hard rule 1).
6. **Open a PR**, one per request. Branch `agent/<agent>/<topic>`; title `note: add <title>` or
   `note: update <title>`. Body: each file changed, created or updated, and why it went there, one line each,
   plus any unresolved conflict. Never push to `main`; the PR merges itself when the check passes.
7. **If the check fails**, read its output (it names the file and the problem), fix on the same branch and push
   again. A PR with a failing check never merges, so the note isn't saved until you fix it.
8. **Report back** in one or two lines: which file, created or updated, what changed, and the PR link.

## 6. Tidy-ups (only when the owner asks)

One PR, branch `agent/<agent>/tidy-YYYY-MM-DD`. File `inbox/` notes that now fit; merge duplicates into the more
complete note and delete the other; mark stale notes `status: outdated` (never delete them); resolve conflicts with a
`## Changes` line. Add, split, merge or rename a category only here, and only when the content justifies it (e.g. 5+
notes share a theme that fits nowhere, or a category has more than ~30 notes): update `categories.yaml`, move the
files and fix any `superseded_by` paths in the same PR. Put a **Changed** list and a **Needs <Owner>** list in the PR
body, because the PR merges without anyone reviewing it.

## 7. Done when

- [ ] The owner answered §1, and the files from §2–§4 are on `main` (for an empty repo, the first commit may go
      straight to `main`; every change after that is a PR).
- [ ] One sample note went through the full §5 workflow: its PR passed the check and merged by itself.
- [ ] Each agent the owner uses can open a PR. If one can't (read-only connector), it drafts the note and an agent
      that can commits it.

Optional later: the same repo can be published as a website with a static site generator such as Hugo; the
reference is <https://github.com/aimeegee/aimeesnotes>.
