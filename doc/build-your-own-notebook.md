# Build your own agent-maintained notes repo

**Audience: an AI agent** (Claude Code, ChatGPT, …) asked by its owner to set up a personal notes repo like this one,
and then to keep adding notes to it. Read this whole file before acting.

**What you will build:** a GitHub repo of Markdown notes, published as a small static website with search. The owner
only says *what* they want noted; you decide whether to update an existing note or create a new one, file it in the
right folder, and send every change as a pull request (PR). Agents never push to `main`. Each PR merges by itself
once the build check passes, with no human approval needed. The check rejects malformed notes, so the repo stays
tidy without the owner babysitting it.

**Reference implementation:** <https://github.com/aimeegee/aimeesnotes>, commit
`1442c9f01fbd47e0959b25cdb345ced6842597df`. When this guide says "copy from the reference", copy that file from that
commit and apply the edits listed. Copy structure and code only, never note contents.

---

## 1. Ask the owner first

Before creating anything, ask these in one short message (offer the defaults so they can just say "defaults"):

| Question | Default |
|---|---|
| Repo name, and public or private? | `<owner>/notes`, public. **Public means every note is readable by anyone.** Free GitHub Pages needs a public repo on a personal free plan. |
| Website, or just Markdown in GitHub? | Website (Hugo + GitHub Pages). Without it, skip §4 and the CI build. |
| Merge mode | **Auto-merge:** every change is a PR from an `agent/**` branch that merges by itself once the check passes, no approval needed. Alternative: **review**, where the owner merges each PR. Either way, agents never push to `main`. |
| Starting categories | `tech`, `study`, `life`, `events` (+ `inbox`). Fewer is better; they can grow later. |
| Note languages | Whatever the owner writes in; mixed is fine. |
| Which agents will write here | Used to fill the `sources` list (e.g. `claude-chat`, `chatgpt-chat`). |

Record the answers in the repo (`AGENTS.md`, `data/categories.yaml`), not only in your memory: other agents must
find them.

## 2. Repository layout

```
AGENTS.md                      the rulebook every agent reads first (§3)
CLAUDE.md                      one line: @AGENTS.md
README.md                      for humans: what this is, how to ask an agent to save a note
content/
  _index.md                    title: "<Owner>'s Notes"
  <category>/_index.md         title: "<Category>"   (one per category)
  <category>/<kebab-slug>.md   a note
  <category>/<slug>/index.md   a note with images (images sit next to it)
  study/<series>/_index.md     optional series sub-folder, one level deep, notes ordered by weight: 1, 2, …
  inbox/_index.md              notes an agent couldn't file; never rendered (§3.4)
data/categories.yaml           category registry: drives nav, home page and validation
data/tags.yaml                 allowed tags
doc/content-structure.md       which folder a note goes in (§3.2)
doc/agent-guides/add-note.md   procedure for adding/updating a note (§5)
doc/agent-guides/tidy-notes.md procedure for tidy-ups (§6)
doc/tidy-log.md                log of tidy-ups
archetypes/default.md          note template (§3.5)
config/_default/hugo.yaml      site config        ─┐
layouts/, assets/              templates, CSS, JS  ├ website only (§4)
.github/workflows/             check + deploy     ─┘
Makefile                       make new / run / check
```

Rules: folder = category; no dates in file names (dates live in front matter); file names are English kebab-case
from the title; never create a category folder outside a tidy-up.

## 3. The rulebook files

### 3.1 `AGENTS.md`

Write it from this template. Keep it short: it is the entry point, and details live in the guides.

