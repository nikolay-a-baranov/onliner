---
id: PLT-003
title: PWA: отдельный домашний экран app/ с плитками из групп Launchpad
area: PLT
type: idea
status: in-progress
created: 2026-12-10
links: manifest.webmanifest, src/runtime/groups.js, src/runtime/commands.js
---

`start_url` манифеста сейчас указывает на витрину (`.`). Идея: отдельная страница `app/`, плитки генерируются из метаданных команд и групп (`src/runtime/groups.js`, `commands.js`), набор зависит от origin (приватный: Ledger/payroll; публичный: справка, sandbox).

Первая версия статичная, без Service Worker и офлайна. Обсуждалось 2026-12-09/10; прежних записей про PWA в проекте не было.

Решения владельца 2026-12-10: домашний экран только из эмодзи Fluent Emoji Flat (как в `src/core/surface/icon.js`), без заголовков, подписей, версий и рамок; две колонки; раскладка пересчитывается от одного параметра `layout.columns` в `app/index.html`. Страница лежит в `app/`, `start_url` манифеста — `app/`.

Осталось: деплой (GitHub Pages и stable S920), кнопка возврата (PLT-009), решение по хосту tailnet (PLT-006).
