# Dev-flow для onliner

Короткая шпаргалка, чтобы не вспоминать заново, как запускать локальную разработку букмарклетов на компьютере, iPad и iPhone.

Полный список npm-команд, их точек входа и side effects находится в
[`npm-scripts.md`](npm-scripts.md).

## Что настроено

Локальная разработка теперь работает через один HTTPS-адрес:

```text
https://desktop-ih35ogb.local:5173/
```

Этот адрес открывается с компьютера, iPad и iPhone в одной локальной сети.

Настроено:

```text
npm.cmd run dev
```

Эта команда одновременно:

- следит за изменениями файлов;
- пересобирает проект после сохранения;
- раздаёт проект локально по HTTPS;
- отключает cache dev-сервера.

## Обычный запуск

В начале работы открыть VSCode в корне проекта и запустить:

```powershell
npm.cmd run dev
```

После запуска открыть витрину:

```text
https://desktop-ih35ogb.local:5173/
```

На S920 тот же `npm run dev` запускает изолированный read-only контейнер на
`127.0.0.1:5174`, опубликованный существующим Tailscale route на `:8444`. По
умолчанию он использует точный image работающего stable, чтобы Node 24 и
`node_modules` соответствовали `package-lock.json`. Managed image с другим
lockfile завершается ошибкой `DEV_IMAGE_DEPENDENCIES_STALE`; сначала нужно
подготовить и отдельно принять новый release. Уже работающий dev release-команды
не перезапускают.

На iPad и iPhone открывать тот же адрес.

## Обычное завершение

В терминале, где запущен dev-сервер:

```text
Ctrl+C
```

## Как работает обновление

Флоу такой:

```text
1. Правишь файл в VSCode
2. Auto Save сохраняет файл
3. watcher видит изменение
4. build запускается сам
5. обновляешь страницу или заново запускаешь букмарклет
```

Auto Save должен быть включён:

```text
Files: Auto Save = afterDelay
Files: Auto Save Delay = 1000
```

## Режимы на витрине

На карточке Launchpad есть переключатель режимов.

Режимы:

```text
GIT / GH   → GitHub Pages
LOC        → локальный HTTPS dev-server
JAV        → inline javascript
```

На GitHub Pages локальные режимы не должны быть доступны для обычного использования. Локальная разработка идёт через `desktop-ih35ogb.local`.

## Локальный bookmarklet

Для разработки нужен локальный режим.

Локальный bookmarklet должен грузить скрипт с текущего local origin:

```text
https://desktop-ih35ogb.local:5173/dist/launchpad.js
```

Если витрина открыта локально, local base берётся из `location.origin`, поэтому старый сохранённый IP не должен перебивать текущий адрес.

## Если iPad показывает старое

Проверить прямой файл:

```text
https://desktop-ih35ogb.local:5173/tools/storefront/app.js
```

Если там старый адрес или старое поведение:

1. закрыть вкладку;
2. открыть заново;
3. при необходимости открыть витрину с явным base:

```text
https://desktop-ih35ogb.local:5173/?local-base=https://desktop-ih35ogb.local:5173
```

Но после последней правки это обычно не должно быть нужно.

## HTTPS и сертификаты

Сертификат для локального HTTPS лежит в `.certs/`:

```text
.certs/ih35ogb.pem
.certs/ih35ogb-key.pem
```

Он выпущен для:

```text
desktop-ih35ogb.local
localhost
127.0.0.1
```

Root CA от mkcert установлен на компьютере и добавлен на iPad/iPhone. Поэтому Safari должен открывать локальный HTTPS без предупреждений.

Если сертификаты сломаются или hostname поменяется, надо перевыпустить сертификат через `mkcert`.

## Что коммитить

Можно коммитить:

```text
package.json
package-lock.json
tools/build.js
tools/storefront/app.js
```

Не коммитить:

```text
node_modules/
.certs/
secret.local.json
```

Они уже должны быть в `.gitignore`.

## Build and Pages delivery

The repository and the GitHub Pages artifact are different concerns.

The repository keeps the full development context:

```text
src/
tools/
docs/
.github/
server.js
package.json
```

The installed Launchpad bookmarklet stores only a small loader. On every run it
requests:

```text
/dist/launchpad.js
```

The build creates:

- `dist/launchpad.js` with embedded runtime and action modules
- separate `dist/<tool>.js` files for standalone or dynamically loaded tools
- `dist/loaders/*` for separately installed bookmarklets
- active manifest in `dist/manifest.json`
- generated `index.html`
- with `node tools/build.js --legacy`: `legacy.html`, `dist/legacy/*`, and
  `dist/legacy/loaders/*`

The Pages workflow uploads only `build/public/`, staged by `tools/build.js`.
Docker, legacy serve, and dev consume the same build-owned boundary; the
workflow has no independent handwritten allowlist. The boundary preserves:

```text
/dist/launchpad.js
/dist/manifest.json
/dist/*.js
/dist/loaders/*
/dist/legacy/* when explicitly building legacy
/dist/legacy/loaders/* when explicitly building legacy
```

Also preserve the generated storefront pages and their linked CSS, JS, font, and
favicon assets. Source, docs, local data, and `archive/` are not copied into the
artifact and therefore cannot be resolved through supported HTTP servers.

