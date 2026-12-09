# F16 · HUB (puntos de integración móvil ↔ API / shared / web)

Una fila por punto donde el móvil depende de otra capa. Certeza: V/I/D (`DISCOVERY-G1.md`). Actualizado 2026-11-18.

| ID | Punto | Dónde | Estado | Fase |
|---|---|---|---|---|
| H16-001 | Plantillas de WhatsApp (`catalog:read`, `templateCode` en `/mora/:id/activities`) | `app/mora/[creditId].tsx`, `app/cliente/[id].tsx`, `app/rutas/mapa.tsx:209` | V — falta en móvil | P3 (componente) / P6 |
| H16-002 | Selector de oficina en el alta (422 `CLIENT_BRANCH_*`) | `office-choice.ts` | V en código; **sin probar en teléfono** | P5 |
| H16-003 | `otherCredits` en la ficha | `other-credits.ts` | V; sin probar en teléfono | P5 |
| H16-004 | 404 de una acción en cola (cliente ya no visible) | `sync/rejection.ts:318-336` | V (explicado) | P2 |
| H16-005 | `workspace` (`/auth/me.account.workspace`) | solo `theme.ts` | V — no se lee | P9 |
| H16-006 | `SCHEMA_VERSION` borra la cola al cambiar | `db.ts:199-206` | **V** — resuelto en P0-A (sin borrado por versión; `db-rules.test.ts`). Rama sin mergear | P0-A |
| H16-007 | 401 / `AUTHZ_STALE` en la cola | `queue.ts:701`, `api-client.ts:71-78` | V — 401 conserva la cola; **D**: qué pasa tras `clearSession` | P2 |
| H16-008 | Permisos como strings | `tabs.ts:32-38`, `session.ts:56` | **V** | P2 |
| H16-009 | Eliminar cuenta y re-aceptar términos | `GET /legal/me`, `POST /legal/acceptances`, `POST /privacy/requests` | V — el móvil no los usa | P1 |
| H16-010 | `PII_MOBILE_MASK` (def. `off`) | `env.validation.ts:25` | V | P5 |
| H16-011 | Inicio de ruta con `unauthenticated` no se encola | `app/rutas/preview.tsx:71-79` | **V (bug)** | P2 |
| H16-012 | Paquetes de mapa offline sin UI; tiles por defecto = OSM público | `maps/offline-packs.service.ts`, `maps/tiles.ts:21,31-34` | **V** | P3c, D-7 |
| H16-013 | Sin tracking GPS en API ni móvil | grep | V — **decidido: no se construye** | P3 |
| H16-014 | Rutas sin `rev`; control por estado | `routes.service.ts:839`, `routes.errors.ts:67` | V | P3d, D-14 |
| H16-015 | `GET /health/live` público, sin uso | `health.controller.ts:15,22` | V | P2 |
| H16-016 | Sin sync incremental | `apps/api/src` | V | P3d, P2 |
| H16-017 | `POST /payment-requests` sin `id` idempotente | `payments` DTO | V | P7, R-4 |
| H16-018 | Recordatorios con nombre del cliente | `agenda-reminders.ts:206-212` | V | P4 |
| H16-019 | Sin calendario nativo | `package.json` | V | P4 |
| H16-020 | Firma: la API acepta `SIGNATURE`; el móvil no la implementa | `field.service.ts:55` | V | D-10 |
| H16-021 | Hash de evidencia calculado en servidor sobre la foto comprimida | `uploads.service.ts:3-4,41` | V — **decidido: servidor autoritativo** | P3e |
| H16-022 | `/analytics/*` con `report:read` (COLLECTOR); sin consumo móvil | API | V / I (acotación) | P9 |
| H16-023 | `fileId` y enlaces firmados sin uso | `/files/:id/link` | V | P5 |
| H16-024 | Pines SSL vencen 2027-09-30 | `app.json` | V | P11 — P0-B: `edgeToEdgeEnabled` y `predictiveBackGestureEnabled=false` explícitos; permisos idénticos al APK 53 |
| H16-025 | `allowBackup="true"` + llave en SecureStore que no viaja | manifiesto generado (prebuild) | V — P0-A: las reglas excluyen todo el dato local; respaldo real **sin probar** | P0-A |
| H16-026 | Datos operativos fuera de SQLite (fotos, borradores de ruta, llave) | `queue-photos.ts`, `route-draft.ts`, `at-rest.ts` | V — P0-A: verificador de fotos, borradores y llave (solo reporta). Rama sin mergear | P0-A |
| H16-027 | `VisitOutcome.NOT_FOUND` existe en API; el móvil no lo ofrece | `visit-outcome.enum.ts`, `visit-result.ts:15-25` | V | P3 |
| H16-028 | `expo-file-system` → `/legacy` en SDK 54 vs `queue-photos.ts` | changelog 54 | V | P0-B — P0-B: `/legacy` en 5 archivos y 3 pruebas (rama `f16/p0b-sdk54`, sin mergear); el puente se retira en el salto 55 |
| H16-029 | Retención de `Idempotency-Key` en el servidor | API | **D** | P2, D-21 |
| H16-030 | SDK 54 fuera de la ventana de soporte de Expo; Nueva Arq. activable en 54 | changelog / política | I / V | P0-D, D-3 — P0-B: SDK 54.0.38, RN 0.81.5, vieja arquitectura; Reanimated 3.19.5 y FlashList 1.8.3 hasta P0-D1 (rama `f16/p0b-sdk54`, sin mergear) |
| H16-031 | `/legal/me`, `/legal/acceptances`, `/legal/consents/:purpose`, `/privacy/requests(/mine)` reutilizables en móvil | `legal.controller.ts`, `privacy-requests.controller.ts` | V | P1-C |
| H16-032 | Eliminación/exportación **no ejecutan** (tickets manuales) | `privacy-requests.*` | V | P1-D |
| H16-033 | `GET/DELETE /auth/sessions` sin consumo móvil | `auth.controller.ts:251-267` | V | P1-C |
| H16-034 | Sin tombstones/revocaciones/`since` para sincronizar eliminaciones | API | V | P1-D, D-S5 |
| H16-035 | Archivos en disco local de la API (sin S3/R2, sin cifrar, sin respaldo) | `uploads.service.ts` | V | P1-D, D-S8 |
| H16-036 | **`allowBackup="true"` sin `dataExtractionRules`/`fullBackupContent`** | manifiesto generado con `expo prebuild` (2026-11-18) | V — resuelto en P0-A (reglas en `prebuild` y lint); manifiesto del AAB **sin verificar** (P0-C) | P0-A |
| H16-038 | Versión única de React para web y móvil (`pnpm.overrides`, `node-linker=hoisted`); subir SDK 53 obliga a Next 15 | `package.json` raíz, `.npmrc` | V (2026-12-03) | P0-B — P0-B: React 19.1.0 y Next 15.5 en web y móvil, verificado en pantalla 2026-12-08 (ramas apiladas, sin mergear) |
| H16-037 | `SCOPE_RLS_MODE`/`PII_MOBILE_MASK` en prod | `env.validation.ts` | D | P1-D, P3 |
