---
id: PLT-003
title: PWA: отдельный домашний экран app/ с плитками из групп Launchpad
area: PLT
type: idea
status: proposed
created: 2026-12-10
links: manifest.webmanifest, src/runtime/groups.js, src/runtime/commands.js
---

`start_url` манифеста сейчас указывает на витрину (`.`). Идея: отдельная страница `app/`, плитки генерируются из метаданных команд и групп (`src/runtime/groups.js`, `commands.js`), набор зависит от origin (приватный: Ledger/payroll; публичный: справка, sandbox).

Первая версия статичная, без Service Worker и офлайна. Обсуждалось 2026-12-09/10; прежних записей про PWA в проекте не было.
