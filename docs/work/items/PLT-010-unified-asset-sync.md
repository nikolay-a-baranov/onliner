---
id: PLT-010
title: Одна процедура sync для локальных иконок и эмодзи (Fluent + Fluent Emoji)
area: PLT
type: debt
status: accepted
created: 2026-12-10
links: tools/fluent.js, tools/ledger/index.html, tools/ledger/year.js, src/core/surface/icon.js
---

Сейчас `tools/fluent.js sync` копирует нужные Fluent-иконки из `node_modules/@fluentui/svg-icons` в `assets/icons/fluent/`. Эмодзи (Fluent Emoji Flat) в Ledger и Launchpad грузятся с `api.iconify.design` (адрес собирают `emojiIcon` в `tools/ledger/index.html`, `emojiUrl` в `tools/ledger/year.js` и код в `src/core/surface/icon.js`), то есть зависят от внешнего ресурса и сети.

Идея: одна процедура sync с набором источников (пакет, путь-источник, путь-цель, способ поиска нужных имён в коде, манифест) вместо отдельного скрипта на каждый набор. Fluent-иконки и эмодзи были бы двумя записями в конфигурации; следующие наборы добавлялись бы ещё одной строкой.

Что нужно:

- Источник эмодзи: пакет `@iconify-json/fluent-emoji-flat` (MIT), рядом положить его LICENSE.
- Сканирование имён: Ledger использует 60 эмодзи плюс иконку WordPress (имена берутся из `emojiMaps`, `signalEmoji`, `emojiIcon(...)`, `emojiSequence([...])`, `src/core/cms.js` и `tools/ledger/year.js`), Launchpad берёт больше.
- Адреса в Ledger и Launchpad становятся относительными, запросов к iconify нет.
- Проверка в smoke: в собранных файлах нет `api.iconify.design`.
- Установка пакета в `node_modules` на машине разработки идёт отдельным разрешением владельца.

Отдельно: фавиконы доменов в Ledger идут через `t2.gstatic.com`, то есть адреса сайтов из материалов уходят в Google; решение за владельцем.
