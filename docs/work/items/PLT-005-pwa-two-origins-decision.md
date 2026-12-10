---
id: PLT-005
title: PWA на двух origin: приватный (tailnet) и публичный (GitHub Pages) — зафиксировать решение
area: PLT
type: question
status: proposed
created: 2026-12-10
---

Предложение: приватная установка на stable S920 (`:8443`, с данными Ledger/payroll), публичная на GitHub Pages без приватных данных. Service Worker, если появится, не кэширует `local-data/*` и `local-tools/*`. После принятия записать в `docs/decisions/`.
