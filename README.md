# Aimee's Notes

My personal knowledge notebook — tech, study, life and events notes, in Chinese and English.
Published at <https://aimeegee.github.io/aimeesnotes/>. **Everything here is public.**

AI agents (Claude, ChatGPT, Muse) add and tidy notes through GitHub pull requests, following
[`AGENTS.md`](AGENTS.md). Agent PRs auto-merge once the build check passes; tidy-ups log what they did in
[`doc/tidy-log.md`](doc/tidy-log.md).

## Asking an agent to save a note

Paste this into ChatGPT / Muse (with the GitHub connector on), then add what to save:

> Follow `AGENTS.md` in the GitHub repo `aimeegee/aimeesnotes` (and the guide it points to for adding a note).
> Then save the following into my notebook as a pull request: …

To turn material staged in `raw/<topic>/` into notes (see [`raw/README.md`](raw/README.md)):

> Follow `AGENTS.md` in `aimeegee/aimeesnotes` and process `raw/<topic>/` into notes as described in
> `doc/agent-guides/process-raw.md`.

For a tidy-up:

> Follow `AGENTS.md` in `aimeegee/aimeesnotes` and do a tidy-up as described in `doc/agent-guides/tidy-notes.md`.

In Claude Code inside this repo, the `add-note`, `process-raw` and `tidy-notes` skills do the same.

## Layout

```
content/<category>/<slug>.md   notes (categories: data/categories.yaml, guidance: doc/content-structure.md)
content/inbox/                 drafts an agent couldn't file — not rendered, but visible in the repo
raw/<topic>/                   your unprocessed material, waiting to become notes — public, not rendered
data/tags.yaml                 allowed tags
layouts/, assets/              site templates, CSS, search JS (no theme, no npm)
layouts/_partials/validate.html  build-time note validation
doc/                           rulebook for agents, tidy log, design notes
```

## Local preview

Needs [Hugo](https://gohugo.io/) (same version as CI: see `HUGO_VERSION` in `.github/workflows/check.yml`;
`brew install hugo`).

```sh
make new tech/docker-networking   # new note with all required fields
make run                          # http://localhost:1313/aimeesnotes/
make check                        # build once; fails on invalid notes, like CI
```

## How it's built

- Hugo with own templates (Hugo's current template layout: `layouts/home.html`, `page.html`, `section.html`, …,
  partials in `layouts/_partials/`). See the [Hugo templates docs](https://gohugo.io/templates/).
- Search: Hugo writes `/index.json`; `assets/js/search.js` fetches it on first focus and does substring matching.
- CI: `check.yml` builds every PR and auto-merges `agent/**` branches; `deploy.yml` deploys `main` to GitHub Pages.
