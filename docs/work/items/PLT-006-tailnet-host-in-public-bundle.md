---
id: PLT-006
title: Хост tailnet в публичном бандле: публиковать или нет
area: PLT
type: question
status: proposed
created: 2026-12-10
---

Хост `futro-s920.jackalope-smoot.ts.net` присутствует в `dist/launchpad.js`, `reader.js`, `author.js`, `report.js`, `ledger/*` и `tools/storefront/app.js` публичной сборки; в `ledger/index.html` он уже был на `origin/main`.

Доказательство: 2026-12-09, `main@2e5f8d8`, изолированная копия в /tmp, `npm run build` и `build.js --stage` прошли, 554 файла, 16 МБ, манифест и иконки включены, `local-data`, `local-tools`, `archive`, `.git`, env и ключей нет. Не проверено: деплой Pages, установка PWA на устройстве. Решение за владельцем; до него 9 локальных коммитов не пушатся.
