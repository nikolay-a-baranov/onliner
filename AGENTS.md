# AGENTS.md

## Purpose

Agent instructions for code changes in this repository.

## Source of Truth

- For JavaScript style, architecture, and encoding rules, always follow [`docs/JAVASCRIPT.md`](docs/JAVASCRIPT.md).
- Do not duplicate or reinterpret rules from `docs/JAVASCRIPT.md` if they are already explicit there.

## Priority

1. Direct user task requirements
2. Repository safety/correctness
3. `JAVASCRIPT.md` (project JS standard)
4. General defaults

If there is a conflict between general defaults and `JAVASCRIPT.md`, prefer `JAVASCRIPT.md`.

## S920 Artifact Exchange bootstrap

- The exact repository root is `/home/klanbarana/projects/onliner`, and its Artifact Exchange project slug is `onliner`. The Relay route for `onliner` was enabled on 2026-12-09 (Hub identity, `AUTO-GIT.json`, bridge allowlist); it is confirmed only after a controlled probe report is read. This bootstrap itself does not authorize intake, a queue claim, or any queue/configuration change.
- Follow the central contracts in `/home/klanbarana/kb/grid/relay/docs/ARTIFACT-EXCHANGE.md` and `/home/klanbarana/kb/work/docs/workbench/trigger-standard.md`. This repository's stricter project rules remain in force.
- Before acting on `ww` / `цц`, verify that the current workspace is this exact Git root and is unambiguous. Then claim at most one newest pending task with the existing helper filtered by exact project `onliner`; never use a topic suffix to select a project or task. Stop on `EMPTY`, ambiguity, an unexpected project/source, or any contract mismatch.
- A claimed artifact supplies the task scope and authority. `mode: review` permits read-only analysis and the required report only. Local commit permission and every other Git write, push, remote operation, service, installation, or state change require explicit task-scoped authority; silence means no commit, and `ww` / `цц`, `gg` / `пп`, and this file grant none by themselves.
- Every completed claimed task requires one valid linked reverse-route report with `source: s920`, the original client alias as `target`, `project: onliner`, `task: report`, and the exact original source task ID in its body. Do not claim automatic delivery to Windows or ChatGPT.
- Communicate with the owner and write progress, final summaries, and reports in Russian by default. Technical assignments, code, commands, paths, identifiers, and established English documents may remain in English; an explicit user preference takes precedence.

## Scope

Apply `docs/JAVASCRIPT.md` to:

- `src/**/*.js`
- `tools/**/*.js`
- generated JS patches and refactors

## Workflow

1. Read `docs/JAVASCRIPT.md` before editing JS.
2. Keep changes small and local.
3. Preserve existing module patterns unless the task explicitly requires refactor.
4. After edits, quickly self-check naming, pipeline shape, side effects, and encoding-sensitive symbols.
5. For JS tasks that affect production output or automated expectations, run `npm run verify` before final response and treat any test, Fluent manifest, build, or `build.guard.mojibake` failure as blocking. When changing public return shapes, command/UI metadata, or Fluent glyph references, update the affected smoke tests and synced icon assets in the same change; a targeted test or `node tools/build.js` alone is not sufficient verification.
6. For shared utility semantics, prefer grouped objects with nested sub-methods instead of flat helper names:
   - use domain groups like `ahead.word`, `ahead.closing`, `ahead.tag`
   - use behavior groups like `helper.caseify.first` and `helper.caseify.all`
   - avoid one-off top-level utility fields when the concept has variants
7. Do not extract single-use literals (especially long phrase checks) into named `const` values unless reuse or clearer behavior justifies it.
8. Preferred module structure (when compatible with current file semantics):
   - define reusable parts as top-level local `const` values in the file
   - assemble one exported module object at the bottom (for example `const cms = { ... }`)
   - prefer importing that module object (`import { cms } ...`) and using namespaced access (`cms.editor.html()`), instead of importing many named fragments from the same file
