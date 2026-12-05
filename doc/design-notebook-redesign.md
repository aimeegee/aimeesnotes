# Notebook Redesign — Design

Date: 2026-12-05 · Status: **approved, implemented 2026-12-06**

## 1. Intent

`aimeesnotes` is Aimee's **personal** knowledge notebook, published as a public Hugo site on GitHub Pages.
The goal is to let any AI agent (Claude, ChatGPT, Muse — all connected through GitHub) summarise knowledge or
conversations into the notebook **without supervision**, while the notebook stays tidy, searchable and free of
anything private.

## 2. Goals / non-goals / anti-goals

**Goals**
- One tool-agnostic rulebook every agent follows when writing notes.
- A clear category structure, described in one doc, that can evolve through deliberate "tidy-ups".
- Rules for outdated, duplicate and conflicting notes.
- A simple, GitHub-like site with search; easy to open, find and read notes.
- Deploys work again, with no long-lived tokens.

**Non-goals**
- Fancy UI, comments, analytics, multi-language site.
- Private notes. Everything merged to `main` is public. (Drafts in `inbox/` are not rendered, but they are still
  visible in the public repo.)

**Anti-goals (failure even if it "works")**
- Any employer, client or third-party private info, or credentials, reaching the repo.
- Category sprawl (`ai/`, `ml/`, `llm/` side by side) caused by agents inventing folders.
- The same topic in several notes that silently disagree.
- Aimee having to babysit every agent change.

## 3. Constraints

- Hugo static site, GitHub Pages, public repo `aimeegee/aimeesnotes`, URL `https://aimeegee.github.io/aimeesnotes/`.
- No new dependencies without Aimee's OK (no npm packages, no third-party theme).
- Agents work through GitHub only. They **cannot run Hugo**, so all validation must run in CI.
- Notes are mixed Chinese and English.

## 4. Decisions

### 4.1 Fresh start (history)

The old history, `gh-pages` branch and 5 stale branches contain employer material. Decided: **delete the GitHub repo and
recreate it with one clean initial commit** (option A; rejected: history rewrite (B), leave history (C)).

- Build everything locally on a new history (`git init` in a clean copy). Keep a backup of the old repo **outside**
  the project until Aimee confirms deletion.
- Delete the old repo only after the new site builds and Aimee confirms (needs `gh auth refresh -s delete_repo`).
- Recreate it with the same name, so the URL is unchanged.
- Consequence: GitHub issues created before the reset are lost, so todos live in `.claude/TODO.md` until then.

### 4.2 Site: own layouts, GitHub-like, search

Remove `themes/blank` and `theme:` from the config. Own templates live in root `layouts/` with one CSS file in `assets/css/`.

Look: GitHub-like. System font stack, ~880px content column, light/dark via `prefers-color-scheme`, GitHub-style
markdown (code blocks, tables, blockquotes), no web fonts, no frameworks.

```
┌───────────────────────────────────────────────────────────┐
│ Aimee's Notes      [ 🔍 Search notes…            ]          │
│ tech · study · life · events · tags                       │
├───────────────────────────────────────────────────────────┤
│ HOME: search results (when typing) / Recently updated     │
│   2026-12-05  Docker networking basics   tech  #docker    │
│   ...                                                     │
│ Categories: tech (3) · life (1) · events (1) · study (0)  │
├───────────────────────────────────────────────────────────┤
│ NOTE PAGE                                                 │
│ Title                                                     │
│ tech · updated 2026-12-05 · #docker #networking           │
│ [⚠ Outdated / Superseded by → X]   (banner if status≠active)│
│ ▸ Contents (TOC, when ≥3 headings)                        │
│ body…                                                     │
└───────────────────────────────────────────────────────────┘
```

Pages: home (search + recently updated + category counts), category list (sorted by `updated`), note page, tag
list/term pages.

**Search** (decided; rejected Pagefind/Fuse.js as new dependencies): Hugo emits `/index.json` (title, summary, tags,
category, url, plain content) as an extra home output format. About 50 lines of vanilla JS fetch it on first focus and
do case-insensitive substring matching. Ranking: title > tags > summary > content. Substring matching works for
Chinese. Revisit with Pagefind if notes exceed ~500.

### 4.3 Content structure

Decided: **one folder per category + controlled tag list** (rejected: flat + tags only; PARA).

```
content/
  tech/     programming, tools, system design, dev setup
  study/    structured courses & certifications, as series sub-folders
  life/     property, finance, health, travel, personal admin
  events/   conferences, talks, meetups
  inbox/    notes an agent couldn't confidently file — never rendered
```

