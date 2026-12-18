# Processing a raw/ folder into notes

Only when Aimee asks, e.g. "process `raw/supply-chain-security/`". Never process `raw/` folders on your own.
The hard rules in [`AGENTS.md`](../../AGENTS.md) apply — above all **privacy**: material in `raw/` is Aimee's
unfiltered input; the notes you write from it must still pass the privacy checklist in `add-note.md`.

## Steps

1. **Read** `AGENTS.md`, `doc/content-structure.md`, `data/tags.yaml` and
   [`add-note.md`](add-note.md) (notes made here follow all its rules).
2. **Read every file** in `raw/<topic>/`. Follow links listed there if you can fetch them.
   Keep a list of files or links you **couldn't** read.
3. **Plan the notes.** Group the material by topic: one note per coherent topic, not one note per file. For each
   topic, search existing notes first (add-note step 2): update a matching note rather than creating a new one.
4. **Write the notes** following add-note steps 3–7:
   - Summarise in your own words; don't paste long passages from articles.
   - Keep the original URLs in a `## References` section at the end of each note — the raw folder will be gone.
   - `sources`: `web` for articles, `book`, `course`, `own` for Aimee's own jottings; add any that apply.
   - Images worth keeping: make the note a page bundle (`<slug>/index.md`) and move the image next to it.
   - Leave out anything private or work-related, even if it's in the raw material.
5. **Delete `raw/<topic>/`** in the same PR — all of it, except files you couldn't read: leave those and say so.
6. **PR:**
   - Branch `agent/<agent>/raw-<topic>`, title `note: process raw/<topic>`.
   - Body: notes created or updated (with one line each on what went in), material left out and why,
     files or links you couldn't read.
