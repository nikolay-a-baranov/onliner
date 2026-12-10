# AD-010: Prompts live in one source folder and are generated into the bundle

## Status

Experimental. Tried on the owner's go-ahead of 2026-12-10 ("давай так попробуем"). Not
yet used by MCP.

## Context

Editorial wording lived in three places: strings inside `src/prompts/*.js`, Markdown for
the ChatGPT Project in `editorial/`, and design notes in `docs/ai-editorial.md`. The
same rules have more than one consumer: the browser bundle, the planned per-role MCP,
the ChatGPT Project, and prompt evals.

Constraints found in the repository:

- `tools/build.js` embeds `editorial/*.md` into the Launchpad bundle and `tools/dev.js`
  mounts `editorial/`, so that folder cannot move without changing build and release
  files.
- `src/prompts/*.js` is pure JavaScript without DOM, so it already runs in Node.
- The repository and the bundle are public: nothing private belongs in `prompts/`.
- `docs/ai-editorial.md` asks for shared components only after real reuse and leaves
  `src/ai/` unapproved.

## Decision

- `prompts/` is the single source of prompt wording:
  - `tasks/` — one file per task, split into named `## blocks`;
  - `rules/` — reusable rule lines, one instruction per line, `{{name}}` placeholders;
  - `specs/` — exact data (limits, switches) as JSON;
  - `index.json` — the registry: id, kind, file, task revision, draft roles.
- Files in `editorial/` stay where they are and are registered in `index.json` by
  relative path as `reference` items. Moving them is a later mechanical step.
- `tools/prompts.js build` generates `src/prompts/generated/prompts.js`. The generated
  file is committed, so the bundle needs no build change. `node tools/prompts.js check`
  and `tools/prompts-smoke.js` fail when it is stale.
- `src/prompts/*.js` keep behaviour only: composition, `normalize`, `empty`, filters.
  They no longer hold wording.
- A frozen golden file (`tools/fixtures/prompts-golden.json`) pins the compiled
  prompts. Changing wording means: bump the task `revision` in `index.json`, rebuild,
  run `node tools/prompts-smoke.js --update-golden`, and review the diff.
- The punctuation rule exists as a draft (`rules/punctuation.md`) and is switched off in
  `specs/audit.json`; `options.punctuation` overrides the switch for evals.

## Consequences

- One place to find and review prompt wording, with revisions visible to evals and MCP.
- A generation step and a committed generated file; the smoke test keeps them in sync.
- MCP can read `prompts/index.json` directly and filter by role. Roles in the index are a
  draft until a role registry exists.
- Not done yet: move `editorial/` into `prompts/references/` (needs `tools/build.js`,
  `tools/dev.js`, release mounts), `schemas/` shared with `tools/wp-sync/schemas/`,
  prompts outside `src/prompts` (legacy proofreading, media image prompts), per-task
  eval folders.

## Rejected alternatives

- Keep wording as strings in `src/prompts/*.js`: no shared source for MCP and ChatGPT
  Project, rules stay duplicated.
- `src/ai/` as a new subsystem: not approved in `docs/ai-editorial.md`, no shared
  runtime yet.
- Move `editorial/` at once: collides with the build, dev and release files that other
  work is still changing.