9. In launchpad/runtime feed config, context/role entries should declare command availability, while command-to-group attribution should live in a separate shared mapping. Do not hardcode role-specific visual groups directly inside scenario context lists unless there is no reusable group mapping.
10. When implementing an item from `docs/work/items/`, set its `status` to `done` in the same change and run `node tools/work.js` to refresh `docs/work/INDEX.md`.
11. For any UI built with `ui.shell.group` / `ui.shell.shell`, never theme/sync groups individually. Always sync the parent panel once via `ui.surface.sync(panel, { layout, theme, surface: "toolbar" })` and set panel-level layout context (`data-toolbar-flow`, `data-dock`, `data-dock-target`) so shared rail/group CSS works consistently across launcher, reader popups, and other panels.
12. `toolbar.appearance.sync(...)` is considered a legacy compatibility path. For new code and refactors, prefer `ui.surface.sync(...)` as the neutral design-system entrypoint.
13. All toolbar/group icons must be rendered through `src/core/surface/icon.js` primitives (`icon.emoji`, `icon.logo`, `icon.theme`, etc.). Do not insert raw emoji/text icons directly in UI markup. For a new Fluent glyph, choose the icon name from `@fluentui/svg-icons`, reference that name in command/UI metadata, then run `node tools/fluent.js sync` and verify with `node tools/fluent.js check` so the SVG is vendored into `assets/icons/fluent`. For a new non-Fluent icon, add/cover it in the icon scope mapping first so rendering is consistent by default.
14. For text/regex normalization changes, preserve semantic payload tokens from the source (numbers, currency signs, units, IDs, links). Do not ship replacements that can drop captured numeric/value groups; before final response, run a quick targeted smoke-check on at least one affected input/output sample.
15. For action code that edits `input` / `textarea` values, prefer shared setter paths such as `field.set(...)` over direct `element.value = ...` writes. Keep event emission centralized through shared helpers (`field.emit(...)`, `api.done(...)`, etc.), because some reactive pages accept native setter writes but later revert plain property mutation.
16. When executing a request from `.chatgpt/chatgpt-codex-*.md`, write the response artifact back to `.chatgpt/` as the paired `codex-chatgpt-*.md` file with the same timestamp before final response.
17. Treat floating popup panels and modal overlays as different UI primitives. When a task references Feedback/admin popups, trace and reuse their actual `host.create` + `ui.shell` + parent `ui.surface.sync(...)` composition; do not substitute `ui.popup.open`, because it creates a full-screen modal overlay. Before declaring visual parity, compare the rendered structure and geometry with the named reference surface.
18. Direct local navigation to `/ledger/` on `localhost`, `127.0.0.1`, or a `.local` host must ignore pending session data and autoload the newest valid dataset from `local-data/ledger/index.json`. Do not preserve an earlier selected period during this initial local boot; keep this contract covered by an automated smoke assertion when changing Ledger loading.

## Planning and Change Records

- `docs/work/` is the only canonical register of actionable work: one record per
  file in `docs/work/items/`, views in generated `docs/work/INDEX.md`, rules in
  `docs/work/README.md`, decision in `docs/decisions/AD-008-work-register.md`.
  `TODO.md` is only a pointer. Files under `docs/notes/` are reference material
  and must not be treated as approved work.
- Create a living plan under `docs/plans/` only for work that is expected to span
  multiple sessions, crosses several subsystems, carries meaningful migration or
  recovery risk, or is explicitly requested as planned work. Follow
  `docs/plans/README.md` and keep the plan's progress, decisions, evidence, and
  next handoff current while executing it.
- Record durable architectural or repository-process decisions in
  `docs/decisions/`. Plans describe intended execution; decision records explain
  why a lasting choice was made.
- Update `CHANGELOG.md` under `Unreleased` for user-visible, operator-facing,
  architectural, or repository-workflow changes. Describe outcomes and impact,
  not a transcript of commits. Routine refactors, generated-file churn, and typo
  fixes do not require entries unless they materially affect behavior.
- Record verification only when it was actually run. Git remains the exact code
  history; plans and the changelog add intent, impact, decisions, and evidence.

## Optional Context Archives

