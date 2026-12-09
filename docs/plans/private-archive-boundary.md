# Private archive boundary

Status: complete
Owner: Onliner repository
Started: 2026-12-08

## Outcome

Keep private history and references under ignored `archive/` storage while all
supported HTTP and release paths consume one build-owned public boundary.

## Scope

- Git/Docker exclusion for `archive/`.
- One public staging implementation in `tools/build.js` consumed by legacy
  serve, GitHub Pages, Docker, and dev.
- Explicit archive exclusion from existing release snapshots.
- Monthly workspace archive output under `archive/workspace/`.
- AD-006 replacement, historical preservation, and reference index.
- Verified migration of the supplied workspace archive and prepared sources.

## Constraints

- Preserve pre-existing dirty changes and ownership.
- No commit, push, release activation, stable/dev restart, KB/MCP policy edit,
  or parallel build/archive mechanism.
- Do not move archive data before implementation checks pass.

## Progress

- [x] Read current repository, KB, Relay, Workbench, JavaScript, and release
  contracts.
- [x] Map current serve, Pages, Docker, release snapshot, and dev boundaries.
- [x] Implement and verify the bounded public artifact.
- [x] Migrate supplied private data with source/destination SHA-256 comparison.
- [x] Record final repository and migration evidence. The immutable Relay
  receipt belongs to the external direct-result lifecycle, not this plan.

## Verification

2026-12-08 evidence:

- `npm run verify`: PASS, including `test:publication` and production build.
- `npm run release:test`: PASS, 8 tests including snapshot exclusion and two
  required `/archive/` HTTP `404` probes.
- `npm run public:stage`: PASS; `build/public/archive` absent.
- Workspace source/destination inventory: 145 files, 322982654 bytes, SHA-256
  `008e12d64b70d1368210ec8933ea330401001617daa4a5c6c862c93c39183fd4`.
- Reference/legacy content set: 11 files, 1031360 bytes, SHA-256
  `e1c9d3037c557344c1ac6a8a441758cfc86618264c29751d3a8860b02a4819e4`.
- Original source directories are empty; `git check-ignore` confirms all three
  archive branches resolve through `/archive/`.

## Handoff

No activation is part of this plan. The remaining operational requirement after
completion is independent backup/access control for ignored private data.
