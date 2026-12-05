# Content structure — category registry

The single source of truth for where notes go. Read this before filing a note.
The short machine-readable list is `data/categories.yaml` (it drives the nav and build validation);
**keep both in sync**. Categories change only in a tidy-up (see `doc/agent-guides/tidy-notes.md`).

**File by topic, not by origin.** A ChatGPT conversation about Docker goes in `tech/`; that it came from ChatGPT goes
in `sources`.

| Folder | What belongs | What doesn't | Examples |
|---|---|---|---|
| `tech/` | Programming, languages, tools, system design, dev environment setup, cloud & infra concepts | Course notes that follow a syllabus (→ `study/`); conference talk notes (→ `events/`) | `gof-design-patterns`, `new-mac-dev-setup` |
| `study/` | Structured courses and certifications, one **series sub-folder** per course | One-off how-tos picked up while studying (→ `tech/`) | `study/aws-sa-pro/01-org-design.md` |
| `life/` | Property, personal finance, health, travel, personal admin | Anything identifying people, addresses or account details (never) | `real-estate-notes` |
| `events/` | Conferences, talks, meetups — notes on what was presented | Anything internal to an employer or client event (never) | `future-of-security-2023` |
| `inbox/` | Notes an agent couldn't confidently file. `draft: true`. **Never rendered**, but visible in the public repo | Anything private (never commit it at all) | — |

## Layout rules

- One note: `content/<category>/<kebab-slug>.md`. With images: `content/<category>/<kebab-slug>/index.md` plus the images.
- No dates in file names; dates live in front matter.
- Sub-folders only for series (mostly `study/`), one level deep, and each needs an `_index.md` with a `title`
  (optional `summary`). Order notes in a series with `weight: 1, 2, …`.

## Change history

- 2026-12-05: initial structure — `tech`, `study`, `life`, `events`, `inbox`.
