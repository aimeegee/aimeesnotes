# AGENTS.md — rules for AI agents writing to this notebook

`aimeegee/aimeesnotes` is Aimee's **personal knowledge notebook**: a Hugo site published at
<https://aimeegee.github.io/aimeesnotes/>. Agents (Claude, ChatGPT, Muse, …) add and tidy notes here through GitHub,
without supervision. **The repo and the site are public.** Everything you commit can be read by anyone.

## Hard rules

1. **Privacy.** Never write internals of any employer, client or colleague; other people's personal
   details; credentials, tokens, account numbers or addresses. If unsure, leave the detail out, or put the note in
   `content/inbox/` with `draft: true` (inbox is not rendered, but it **is** visible in the public repo).
2. **Scope.** Only touch `content/`, `data/tags.yaml`, `doc/content-structure.md`, `data/categories.yaml` (tidy-ups
   only) and `doc/tidy-log.md`. `raw/` is Aimee's staging area: read it, but add to it or delete from it only
   when Aimee asks (processing a raw folder deletes it). Never touch layouts, config, CI or this file unless Aimee
   explicitly asks.
3. **Branch + PR.** Work on a branch named `agent/<agent>/<topic>` (e.g. `agent/chatgpt/docker-networking`) and open
   a PR into `main`. Never push to `main`. PRs from `agent/**` branches auto-merge once the build check passes.
4. **Search before creating.** Update an existing note instead of adding a duplicate.
5. **No structure changes while adding notes.** Never create, rename or delete category folders while adding notes;
   that only happens in a tidy-up.

## What to read

| Task | Read |
|---|---|
| Add or update a note | [`doc/agent-guides/add-note.md`](doc/agent-guides/add-note.md) |
| Turn `raw/<topic>/` into notes (Aimee asked) | [`doc/agent-guides/process-raw.md`](doc/agent-guides/process-raw.md) |
| Tidy up (Aimee asked for one) | [`doc/agent-guides/tidy-notes.md`](doc/agent-guides/tidy-notes.md) |
| Which folder? | [`doc/content-structure.md`](doc/content-structure.md) |
| Which tags? | [`data/tags.yaml`](data/tags.yaml) |

## Note format (summary)

`content/<category>/<kebab-slug>.md` (or `<kebab-slug>/index.md` when the note has images). No dates in file names.

```yaml
---
title: "Docker networking basics"
date: 2026-12-05             # created
updated: 2026-12-05          # last meaningful change
summary: "One line; used by search and duplicate detection"
tags: [docker, networking]   # 1–5, only from data/tags.yaml
status: active               # active | outdated | superseded
superseded_by: ""            # required when superseded, e.g. "/tech/mac-setup-2026"
sources: [chatgpt-chat]      # chatgpt-chat | claude-chat | muse-chat | web | book | course | own
aliases: []                  # old URLs, when a note moves or is merged
draft: false
---
```

Body: a 1–3 line TL;DR, then `##` sections. A `## Changes` section at the end records conflict resolutions.
Keep the language of the source material (Chinese, English or mixed); don't translate existing notes.

## Validation

You can't run Hugo. The PR check builds the site, and the build **fails** if a note is missing a required field, has
an invalid `status` / `sources`, a broken `superseded_by`, a tag not in `data/tags.yaml`, or sits in a folder that
isn't a registered category. If the check fails, read its log, fix the note on the same branch and push again.
