# S920 Docker releases

S920 stable использует двухфазный локальный release lifecycle. Подготовка всегда
отделена от активации; ни build, ни успешная проверка не заменяют stable
автоматически. Runtime-state хранится вне Git в
`~/.local/state/onliner/releases/` с mode `0700`, receipts/configs — `0600`,
snapshot — `0400`.

## Контракт

`npm run release:prepare` собирает точный snapshot разрешённых Docker inputs из
`Dockerfile`, `.dockerignore`, `compose.yaml`, package metadata и деревьев,
которые копирует Dockerfile. Symlink, private data, certificates, secrets,
`node_modules`, generated/runtime data и превышение лимитов закрывают операцию с
ошибкой. Dirty working tree разрешён: source of truth кандидата — хешированный
snapshot, а не Git commit.

Существующий `Dockerfile` выполняет `npm ci` по snapshot lockfile и
`npm run verify`; затем та же build-сессия создаёт stable bundle с
`ONLINER_BASE_URL`. Receipt связывает полный file manifest, snapshot SHA256,
build args, Dockerfile, bounded log, tag и точный Docker image ID. Docker build
cache не отключается. Подготовка не вызывает Compose `up`.

`npm run release:apply -- <id>` принимает только подтверждённый `PASS` receipt,
неизменённые snapshot/config/image и совпадающий текущий source manifest. Stable
image, effective Compose config, security contract и dev fingerprint должны
оставаться теми же, что при подготовке. Активация использует сохранённый
rendered Compose config с `--no-build`; исходный config и image сохраняются до
изменения контейнера.

Перед заменой создаётся `operation.json`. Если процесс оборван, следующая
изменяющая release-команда сначала восстанавливает recovery config, независимо
проверяет его и пишет отдельный recovery receipt. При обычной ошибке apply
восстановление происходит сразу. Неуспешное восстановление оставляет journal и
возвращает ненулевой exit code для ручной диагностики.

`npm run release:rollback -- <id>` откатывает только если указанный релиз сейчас
является stable и имеет успешный activation receipt. Сам rollback также
journaled; при его ошибке adapter пытается вернуть исходный активный кандидат и
проверяет это отдельно. Повторный apply/rollback уже достигнутого состояния не
пересоздаёт контейнер.

## Runtime acceptance

После каждого реального изменения adapter проверяет:

- container health и точный image ID;
- read-only root, user `node`, dropped capabilities, no-new-privileges, CPU,
  memory, PID limit и loopback-only port;
- три ожидаемых read-only private mounts;
- локальный HTTP и существующий Tailscale HTTPS route;
- storefront, `/app/`, `dist/launchpad.js`, manifest, Ledger/payroll/nb-2027 resources;
- `404` для `archive/`, Git, env, key, secret, package, Docker/Compose и
  build-tool paths;
- неизменность существующего dev container fingerprint.

Adapter не вызывает `tailscale`, не меняет serve/funnel/certificate settings и
не перезапускает dev. Managed image содержит label с SHA256 `package-lock.json`.
Новый `npm run dev` использует точный image работающего stable и отклоняет
известное несовпадение dependency lock. Старые images без label остаются
совместимым bootstrap-режимом; после первой managed activation проверка lockfile
становится строгой.

## Операционная приёмка

Сначала только диагностика и подготовка:

```bash
npm run release:status
npm run release:test
npm run release:prepare
```

Из вывода сохранить `<id>` и вручную проверить
`~/.local/state/onliner/releases/<id>.json`, image ID, snapshot SHA256 и bounded
prepare log. Затем в отдельном согласованном окне:

```bash
npm run release:apply -- <id>
npm run release:status
docker inspect onliner --format '{{.Image}} {{.State.Health.Status}}'
curl --fail --silent --show-error "$ONLINER_STABLE_URL/dist/manifest.json" >/dev/null
curl --fail --silent --show-error "$ONLINER_DEV_URL/dist/manifest.json" >/dev/null
```

Rollback — только операторское решение для уже активированного id:

```bash
npm run release:rollback -- <id>
npm run release:status
```

Не удалять `operation.json` вручную. При `pendingRecovery` сначала сохранить
status/error receipts; повторная изменяющая команда выполнит предусмотренное
восстановление. Если recovery снова завершился ошибкой, остановиться и проверять
сохранённые candidate/previous configs и фактический контейнер вручную.

## Единая публикационная граница

`tools/build.js` формирует build-owned public artifact только из storefront,
`dist`, `ledger`, `sandbox` и необходимых CSS/JS/font/favicon assets. Docker,
GitHub Pages, legacy serve и dev используют этот же staging-контракт; workflow
не содержит независимого allowlist. Локальные runtime mounts остаются отдельным
private-контуром и не включают `archive/`.

Release snapshot по-прежнему содержит только существующие bounded Docker build
inputs и не является вторым publish artifact. `archive/` отклоняется явно и
проверяется изолированным release smoke. Это изменение не активирует release,
не пересоздаёт stable/dev и не меняет Tailscale.

## Dev как user-service

Dev запускается сервисом `onliner-dev` (systemd `--user`, linger включён), а не
руками в терминале. Unit хранится в `deploy/systemd/onliner-dev.service` и
ставится копированием:

```bash
cp deploy/systemd/onliner-dev.service ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now onliner-dev
```

Управление:

```bash
systemctl --user status onliner-dev
systemctl --user restart onliner-dev
systemctl --user stop onliner-dev
journalctl --user -u onliner-dev -n 100 -f
```

Сервис запускает `node tools/dev.js` напрямую, чтобы SIGTERM дошёл до
контейнера `onliner-dev` (`--rm`). `docker rm -f onliner-dev` до старта и после
остановки убирает остатки после жёсткого убийства, поэтому второй запуск не
упирается в занятое имя и порт 5174. При падении сборки сервис перезапускается
каждые 15 секунд; причина видна в `journalctl`. Не запускайте `npm run dev`
вручную, пока сервис активен. Stable `onliner` (:8443) этот сервис не трогает.

## Приватные настройки

Хост tailnet, адреса stable и dev не хранятся в репозитории и не попадают в публичную сборку
GitHub Pages. Они лежат на S920 вне репозитория, в `~/.config/onliner/env` (права `600`),
строками `KEY=VALUE`:

- `ONLINER_STABLE_URL` — origin stable (`https://<tailnet-host>:8443`), для `release:prepare/apply`.
- `ONLINER_DEV_URL` — origin dev (`https://<tailnet-host>:8444`), для `npm run dev`.

Сначала читается переменная окружения, потом этот файл; путь можно сменить через
`ONLINER_PRIVATE_ENV`. Без значения `release.py` и `dev.js` останавливаются с ошибкой
`MISSING_PRIVATE_SETTING`, образ без `ONLINER_BASE_URL` не собирается. Клиентский код определяет
приватный origin по `location` (суффикс `.ts.net`), а `npm test` проверяет `tools/public-host-smoke.js`:
в исходниках нет хоста tailnet, адресов LAN и путей хоста. После сборки то же самое проверяет
`node tools/public-host-smoke.js --built` (`dist/` и `build/public/`).
