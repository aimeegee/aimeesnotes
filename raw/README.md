# raw/ — staging for unprocessed material

Drop material here that isn't a note yet, one folder per topic:

```
raw/supply-chain-security/
  links.md          # article URLs, with a line on why each matters
  my-notes.txt      # your own jottings
  diagram.png
```

Later, ask an agent: **"Process `raw/supply-chain-security/` into notes."**
It follows [`doc/agent-guides/process-raw.md`](../doc/agent-guides/process-raw.md): writes or updates notes under
`content/`, then deletes the folder in the same PR.

> ⚠ **This folder is public**, like the whole repo — and stays in git history after it's deleted.
> Only public material: links, your own notes, excerpts. No work or private material, no credentials,
> no paid/copyrighted files (PDFs, slides) — link to them instead.

Hugo ignores this folder: nothing here is published on the site or checked by the build.