- The **single source of truth** for categories is `doc/content-structure.md`: each folder, what belongs there,
  what doesn't, and examples. Agents read it before filing.
- File by **topic, not origin**. A ChatGPT conversation about Docker goes in `tech/`; its origin goes in `sources`.
- Files: `content/<category>/<kebab-slug>.md`; page bundle `<slug>/index.md` when the note has images. No dates in
  filenames. One sub-folder level is allowed only for series (e.g. `study/aws-sa-pro/`) and requires an `_index.md`.
- `inbox/_index.md` uses `cascade: { build: { render: never, list: never } }` so inbox notes are never published.
- Tags: only those listed in `data/tags.yaml` (`tag: one-line meaning`). An agent may add a new tag, but only by
  adding it to `data/tags.yaml` in the same change. Lowercase kebab-case, 1–5 per note.

**Front matter** (YAML only; TOML is removed everywhere):

```yaml
title: "Docker networking basics"
date: 2026-12-05             # required, created
updated: 2026-12-05          # required, last meaningful change
summary: "One line; used by search and duplicate detection"  # required
tags: [docker, networking]   # required, 1–5, from data/tags.yaml
status: active               # required: active | outdated | superseded
superseded_by: ""            # required when status=superseded: path of the replacement note
sources: [chatgpt-chat]      # required: chatgpt-chat | claude-chat | muse-chat | web | book | course | own
aliases: []                  # old URLs, added when a note moves or is merged
draft: false
```

Body convention: a 1–3 line TL;DR, then `##` sections. A `## Changes` section at the end records conflict
resolutions (see 4.6). Keep the language of the source material; don't translate existing notes.

### 4.4 Agent rulebook files

| File | Purpose |
|---|---|
| `AGENTS.md` (root) | Entry point for every agent: what the repo is, **hard rules**, PR workflow, pointers below |
| `doc/content-structure.md` | Category registry (the description doc requested) |
| `doc/agent-guides/add-note.md` | Procedure for adding or updating a note |
| `doc/agent-guides/tidy-notes.md` | Procedure for tidy-ups and structure changes |
| `data/tags.yaml` | Tag vocabulary |
| `CLAUDE.md` | `@AGENTS.md` (import only) |
| `.claude/skills/add-note/`, `.claude/skills/tidy-notes/` | Thin Claude skills that point to the guides (no duplicated rules) |
| `README.md` | Human intro + copy-paste prompt for ChatGPT/Muse: "Follow AGENTS.md in aimeegee/aimeesnotes, then …" |

Hard rules in `AGENTS.md`:
1. **Privacy:** no employer, client or colleague internals; no other people's personal details; no credentials,
   account numbers or addresses. If unsure, put the note in `inbox/` with `draft: true`, or omit the detail.
2. Only touch `content/`, `data/tags.yaml`, `doc/content-structure.md` and `doc/tidy-log.md`. Never touch
   layouts, config or CI unless the user explicitly asks.
3. Always work on a branch `agent/<agent>/<topic>` and open a PR. Never push to `main`.
4. Search before creating: update an existing note instead of adding a duplicate.
5. Never create, rename or delete category folders while adding notes; that only happens in a tidy-up.

### 4.5 Adding a note (`add-note`)

1. Read `AGENTS.md`, `doc/content-structure.md` and `data/tags.yaml`.
2. Search existing notes (titles, `summary`, tags, body) for the topic.
3. **Match found** → update that note: merge the new info in, bump `updated`, add to `sources`. If the new info
   contradicts the note, apply the conflict rule (4.6).
4. **No match** → choose a category from the registry. If none fits confidently → `inbox/` with `draft: true`.
5. Fill all front matter and use existing tags (or add a tag per 4.3).
6. Open a PR with the title `note: <add|update> <title>` and a body that lists the files changed and why.
7. If `inbox/` holds ≥5 notes or any category exceeds ~30 notes, say so in the PR body and suggest a tidy-up.

### 4.6 Tidy-up (`tidy-notes`) — triggered by Aimee asking an agent

One PR per tidy-up, titled `tidy: <date>`. Steps:

- **Inbox:** file each inbox note into a category, or keep it there if it's still unclear.
- **Duplicates** (same topic in ≥2 notes): merge into the more complete note (that one keeps its URL). Delete the
  other and add its URL to the survivor's `aliases`.
- **Outdated** (facts known to be stale, e.g. a deprecated tool): set `status: outdated`. The page shows a banner.
  Don't delete; Aimee decides. Additionally list any `tech/` note whose `updated` is >18 months old as "review?" in
  the log (no change to the note).
