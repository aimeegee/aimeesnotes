# Adding or updating a note

Use this when asked to "save this to my notes", "summarise this conversation into the notebook", etc.
The hard rules in [`AGENTS.md`](../../AGENTS.md) always apply — above all **privacy**.

## Steps

1. **Read** `AGENTS.md`, `doc/content-structure.md` and `data/tags.yaml`.
2. **Search** existing notes for the topic: titles, `summary`, tags and body text under `content/`
   (use GitHub code search or list the category folder). Look for the same subject under a different wording.
3. **Match found → update that note.**
   - Merge the new information into the right sections; don't append a second copy of what's already there.
   - Set `updated` to today. Add the new source to `sources` if it isn't there.
   - If the new information **contradicts** the note: prefer the newer and more authoritative source, update the text,
     and add a line under `## Changes` at the end:
     `- YYYY-MM-DD: previously said X; changed to Y because Z (source)`.
     If you can't tell which is right, keep both in a `> **Conflict:** …` blockquote and say so in the PR body.
4. **No match → new note.**
   - Pick a category from `doc/content-structure.md`. If none fits confidently, put it in `content/inbox/` with
     `draft: true`.
   - Never create a new category folder.
   - File name: `<kebab-slug>.md` from the title, English, no dates.
5. **Front matter:** fill every field (see `archetypes/default.md` or `AGENTS.md`). `date` and `updated` = today.
   `summary` is one line that says what the note covers — it powers search and duplicate detection.
6. **Tags:** 1–5, from `data/tags.yaml`. If you really need a new one, add it to `data/tags.yaml` in the same PR
   (`tag: one-line meaning`, lowercase kebab-case). Prefer existing tags.
7. **Body:** a 1–3 line TL;DR, then `##` sections. Keep the source language. Strip anything private.
8. **PR:**
   - Branch `agent/<agent>/<topic>`, e.g. `agent/claude/docker-networking`.
   - Title `note: add <title>` or `note: update <title>`.
   - Body: list each file changed and why; mention any conflict you couldn't resolve.
   - If `content/inbox/` now holds 5+ notes, or a category has more than ~30 notes, add:
     "Suggest a tidy-up: <reason>".
9. If the build check fails, read the error (it names the file and the problem), fix it on the same branch, push again.

## Privacy checklist (before opening the PR)

- [ ] No employer/client names tied to internal details, projects, systems, people or numbers.
- [ ] No names or personal details of other private people.
- [ ] No passwords, tokens, keys, account or card numbers, addresses, phone numbers.
- [ ] Public facts only (docs, public talks, general knowledge, Aimee's own opinions).
