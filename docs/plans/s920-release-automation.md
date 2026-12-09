# Автоматизация релизов S920

Status: completed
Last reviewed: 2026-12-08

## Sources

- Пользовательское задание по продолжению `server-migration` от 2026-12-08.
- [`../README_DEV.md`](../README_DEV.md)
- [`../npm-scripts.md`](../npm-scripts.md)
- Проверенные локальные receipts в `~/.local/state/onliner/releases/`.

## Objective

Проект предоставляет воспроизводимые команды подготовки, активации, отката и
диагностики Docker-релизов S920 без автоматической активации и без влияния на
независимый dev-контейнер.

## Scope

- Один Python stdlib adapter в `tools/release.py` и изолированные smoke-тесты.
- Неизменяемый ограниченный snapshot Docker build inputs.
- Docker build с существующим cache и встроенным `npm run verify`.
- Compose activation/rollback с lock, journal и восстановлением.
- Проверки container security, HTTP/HTTPS, bookmarklet, private mounts и deny paths.
- Документация проекта и анализ отдельного будущего этапа GitHub Pages.

## Non-goals

- Активация нового stable или реальный rollback в ходе реализации.
- Изменение Tailscale, GitHub Actions, GitHub Pages или dev-контейнера.
- Новый CI-сервис, очередь, репозиторий или dependency.

## Current milestone

Adapter реализован; финальный prepared candidate создан без изменения stable/dev.

## Affected areas

- `tools/release.py`, `tools/release-smoke.py`, `package.json`.
- `docs/README_DEV.md`, `docs/npm-scripts.md`, `docs/project.md`, `CHANGELOG.md`.

## Dependencies and decisions needed

- Stable остаётся контейнером `onliner` на `127.0.0.1:5173`, dev — отдельным
  `onliner-dev` на `127.0.0.1:5174`.
- Public workflow меняется только отдельным согласованным этапом.

## Steps

- [x] Реализовать bounded snapshot, build receipt и lock.
- [x] Реализовать apply/rollback journal, preconditions и recovery.
- [x] Реализовать runtime acceptance и bounded status.
- [x] Покрыть success, rejection, conflict, failure, recovery и retry.
- [x] Обновить документацию и выполнить полную проверку diff/verify.

## Acceptance criteria

- Все четыре запрошенные npm-команды существуют и имеют ненулевой exit code при
  ошибке.
- `prepare` не требует чистого Git и ничего не активирует.
- `apply` отклоняет изменённый/unconfirmed candidate и изменившийся stable.
- Activation failure восстанавливает и отдельно проверяет прежнюю конфигурацию.
- Ни один из тестов не изменяет реальные контейнеры или private data.

## Verification

- `python3 tools/release-smoke.py`
- `python3 -m py_compile tools/release.py tools/release-smoke.py`
- `npm run verify`
- `git diff --check`, полный diff и `git diff --stat`.

## Progress and evidence

- 2026-12-08 — подтверждены `main`, HEAD `b23c386f4b424c9eee7d886e613f22623cdadf75`
  и существующие незакоммиченные изменения; stable/dev read-only inspection
  соответствует переданному состоянию.
- 2026-12-08 — изучены project/central contracts, Dockerfile, Compose, workflow и
  receipts релиза `20261208-092419`; реальных lifecycle-операций не выполнялось.
- 2026-12-08 — `npm run verify` PASS; `npm run release:test` PASS, 7 tests.
- 2026-12-08 — локальный HTTP и Tailscale HTTPS acceptance текущего stable PASS:
  шесть разрешённых ресурсов на каждом route и восемь deny paths с `404`.
- 2026-12-08 — финальный `release:prepare` PASS для `20261208-094949`: source
  `c3670120616c0e5bb0f8354e08aaaa3a13c8f8553ce1842399b3e87c2d2bb32f`,
  snapshot `526ab223abd15714425e61880b98fa097e483862708908af3b6168d91df6ebcf`,
  image `sha256:53864ed756747802150a86a768f2c64eb463e415163fda320c669379fa532c03`.
  Snapshot содержит 692 файла / 5 724 170 байт и не содержит private prefixes,
  secrets, certificates или keys.
- 2026-12-08 — после подготовки stable сохранил container/image
  `367971fa…` / `sha256:d0a7ddf…` и health `healthy`; dev сохранил
  `1946a1d0…` / `sha256:788dfab6…`; apply/rollback не выполнялись.

## Decision log

- 2026-12-08 — verification связывается со snapshot самим существующим
  `Dockerfile`: `npm run verify` выполняется внутри build до создания image ID.
- 2026-12-08 — activation использует сохранённый rendered Compose config и
  `--no-build`; runtime state хранится только в `~/.local/state/onliner/releases`.
- 2026-12-08 — GitHub Pages allowlist должен стать build-owned publish directory,
  но workflow остаётся неизменным до отдельного согласования.

## Handoff

Реализация завершена без commit/push/activation/rollback. Следующий шаг — ручная
проверка receipt `20261208-094949` и отдельно согласованное операционное окно для
`npm run release:apply -- 20261208-094949`. GitHub Pages остаётся отдельным
согласуемым этапом.