## S920 releases

Постоянный двухфазный Docker lifecycle описан в
[`s920-release.md`](s920-release.md). Короткий безопасный порядок: сначала
`npm run release:status`, `npm run release:test` и `npm run release:prepare`,
затем ручная проверка receipt; `release:apply` и `release:rollback` выполняются
только в отдельно согласованном операционном окне.

## Runtime diagnostics command

The `diagnostics` command is a tracked runtime/action feature, not a local
`qa/` dependency.

Source of truth:

```text
src/core/diagnostics.js
src/runtime/scenarios.js
src/actions/diagnostics.js
src/actions/diagnostics/
```

Access model:

- developer access is attached to the `service` group by `realUser`
- targeted access is attached to the `feedback` group by configured users,
  user ids, or roles
- `qa/diagnostics/*` may exist as local reference material, but production
  imports must not depend on ignored `qa/` files

When changing diagnostics visibility or script selection, update
`src/core/diagnostics.js`, then run:

```powershell
node tools/build.js
```

## Local QA captures

The ignored root `qa/` directory is a temporary inbox for browser captures,
logs, authenticated HTML, and exploratory artifacts. Automated checks must use
versioned inputs from `tools/fixtures/qa/` instead.

Periodically move completed local captures under the ignored private boundary,
for example `archive/workspace/2026-10/qa/`. Preserve repository-relative paths
and a checksum manifest. Do not include `dist/`, local certificates, secrets,
or other reproducible build output. Review authenticated captures before
copying the archive to any shared or cloud storage.

## Monthly workspace archive

Completed local working history includes both `YYYYMM` directories and the
strict timestamped artifacts produced in `.chatgpt/`, `.handoff/`, and
`.audit/`. An artifact is eligible only when its parsed date is earlier than
the current local month. Unknown names, loose documentation such as
`.chatgpt/README.md`, and current-month material remain untouched.

Preview eligible artifacts without changing files:

```powershell
npm.cmd run maintenance:archive
```

Apply the archive manually with `npm.cmd run maintenance:archive:apply`. The
command writes temporary `.partial-<pid>` artifacts under
`archive/workspace/`, verifies every archived file, checks
that the source layout and contents did not change during the run, and then
publishes the ZIP, JSON manifest, and SHA-256 file. Only after publication are
the verified sources removed. A failed pre-publication run cleans its partial
outputs and leaves sources intact. Existing final archive artifacts are never
overwritten.

Paths inside new archives are repository-relative, including the leading dots
in `.chatgpt/`, `.handoff/`, and `.audit/`. Restore by extracting the ZIP into
the repository root after first checking that no destination path would be
overwritten. Archives created before this convention may use `chatgpt/`,
`handoff/`, and `audit/` without leading dots and require mapping those three
directories during restoration.

Register the same operation in Windows Task Scheduler for 10:00 on the first
day of every month:

```powershell
npm.cmd run maintenance:archive:schedule
```

The scheduled task uses `StartWhenAvailable`, so a missed start runs when the
computer is available. Unrecognized loose files and non-monthly directories
remain in the workspace. Treat the sibling archive as local data: back it up
separately and review its contents before uploading it anywhere.

Inspect the installed task and its last result:

```powershell
Get-ScheduledTask -TaskName "Onliner Monthly Workspace Archive"
Get-ScheduledTaskInfo -TaskName "Onliner Monthly Workspace Archive"
```

Remove only the schedule, without touching archives or workspace files:

```powershell
Unregister-ScheduledTask -TaskName "Onliner Monthly Workspace Archive" -Confirm
```

The private storage and verification contract is recorded in
[`AD-006`](decisions/AD-006-private-archive-boundary.md). Existing workspace
history, auxiliary references, and historical implementations are separated
under `archive/workspace/`, `archive/references/`, and `archive/legacy/`; the
tracked discovery index is [`references.md`](references.md).

## Runtime hotkeys

Hotkeys are alternate input for visible toolbar controls.

Rules:

- command hotkey metadata lives in `src/runtime/commands.js`
- launchpad and reader should route hotkeys through the same button click/action
  path used by mouse and touch input
- direct `actions.run(...)` from hotkey handlers is fallback-only for commands
  without a rendered button
- `Alt+0` opens roadmap where applicable
- `Alt+1..9` follows the current visible launchpad/reader group or roadmap
  ordering
- <code>Alt+`</code> cycles launchpad mode
- <code>Alt+\</code> toggles launchpad theme

## Быстрая диагностика

Проверить scripts:

```powershell
node -e "const p=require('./package.json'); console.log(p.scripts)"
```

Ожидаемо важное:

```text
dev: npm-run-all --parallel watch serve:https
serve:https: http-server . -a 0.0.0.0 -p 5173 -c-1 -S -C .certs/ih35ogb.pem -K .certs/ih35ogb-key.pem
```

Проверить JS-синтаксис после ручных правок:

```powershell
node --check tools/build.js
node --check tools/storefront/app.js
```

## Коротко

Запомнить надо только это:

```powershell
npm.cmd run dev
```

И открыть:

```text
https://desktop-ih35ogb.local:5173/
```

Дальше правки сохраняются автоматически, build запускается сам, а локальный bookmarklet грузится с локального HTTPS.
