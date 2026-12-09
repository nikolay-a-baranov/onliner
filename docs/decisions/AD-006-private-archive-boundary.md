# AD-006: Keep the private archive inside one excluded repository boundary

Status: accepted
Date: 2026-12-08
Supersedes: [`history/AD-006-monthly-workspace-archive.md`](history/AD-006-monthly-workspace-archive.md)

## Context

Onliner has private workspace history, reference material, and historical
implementations that must remain near the project without entering Git or an
HTTP publication surface. The earlier AD-006 stored monthly workspace history
in a sibling directory and did not define one boundary for Pages, Docker,
legacy serve, release preparation, and dev.

## Decision

- `archive/` is the single private project archive and is ignored by Git and
  excluded from Docker inputs.
- `archive/workspace/` owns existing workspace history and future monthly
  outputs from `tools/archive-monthly.ps1`.
- `archive/references/` owns auxiliary source material indexed by
  `docs/references.md`.
- `archive/legacy/` owns retained historical implementations that are not
  runtime or build inputs.
- `tools/build.js` owns the explicit public artifact boundary. Legacy serve,
  GitHub Pages, Docker, and dev consume that boundary instead of serving or
  uploading the repository root. Private local runtime mounts remain a
  separately named dev/stable option and never include `archive/`.
- Release snapshots preserve their existing mechanism and bounded build-input
  list, with `archive/` explicitly rejected. No second build, archive, or
  release mechanism is introduced.
- Archive migrations happen only after the boundary and its regressions pass.
  Source and destination inventories and SHA-256 must match before the source
  location is considered retired.

## Consequences

- No supported HTTP surface resolves `archive/`, because every server roots at
  the build-owned public artifact rather than the repository.
- GitHub Pages contains only runtime storefront, distribution, Ledger,
  sandbox, and required asset paths.
- Private archive data remains outside Git history and requires independent
  local backup and access control.
- `docs/references.md` is the tracked discovery index; archived bytes remain
  private and are not duplicated into documentation.
- The historical AD-006 remains available under `docs/decisions/history/` as
  provenance for the superseded sibling-directory design.