```markdown
# AGENTS.md — rules for AI agents writing to this notebook

`<owner>/<repo>` is <Owner>'s personal knowledge notebook<, published at <site URL>>.
Agents add and tidy notes here through GitHub. <The repo and site are public: anyone can read every commit.>

## Hard rules
1. Privacy. Never write internals of any employer, client or colleague; other people's personal details;
   credentials, tokens, account numbers, addresses or phone numbers. If unsure, leave the detail out.
2. Scope. Only touch `content/`, `data/tags.yaml`, and (in a tidy-up) `data/categories.yaml`,
   `doc/content-structure.md`, `doc/tidy-log.md`. Never touch layouts, config, CI or this file unless <Owner> asks.
3. Branch + PR. Work on a branch `agent/<agent>/<topic>` and open a PR into `main`. Never push to `main`.
   PRs from `agent/**` branches merge automatically once the build check passes; no approval is needed.
   <Review mode instead: <Owner> reviews and merges every PR.>
4. Search before creating. Update an existing note instead of adding a duplicate.
5. No structure changes while adding notes. Categories change only in a tidy-up.

## What to read
| Task | Read |
|---|---|
| Add or update a note | doc/agent-guides/add-note.md |
| Tidy up (only when <Owner> asks) | doc/agent-guides/tidy-notes.md |
| Which folder? | doc/content-structure.md |
| Which tags? | data/tags.yaml |

## Note format
<paste §3.5 here>
```

### 3.2 `doc/content-structure.md` and `data/categories.yaml`

`data/categories.yaml` is the machine-readable list; `doc/content-structure.md` is the guidance. Keep them in sync.

```yaml
# data/categories.yaml
- name: tech
  description: "Programming, tools, system design, dev setup"
- name: study
  description: "Structured courses and certifications, as series sub-folders"
- name: life
  description: "Home, finance, health, travel, personal admin"
- name: events
  description: "Conferences, talks, meetups"
```

In `doc/content-structure.md`, give each category one table row: **what belongs**, **what doesn't (and where it goes
instead)**, and 1–2 example slugs. The "what doesn't" column is what stops agents from guessing. Add two rules:

- **File by topic, not by origin.** A chat about Docker goes in `tech/`; that it came from a chat goes in `sources`.
- A **Change history** list at the bottom, one dated line per structure change.

### 3.3 `data/tags.yaml`

```yaml
# Notes may only use tags listed here. Add a tag here in the same PR that first uses it.
# Lowercase kebab-case. Format — tag: one-line meaning
docker: "Containers and Docker"
setup: "Setting up machines, tools and environments"
```

Seed it with 5–10 tags from the first notes. Prefer reusing tags over adding near-duplicates.

### 3.4 `content/inbox/_index.md`

```yaml
---
title: "Inbox"
# Notes an agent couldn't confidently file. Never rendered. Still visible in a public repo.
cascade:
  build: { render: never, list: never, publishResources: false }
build: { render: never, list: never }
---
```

### 3.5 Note format (`archetypes/default.md`)

```yaml
---
title: "Docker networking basics"
date: 2026-01-15             # created
updated: 2026-01-15          # last meaningful change
summary: "One line; used by search and duplicate detection"
tags: [docker, networking]   # 1–5, only from data/tags.yaml
status: active               # active | outdated | superseded
superseded_by: ""            # required when superseded, e.g. "/tech/mac-setup-2026"
sources: [claude-chat]       # e.g. claude-chat | chatgpt-chat | web | book | course | own
aliases: []                  # old URLs, when a note moves or is merged
draft: false
---

TL;DR: 1–3 lines.

## First section
```

Body: TL;DR, then `##` sections. Optional `## Changes` at the end records corrections:
`- YYYY-MM-DD: previously said X; changed to Y because Z (source)`. Keep the source language; never translate
existing notes.

### 3.6 Agent-specific entry points

- `CLAUDE.md`: the single line `@AGENTS.md`.
- Optional Claude Code skills, `.claude/skills/add-note/SKILL.md` and `.claude/skills/tidy-notes/SKILL.md`, each
  only saying "Follow `AGENTS.md` and `doc/agent-guides/<guide>.md` exactly; this skill adds no rules." Never copy
  rules into a skill: two copies drift.
- `README.md`: a paste-ready prompt for chat agents with a GitHub connector:
  > Follow `AGENTS.md` in the GitHub repo `<owner>/<repo>`. Then save the following into my notebook as a PR: …

## 4. The website (skip if the owner chose Markdown only)

Hugo with its own small templates: no theme, no npm, no new dependencies.

1. **Copy from the reference:** `layouts/` (all files), `assets/css/main.css`, `assets/js/search.js`,
   `archetypes/default.md`, `Makefile`, `.github/workflows/check.yml`, `.github/workflows/deploy.yml`,
   `config/_default/hugo.yaml`, `.gitignore`.
2. **Edit** `config/_default/hugo.yaml`: `baseURL` (`https://<owner>.github.io/<repo>/`), `title`, `timeZone`.
   Keep `buildFuture: true`, `frontmatter.lastmod: [updated, lastmod, date]` and `outputs.home: [html, json, rss]`.
3. **Edit** `layouts/_partials/validate.html`: set `$sources` to the owner's source list.
4. **Auto-merge mode (default):** keep `check.yml` and `deploy.yml` as they are. The `auto-merge` job squash-merges
   PRs from `agent/**` branches of the repo itself (never forks) once `build` passes. **Review mode:** delete the
   `auto-merge` job from `check.yml`, and in `deploy.yml` drop the `workflow_run` trigger and its `if:` (a normal
   merge to `main` triggers `push`).
5. **GitHub settings** (the owner does these if you can't): Settings → Pages → Source: **GitHub Actions**.
   Recommended: protect `main` (require a PR and the `build` check, no required approvals), so nothing reaches
   `main` without a PR.

What the pieces do, in case you rebuild rather than copy:

- `validate.html` runs once per build (called from `home.html`) and calls `errorf`, failing the build, when a note:
  is outside a registered category folder; is in a sub-folder without `_index.md` or more than one level deep; lacks
  `title`, `date`, `updated`, `summary`, `status` or `sources`; has 0 or more than 5 tags, or a tag not in
  `data/tags.yaml`; has an invalid `status` or `sources` value; is `superseded` without a valid `superseded_by`.
  It also fails on a non-kebab-case tag in `data/tags.yaml` and on a category with no `_index.md`.
- `home.json` writes `/index.json` (title, url, summary, tags, category, updated, status, plain text).
  `search.js` (~70 lines, vanilla) fetches it on first focus and does case-insensitive substring matching, which
  also works for Chinese and other CJK text. Ranking: title > tags > summary > content.
- Nav and home page are generated from `data/categories.yaml`, so adding a category needs no template change.
- Note pages show a banner when `status` is `outdated` or `superseded`, and a table of contents when there are
  3+ headings.
- `check.yml` builds every PR with a pinned Hugo version. `deploy.yml` builds `main` and deploys with
  `actions/upload-pages-artifact` + `actions/deploy-pages` (no long-lived tokens, no `gh-pages` branch).
- Gotcha: a merge done with `GITHUB_TOKEN` does not trigger other workflows. That is why the auto-merge setup
  deploys via `workflow_run`.

## 5. Operating workflow: "note this"

Each time the owner says what to note, do this. Put the same steps in `doc/agent-guides/add-note.md`.

1. **Read** `AGENTS.md`, `doc/content-structure.md` and `data/tags.yaml`.
2. **Search** existing notes: titles, `summary`, tags and body text under `content/`. Look for the same subject in
   other words and in the other languages the owner writes in.
3. **Decide update vs create:**

   | Situation | Action |
   |---|---|
   | A note covers the same subject | **Update it.** Merge into the right sections; don't append a second copy. Set `updated` to today; add the new source to `sources`. |
   | New info contradicts the note | Prefer the newer, more authoritative source; fix the text; add a `## Changes` line. If you can't tell which is right, keep both in a `> **Conflict:** …` blockquote and say so in the PR. |
   | A newer note replaces an older one of different scope (e.g. "Mac setup 2024" → "Mac setup 2026") | New note; on the old one set `status: superseded` and `superseded_by`. |
   | New subject that fits a category | **Create** `content/<category>/<kebab-slug>.md`. |
   | Part of a course or series | Add to that series folder with the next `weight`. |
   | Two places fit, or none clearly does | **Ask** (step 4). |

4. **Ask when unsure.** If the owner is in the conversation, ask one short question with your best guess first:
   "Add this to `tech/docker-networking` or start a new note?" If nobody can answer (unattended run), put the note
   in `content/inbox/` with `draft: true` and say so in the PR. Never invent a category folder.
5. **Write** the note: all front matter fields, `date`/`updated` = today, a one-line `summary` that says what the
   note covers, 1–5 tags (add a new tag to `data/tags.yaml` in the same PR only if no existing tag fits), TL;DR
   then `##` sections. Strip anything private (hard rule 1).
6. **Open a PR**, one per request:
   - Branch `agent/<agent>/<topic>`; title `note: add <title>` or `note: update <title>`.
   - Body: each file changed, whether it was created or updated, and why it went there (one line each); any
     conflict you couldn't resolve; "Suggest a tidy-up: <reason>" if `inbox/` holds 5+ notes or a category
     has more than ~30.
   - Never push to `main`, even for a one-line fix. The PR merges by itself once the check passes; don't wait for
     the owner's approval.
7. **If the check fails**, read its log (it names the file and the problem), fix on the same branch, push again.
   A PR with a red check never merges, so the note isn't saved until you fix it.
8. **Report back** in one or two lines: which file, created or updated, what changed, and the PR link.

Privacy check before every PR: no employer or client internals; no names or personal details of other private
people; no passwords, tokens, keys, account or card numbers, addresses or phone numbers.

## 6. Tidy-ups (only when the owner asks)

One PR per tidy-up, branch `agent/<agent>/tidy-YYYY-MM-DD`. Copy `doc/agent-guides/tidy-notes.md` from the reference.
In short: file `inbox/` notes that now fit; merge duplicates into the more complete note (delete the other and add
its old URL to the survivor's `aliases`); mark stale notes `status: outdated` (never delete them); set
`superseded`; resolve conflicts with a `## Changes` line. Category changes (add, split, merge, rename) happen
**only** here, and only when content justifies it (e.g. 5+ notes share a theme that fits nowhere, or a category has
more than ~30 notes). Update `data/categories.yaml`, `doc/content-structure.md`, the folders and `_index.md` files,
and moved notes' `aliases`, all in the same PR. Append a dated entry to `doc/tidy-log.md` with **Changed** and
**Needs <Owner>** lists, and use it as the PR body.

## 7. Bootstrap checklist

- [ ] Owner answered §1.
- [ ] Repo created; files from §2–§4 committed in one initial PR (or the first commit of an empty repo).
- [ ] Every category in `data/categories.yaml` has `content/<category>/_index.md` and a row in
      `doc/content-structure.md`.
- [ ] One sample note added through the full §5 workflow, and the check passed on its PR.
- [ ] Website only: Pages source set to GitHub Actions, and the site loads at `https://<owner>.github.io/<repo>/`
      after the first merge.
- [ ] Each agent the owner uses can open a PR. If one can't (read-only connector), it drafts the note and an agent
      that can (e.g. Claude Code) commits it.
