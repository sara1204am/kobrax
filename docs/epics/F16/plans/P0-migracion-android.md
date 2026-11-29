# F16 · P0 — Cimientos Android (ÍNDICE)

> **v3 · 2026-11-18.** P0 ya no es un plan único: son **planes separados** con dependencias distintas. Este archivo solo los enlaza.

| Sub-fase | Plan | Depende de | Decisiones que necesita |
|---|---|---|---|
| **P0-A** Protección de datos locales (SDK 51) | [`P0-A-proteccion-datos-locales.md`](P0-A-proteccion-datos-locales.md) | — | **D-17, D-18** (no Play, no SDK) |
| **P0-B** SDK 51→54, target 36 | [`P0-B-sdk-51-a-54.md`](P0-B-sdk-51-a-54.md) | P0-A en G7 | D-3 |
| **P0-C** Build, firma, pista interna | [`P0-C-build-play-interna.md`](P0-C-build-play-interna.md) | P0-B | D-1, D-2, D-4, D-5, D-6 |
| **P0-D1 / P0-D2** Nueva Arq. en 54 · SDK 55→58 | ficha `../FICHAS-DE-FASE.md §P0-D` (plan just-in-time) | P0-C, P2 | D-3 |

Estado de las preguntas que eran desconocidas (Q-1…Q-7) y la comparativa de SDK: `../DISCOVERY-G1.md`, `../COMPARATIVA-SDK.md`. Verificaciones: `../FICHAS-DE-FASE.md`. Gates: ninguno abierto; cada uno lo abre la usuaria.
