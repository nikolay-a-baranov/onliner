# Onliner Toolbar

Набор bookmarklet-инструментов и вспомогательной инфраструктуры для редакционных
процессов Onliner.

Проект собирает рабочую панель команд, инструменты для админки WordPress,
reader-режим, редакционные проверки, генерацию служебных полей, работу с медиа,
cleanup HTML и отдельные сервисные сценарии.

## Что делает проект

- Собирает текущую страницу инструментов `index.html`; legacy-страница
  `legacy.html` создаётся только при явной legacy-сборке.
- Генерирует bookmarklet/loaders в `dist/`.
- Даёт launchpad-панель с командами, группами, roadmap и role-aware режимами.
- Поддерживает reader-режим с отдельным HUD и reader-командами.
- Выполняет редакционные actions: cleanup, audit, titles, excerpt, slug,
  media, publish/submit параметры и другие рабочие сценарии.
- Содержит shared UI/surface систему для панелей, тулбаров, хоткеев, glyph/icon
  rendering и layout-поведения.
- Поддерживает диагностические команды для ограниченного круга пользователей.

## Быстрый старт

```powershell
npm.cmd install
npm.cmd run dev
```

Локальная витрина:

```text
https://desktop-ih35ogb.local:5173/
```

Ручная сборка:

```powershell
node tools/build.js
```

По умолчанию сборка использует module registry с однократным включением каждого
модуля. Для диагностического сравнения со старым bundler используй
`node tools/build.js --inline`.

Все автоматические smoke- и QA-проверки запускаются одной командой:

```powershell
npm.cmd test
```

## Основная структура

- `src/` — исходники активных bookmarklet-инструментов.
- `src/actions.js` и `src/actions/*` — registry и реализация команд.
- `src/runtime/*` — context, scenarios, commands, groups и runtime metadata.
- `src/runtime/launchpad/*` — launchpad-specific runtime helpers.
- `src/core/*` — общие CMS/DOM/transform/widget/service helpers.
- `src/core/surface/*` — shared UI, toolbar, panel, design, icon и hotkey
  инфраструктура.
- `src/pipe/*` — reusable text/content pipelines.
- `tools/` — сборка, storefront generation и служебные scripts.
- `dist/`, `index.html` — generated output; `legacy.html` и `dist/legacy/`
  создаются только при явной legacy-сборке.

## Source of Truth

Поведение меняется в `src/` и `tools/`.

Установленный Launchpad bookmarklet содержит короткий loader и при каждом
запуске загружает `dist/launchpad.js` с GitHub Pages. Основной bundle содержит
embedded runtime/actions, а отдельные tools, loaders и legacy entries остаются
самостоятельными generated-файлами в `dist/`.

Generated files не редактируются вручную:

- `dist/`
- `dist/loaders/`
- `dist/manifest.json`
- `index.html`
- `legacy.html` (только после `node tools/build.js --legacy`)

После изменений production JS запускай:

```powershell
node tools/build.js
```

## Хоткеи

Хоткеи считаются альтернативным способом вызвать ту же команду, что клик или
тап по кнопке. Если команда отрисована в панели, hotkey должен идти через тот же
button/action path. Прямой запуск action из hotkey допускается только как
fallback для команды без видимой кнопки.

Command hotkey metadata живёт в `src/runtime/commands.js`.

Основные runtime-сочетания:

- `Alt+0` — roadmap, где применимо.
- `Alt+1..9` — текущий порядок видимых групп, roadmap или команд внутри
  раскрытой группы.
- <code>Alt+`</code> — переключение режима launchpad.
- <code>Alt+\</code> — переключение темы launchpad.

## Диагностика

Команда `diagnostics` подключается через обычный runtime/action flow.

Source of truth:

- `src/core/diagnostics.js` — включение, script id, developer users и targets.
- `src/runtime/scenarios.js` — подключение команды к resolved groups.
- `src/actions/diagnostics.js` и `src/actions/diagnostics/*` — выполнение.

Dev-доступ к диагностике проверяется по `realUser`. Точечный доступ можно
включать отдельно через users, user ids или roles в diagnostics config.

Ignored `qa/diagnostics/*` может оставаться локальным reference material, но
production imports не должны зависеть от `qa/`.

## Документация

Канонический репозиторий проекта: `/home/klanbarana/projects/onliner`;
идентификатор Hub и MCP resource: `onliner`. Для актуального контекста
используйте репозиторные документы через MCP, а не загруженные копии.
Общие правила KB принадлежат Core (`kb:core/DOCUMENTATION.md`,
`kb:core/GIT.md`); проектные инструкции — `AGENTS.md`.

S920: текущий release-контракт описан в [`docs/s920-release.md`](docs/s920-release.md),
история реализации — в [`docs/plans/s920-release-automation.md`](docs/plans/s920-release-automation.md).
Stable и dev независимы; подготовка кандидата не означает его активацию.
[`AUDIT_SERVER_MIGRATION.md`](AUDIT_SERVER_MIGRATION.md) — исторический аудит
от 2026-10-21, не текущая спецификация окружения.

- `docs/project.md` — карта проекта и куда смотреть при изменениях.
- `docs/npm-scripts.md` — единый справочник по npm-командам, их коду и side
  effects.
- `docs/architecture.md` — ownership rules и архитектурные границы.
- `docs/structure.md` — текущая структура source layers.
- `docs/README_DEV.md` — локальный dev-flow.
- `docs/JAVASCRIPT.md` — правила JavaScript-кода и безопасного редактирования.
- `docs/references.md` — индекс приватных ресурсов под исключённым из Git
  `archive/`.
- `docs/proofreading-evidence-workflow.md` — путь от телеметрии корректуры к
  проверенной и вручную одобренной задаче на улучшение.
- `docs/work/` — реестр работы: баги, фичи, идеи, вопросы и долг, по файлу на запись; сводка в `docs/work/INDEX.md`. `TODO.md` — только указатель.
- `docs/plans/` — исполняемые планы для долгих и рискованных изменений.
- `CHANGELOG.md` — журнал значимых изменений поверх истории Git.
- `docs/decisions/` — зафиксированные архитектурные решения.
- `docs/debt/` — известный technical debt.
- `docs/notes/` — справочные наблюдения и сырые материалы, не являющиеся backlog.

## Правила разработки

- Не переписывай generated output вручную.
- Не дублируй command metadata в feature files, если оно уже есть в runtime.
- Для UI-панелей используй shared surface/toolbar primitives.
- Для JS-правок соблюдай `docs/JAVASCRIPT.md`.
- Для production JS после правок запускай `node tools/build.js`.
