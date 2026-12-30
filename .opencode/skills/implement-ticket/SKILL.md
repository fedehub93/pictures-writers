---
name: Implement ticket (project)
description: "Implement a ticket in this repository. Use instead of @implement: loads the external implement skill and applies this repo's exploration budget, file-reading rule, review gate and branch rule."
disable-model-invocation: true
---

Load the `implement` skill with the skill tool (`{ "id": "implement" }`) and follow it. The rules
below extend it and override its generic defaults where they conflict.

## Exploration budget

Before editing, read the ticket, its spec and one example of the pattern you extend. Use the
`explore` subagent for multi-file reconnaissance and ask for `file:line` excerpts, not whole files.
Write a short plan and the first failing test. Exploration is done when you can write that test
without guessing names, APIs or files; after that, read only what the failing test, typecheck or
compiler points to.

Read files with the `read` tool (use `offset`/`limit` on long files) and search with `grep`/`glob`.
Never use PowerShell `Get-Content`, `Select-String`, `rg` or `Get-ChildItem` for repository files:
Windows output loses UTF-8 (`€` becomes `?`), route-group paths break and whole files flood the
context. Use the shell for tests, builds, git and database commands.

## Branch and review gate

Create the ticket branch `feat/<feature>-<NN>-<slug>` from `master` before the first commit; never
commit a ticket on the previous ticket's branch.

Before closing the ticket, load the `code-review` skill (the two-axis Standards + Spec subagents)
and report their actual findings in the ticket's `## Comments`. Never describe a review that did not
run; if it did not run, say so. Commit at green checkpoints so a fresh session can continue from a
clean tree.
