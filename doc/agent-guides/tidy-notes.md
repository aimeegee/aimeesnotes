# Tidying up the notebook

Only when Aimee asks for a tidy-up. One PR per tidy-up: branch `agent/<agent>/tidy-YYYY-MM-DD`,
title `tidy: YYYY-MM-DD`. The hard rules in [`AGENTS.md`](../../AGENTS.md) apply. Changes auto-merge, so the
**log (step 7) is where Aimee looks** — make it complete.

## Steps

1. **Read** `AGENTS.md`, `doc/content-structure.md`, `data/categories.yaml`, `data/tags.yaml` and the last entries of
   `doc/tidy-log.md`. List every note with its title, `summary`, tags, `updated` and `status`.

2. **Inbox.** For each note in `content/inbox/`: if a category now clearly fits, move it there, remove `draft: true`,
   complete the front matter. Otherwise leave it.

3. **Duplicates** (same topic in two or more notes): merge into the more complete note — that one keeps its file and
   URL. Delete the other and add its old URL to the survivor's `aliases` (e.g. `"/tech/old-slug/"`). Bump `updated`,
   merge `sources` and tags.

4. **Outdated** (facts known to be stale, e.g. a deprecated tool or a changed rule): set `status: outdated`.
   Don't delete — Aimee decides. Separately, list every `tech/` note whose `updated` is more than 18 months old as
   "review?" in the log, without changing the note.

5. **Superseded** (a newer note replaces an older one of different scope, e.g. "Mac setup 2023" → "Mac setup 2026"):
   on the old note set `status: superseded` and `superseded_by: "/<category>/<slug>"`.

6. **Conflicts** (two notes, or two parts of one note, disagree): prefer the newer and more authoritative source.
   Fix the text and add under `## Changes`:
   `- YYYY-MM-DD: previously said X; changed to Y because Z (source)`.
   If it can't be decided, keep both claims in a `> **Conflict:** …` blockquote and flag it in the log.

7. **Structure changes** — add, split, merge or rename a category — only when the content justifies it, e.g. 5+ notes
   share a theme that fits no category, or a category has more than ~30 notes. In the same PR:
   - update `data/categories.yaml` **and** `doc/content-structure.md` (table + "Change history");
   - create/move the folders and their `_index.md` (`title:`);
   - move the notes and add each one's old URL to its `aliases`;
   - the nav and home page are generated from `data/categories.yaml`, so no template change is needed.
   Also prune tags in `data/tags.yaml` that no note uses, or merge near-duplicate tags.

8. **Log.** Append an entry to `doc/tidy-log.md`:

   ```markdown
   ## YYYY-MM-DD (agent-name)
   **Changed**
   - merged `tech/a` into `tech/b` (duplicate)
   - …
   **Needs Aimee**
   - review? `tech/x` (updated 2024-01-02)
   - waiting in raw/: `raw/supply-chain-security/` (don't process it unless asked)
   - conflict in `life/y`: …
   ```

9. Open the PR; body = the same log entry.
