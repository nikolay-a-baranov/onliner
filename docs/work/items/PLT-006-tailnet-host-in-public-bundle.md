---
id: PLT-006
title: Хост tailnet в публичном бандле: публиковать или нет
area: PLT
type: question
status: proposed
created: 2026-12-10
---

Хост tailnet (`<tailnet-host>`) присутствует в `dist/launchpad.js`, `reader.js`, `author.js`, `report.js`, `ledger/*` и `tools/storefront/app.js` публичной сборки; в `ledger/index.html` он уже был на `origin/main`.

Доказательство: 2026-12-09, `main@2e5f8d8`, изолированная копия в /tmp, `npm run build` и `build.js --stage` прошли, 554 файла, 16 МБ, манифест и иконки включены, `local-data`, `local-tools`, `archive`, `.git`, env и ключей нет. Не проверено: деплой Pages, установка PWA на устройстве. Решение за владельцем; до него 9 локальных коммитов не пушатся.

Решение владельца 2026-12-10: уже опубликованное принимаем, историю Git не переписываем
(`git filter-repo` и force push не делаем). Из HEAD хост tailnet и адрес LAN убраны: клиентский код
определяет приватный origin по `location`, значения stable и dev лежат в `~/.config/onliner/env`
на S920 (см. `docs/s920-release.md`), публичную сборку проверяет `tools/public-host-smoke.js`.
Статус пункта и `docs/work/INDEX.md` не менялись: до коммита, push и релиза это правка владельца.
