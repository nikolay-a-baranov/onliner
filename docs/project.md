# Project

## What this repository is

This repository contains bookmarklets and supporting tooling for Onliner
editorial workflows, related service tools, and a small set of archived
external bookmarklets that still build into the legacy storefront.

The main user-facing flow is:

- source bookmarklet code in `src/`
- build through `tools/build.js`
- generated runtime bundle, standalone tools, loaders, and manifests in `dist/`
- generated storefront page in `index.html` from `tools/storefront/*`
- generated legacy storefront page in `legacy.html` from
  `tools/legacy/storefront/*` only when `tools/build.js --legacy` is used
- GitHub Pages publishes the build-owned public artifact after verification

Build module strategy is documented in
[`decisions/AD-003-build-module-registry.md`](decisions/AD-003-build-module-registry.md).
The normal build uses the single-emission module registry. Use
`node tools/build.js --analyze` to inspect it without writing generated files.
The former recursive inline bundler remains available for emergency comparison
through `node tools/build.js --inline` and
`node tools/build.js --inline --analyze`.

The installed Launchpad bookmarklet stores a small loader, not the full
application. It loads `dist/launchpad.js` from GitHub Pages on every run.
`dist/launchpad.js` contains embedded runtime/action modules, while standalone
tools such as reader, mirror, report, Madtest entries, editor, author, and
readmore remain separate generated files under `dist/` and may be loaded
dynamically.

## Main parts

### Bookmarklet source

- `src/*.js`: active executable entries for current tools
- `src/actions.js`, `src/actions/*.js`: active action registry and feature
  behavior
- `src/actions/diagnostics/`: tracked diagnostics scripts invoked through the
  `diagnostics` action
- `src/runtime/`: context/scenario/group/command metadata and launchpad runtime
  helpers
- `src/runtime/launchpad/`: launchpad-specific runtime helpers such as loader,
  placement, and launchpad identity
- `src/core/*.js`: shared CMS/DOM/transform/widget/crawler helpers
- `src/core/diagnostics.js`: diagnostics availability and script selection
  config used by runtime scenarios and action execution
- `src/core/surface/`: shared panel/toolbar/UI/design/icon system
- `src/pipe/*.js`: reusable text/content pipelines, including shared embed
  normalization in `src/pipe/markup.js`
- `src/report.js`: thin active crawler-report entry

### Isolated feature areas

- `src/actions/madtest.js` + `src/core/madtest.js`: active Madtest flow split
  between action behavior and shared helpers
- `src/editor/`: active standalone editor entry and its local helpers
- `src/author.js`, `src/readmore.js`: active standalone entries
- `src/legacy/*.js`: archived bookmarklets and historical helpers
- `src/legacy/external/*.js`: archived standalone external bookmarklets

### Build and site

- `tools/*.js`: build/check scripts
- `tools/fixtures/qa/`: versioned deterministic inputs for repository checks
- `docs/npm-scripts.md`: canonical guide to npm entry points and their side effects
- `tools/tools.json`: active tool registry for build outputs
- `tools/legacy/tools.json`: legacy-only registry for archived bookmarklets
- `tools/storefront/*`: storefront source for `index.html`
- `tools/ledger/index.html`: source for the static Ledger review page
- `tools/legacy/storefront/*`: legacy storefront template/metadata/assets for
  `legacy.html` in explicit legacy builds
- `index.html`, `dist/`: generated outputs for normal builds
- `legacy.html`, `dist/legacy/`: generated outputs for explicit legacy builds

## Source vs generated

Source of truth:

- `src/`
- `tools/`
- docs in `docs/`

Planning and history:

- `docs/work/` is the canonical register of actionable work (root `TODO.md` is only a pointer)
- `docs/plans/` contains living execution plans for multi-session or risky work
- `docs/decisions/` records durable choices and their rationale
- `CHANGELOG.md` summarizes meaningful delivered and repository-workflow changes
- `docs/notes/` is reference material and does not authorize implementation
- ignored root `qa/` is a local capture inbox; automated checks use
  `tools/fixtures/qa/`

Generated output:

- `index.html`
- `dist/`
- `dist/loaders/`
- `dist/manifest.json`

GitHub Pages delivery:

- `tools/build.js` owns one explicit public artifact boundary
- the workflow verifies the project, stages `build/public/`, and uploads only
  that directory
- runtime-critical public paths are the generated storefront pages and `dist/**`
- the Ledger viewer is generated at `ledger/index.html`; monthly analysis JSON
  stays local and is selected through the browser file input
- source, docs, QA material, editor config, `archive/`, and server-only files
  are not copied into the public artifact
- legacy serve, Docker, GitHub Pages, and dev consume the same build-owned
  boundary; private dev/stable data mounts are explicit and exclude `archive/`
- changing this boundary requires compatibility checks for Launchpad,
  standalone, and legacy bookmarklets

S920 is a separate private Docker delivery surface. Its project-owned,
two-phase prepare/apply/rollback mechanism is documented in
[`s920-release.md`](s920-release.md). It reuses this repository's Dockerfile,
Compose security contract and verification gate; it does not deploy GitHub
Pages or alter Tailscale configuration. Release snapshots keep their existing
bounded input mechanism and explicitly exclude `archive/`.

Private retained data lives below the Git-ignored `archive/` boundary. See
[`references.md`](references.md) for the tracked index and
[`AD-006`](decisions/AD-006-private-archive-boundary.md) for ownership and
publication constraints.

When behavior needs to change, update the source layer and regenerate outputs.

## Where to start when changing behavior

- For runtime availability, command/group/scenario questions:
  - start in `src/runtime/`
- For command execution:
  - start in `src/actions.js` and `src/actions/*.js`
- For diagnostics availability or script selection:
  - start in `src/core/diagnostics.js`
  - command visibility is attached in `src/runtime/scenarios.js`
  - script execution lives in `src/actions/diagnostics.js` and
    `src/actions/diagnostics/`
- For shared panel/UI behavior:
  - start in `src/core/surface/toolbar.js`, `src/core/surface/ui.js`,
    `src/core/surface/panel.js`
- For hotkey behavior:
  - keep command hotkey metadata in `src/runtime/commands.js`
  - route hotkey execution through the same click/action path as mouse and touch
    input
- For launchpad-specific runtime behavior such as tool loading or placement:
  - start in `src/runtime/launchpad/`
- For text/content transforms:
  - start in `src/pipe/`
- For one bookmarklet's startup and mount/unmount flow:
  - start in the relevant `src/*.js` entry

Read `docs/structure.md` for layer placement and `docs/architecture.md` for ownership rules before making runtime changes.