- **Superseded** (a newer note replaces an older one of different scope, e.g. "Mac setup 2023" → "Mac setup 2026"):
  old note gets `status: superseded` + `superseded_by`.
- **Conflicts** (two claims disagree): prefer the newer and more authoritative source. Update the text and record
  `- YYYY-MM-DD: previously said X; changed to Y because Z (source)` under `## Changes`. If it can't be decided, keep
  both claims in a `> **Conflict:**` blockquote and log it for Aimee.
- **Structure changes** (add, split, merge or rename a category) are allowed **only here**, and only when content
  justifies them (e.g. ≥5 notes sharing a theme that doesn't fit, or a category over ~30 notes). In the same PR:
  update `doc/content-structure.md`, move the files, add `aliases` for moved notes, and update the nav (nav is
  generated from sections, see 4.7, so usually no template change).
- **Log:** append a dated entry to `doc/tidy-log.md` listing what changed and what needs Aimee's attention. Changes
  are auto-merged, so this log is where Aimee looks.

### 4.7 CI, auto-merge, deploy

- **Validation without new dependencies:** a Hugo partial runs on every build and calls `errorf` (failing the
  build) when a note is missing a required field, has an invalid `status`, has `superseded_by` missing/broken, uses
  a tag not in `data/tags.yaml`, or sits in a folder not in the category registry. The same check runs locally with `hugo`.
  - Category registry for validation: `data/categories.yaml` (name + one-line description). It feeds the nav, the
    home page and validation. `doc/content-structure.md` holds the longer guidance. A tidy-up changing structure
    updates both.
- **`check.yml`** (pull_request): build with a pinned Hugo version → fail on any error.
- **Auto-merge:** PRs from `agent/**` branches merge automatically (squash) once the check passes. Branch protection
  on `main` requires a PR plus a passing check; admin (Aimee) may bypass and push directly. Only auto-merge
  when the PR's head repo is this repo (never forks).
- **Agent capability caveat:** some GitHub connectors are read-only or can't open PRs. Verify each agent (ChatGPT,
  Muse) once. If one can't open PRs, the fallback is: it reads the rules, drafts the note, and Claude Code commits it.
  - Gotcha: a merge done with `GITHUB_TOKEN` does **not** trigger other workflows. Deploy must therefore run in the
    same workflow after the merge, or via `workflow_run`; builder's choice.
- **Deploy:** official `actions/upload-pages-artifact` + `actions/deploy-pages`, with Pages source = "GitHub Actions".
  Removes `DEPLOY_TOKEN`, `peaceiris/*` and the `gh-pages` branch.
- **Hugo version:** pin a current release in CI. Local brew Hugo (0.120.4) should be upgraded to match.

## 5. Migration of existing content

| Old | New | Tags |
|---|---|---|
| `dev/dev-20230911-GoF-design-patterns.md` | `tech/gof-design-patterns.md` | system-design, interview |
| `dev/dev-20230911-OOP-design-principles.md` | `tech/oop-design-principles.md` | system-design, interview |
| `dev/dev-20231109-new-dev-pc-init-setup.md` | `tech/new-mac-dev-setup.md` | setup, macos |
| `posts/rea-notes.md` | `life/real-estate-notes.md` | real-estate |
| `posts/conference-20230822-FutureOfSecurity/index.md` | `events/future-of-security-2023.md` | security, ai |
| `study/aws-arch-pro/02-multi-acc-based-arch.md` | delete (empty stub) | — |
| old work-related posts | deleted (already staged) | — |

- Add `aliases` with the old URLs (cheap, and keeps any external links working).
- Fill `summary`, `updated`, `status: active`, `sources: [own]`. Drop the `categories` taxonomy (the folder is the
  category); keep `tags`.
- Light formatting pass only: consistent heading levels, fix broken markdown, obvious typos. **No rewriting of
  meaning.** Re-check the remaining notes for anything work-related (e.g. the "Future of Security" note was tagged
  `work`/`financial`).
- `doc/hugo-content.md`, `doc/hugo-layouts.md`: fold the still-useful bits into the README and delete them.
  `doc/TODO.md` (TOC item) is resolved by 4.2; delete it.
- Rewrite `README.md` (what this is, local preview, how agents contribute). Keep the `Makefile` (`make new`,
  `make run`) and update `make new` to use the new archetype (YAML, all required fields).

## 6. Left to the builder

- Exact CSS, TOC threshold, search UI details within the sketch above.
- Which Hugo version to pin (latest stable at build time).
- Deploy wiring after auto-merge (same workflow vs `workflow_run`).
- Seed contents of `data/tags.yaml` (from the migrated notes) and wording of the guides, within the rules above.