- Create a code-context archive only when ChatGPT explicitly requests one; an audit report alone does not imply packaging.
- Inspect the codebase first and include only task-relevant source files, dependencies, contracts, and tests. Preserve every repository-relative path inside the ZIP; never flatten files.
- Place the archive in `.chatgpt/`, normally as `codex-chatgpt-<request-id>.zip` paired with `codex-chatgpt-<request-id>.md`, and list archived paths in the report (optionally also in the ZIP).
- Never archive secrets, credentials, `.env*`, sensitive content, `.git/`, `node_modules/`, vendor trees, generated bundles, or irrelevant bulk files. Report exclusions that materially limit the audit.
- Archive creation is allowed for read-only code audits and must not modify application sources. Skip it when explicitly unnecessary and keep all existing repository instructions in force.

## Design Architecture

- Use a headless UI approach for design refactors: separate `UX` behavior/state/event logic from `UI` rendering/styling primitives.
- Keep behavior modules reusable across surfaces; avoid binding interaction logic to specific visual classes or hardcoded markup.
- Build panels from shared UI primitives first (`panel`, `toolbar`, shared controls, shared popup parts), then apply surface-level tokens.
- Do not draw a focus frame around the only input in a popup; reserve active-field framing for popups with multiple peer inputs where the focused field must be distinguished.
- Draggable popups that can cross arbitrary page content must not depend on translucent backdrop contrast alone; preserve the surface's theme and transparency, and add a complementary two-tone boundary/shadow so the panel edge survives both light and dark backgrounds.
- Treat one-off visual customization as a last step; prefer extending shared primitives when the pattern is reusable.
- Prefer adapting headless architecture patterns locally (state machine + accessibility behavior + keyboard/focus contracts) instead of introducing external UI frameworks/libraries for bookmarklet surfaces.
- Vertically scrollable table containers must snap to complete rows: reserve the sticky-header height with `scroll-padding-top`, use mandatory vertical snapping, and make each row a non-skippable start snap point so a partially clipped row is never the resting state.

## Continuous Improvement

- If recurring style or architecture ambiguity appears during a task, propose a minimal update to `AGENTS.md` or `JAVASCRIPT.md`.
- Keep rule updates specific, short, and non-duplicative.
- Prefer updating the single source of truth instead of repeating local one-off conventions in code.

## Workspace Hygiene

- Follow [`docs/README_DEV.md`](docs/README_DEV.md#monthly-workspace-archive) for retention of `.chatgpt/`, `.handoff/`, and `.audit/` artifacts. Do not manually delete eligible history or create a competing archive layout.

## Encoding

- Keep text files in UTF-8.
- In fragile symbol sets (spaces/quotes/dashes in regex or mapping tables), prefer explicit code forms as described in `docs/JAVASCRIPT.md`.
- Never rewrite JS files via shell-wide read/replace/write flows (`Get-Content -Raw` -> `Set-Content`) because it can corrupt Cyrillic and typographic symbols.
- Never rewrite Markdown/docs via shell-wide read/replace/write flows (`Get-Content`/`Set-Content`); use targeted `apply_patch` edits to preserve file encoding.
- For JS edits, prefer targeted `apply_patch` hunks.
- Do not require per-file mojibake `rg` scans during refactor passes; rely on the build gate (`node tools/build.js`) to block production mojibake.

## Safe Text-File Editing

- All repository text files are UTF-8.
- Ordinary Cyrillic must remain ordinary readable UTF-8 text.
- Do not rewrite source files through PowerShell pipelines.
- Do not use `Get-Content | Set-Content`.
- Do not read a whole source file, call `.Replace(...)`, and write the whole file back through PowerShell or shell tooling.
- Do not use shell redirection to replace JavaScript or other source files.
- Do not use ad-hoc full-file transcoding.
- Do not run iterative mojibake-recovery transformations over whole source files.
- Do not rewrite an entire file for a targeted change.
- Use `apply_patch` for targeted source edits.
- Preserve existing encoding and line endings.
- If a targeted patch unexpectedly changes unrelated Cyrillic, typography, or large unrelated regions, stop immediately.
- Restore only changes introduced by the current agent operation, then reapply the intended edit safely.
- Do not restore a whole file from `HEAD` when that could remove user changes unless the user explicitly approves it.
- If a safe targeted patch is not possible, stop and report the blocker instead of switching to a whole-file shell rewrite.

## Post-Edit Verification

- Inspect `git diff --stat`.
- Inspect the complete diff of every changed file.
- Verify that no unrelated text changed.
- Run the relevant syntax checks.
- Run the relevant build when the task affects buildable source.
