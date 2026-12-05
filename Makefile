# Usage:
#   make new tech/docker-networking   -> content/tech/docker-networking.md (all required fields)
#   make run                          -> local preview at http://localhost:1313/aimeesnotes/
#   make check                        -> build once; fails on invalid notes (same as CI)

new:
	@hugo new content "$(filter-out $@,$(MAKECMDGOALS)).md"

run:
	hugo server

check:
	hugo --gc --minify -d "$${TMPDIR:-/tmp}/aimeesnotes-check"

# swallow the path argument of `make new <path>`
%:
	@:

.PHONY: new run check
