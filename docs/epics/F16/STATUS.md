# F16 · STATUS

> Estado vivo de la épica «Móvil al día». Gates: vocabulario de `../F13/GATES.md` (PASS · FAIL · BLOCKED · NOT_APPLICABLE). Actualizado 2026-11-18 (v3).

| Gate | Estado | Justificación / fuente |
|---|---|---|
| G0 Arnés | **PASS (revisado 2026-11-18, v3)** | `README`, `EPIC-F16`, `STATUS`, `RULES`, `HANDOFF`, `PRINCIPIOS`, `DISCOVERY-G1`, `MATRIZ-WEB-MOVIL`, `ROADMAP` v3, `FICHAS-DE-FASE`, `METODO` v2, `DECISIONES`, `DISENO-DR`, `COMPARATIVA-SDK`, `COMPARATIVA-MAPAS`, `hub/HUB`. T-DOC-1 hecha |
| G1 Discovery (épica) | **Sustancialmente cerrado; pendiente de tu confirmación** | `DISCOVERY-G1.md` (+ §9 adiciones v3). Quedan **D** puntuales (abajo). Cada módulo repite su G1 antes de su plan |
| G2 Arquitectura | **NO autorizado** | Propuesta: `DISENO-DR.md` (D+R, aprobado en concepto), migraciones (`plans/P0-A-…`), `COMPARATIVA-SDK.md` |
| G3 Roadmap | **PASS (confirmado por la usuaria 2026-11-19)** | `ROADMAP.md` v3; orden y D-3 aprobados |
| G4 Planes | **PASS solo para P0-A (2026-11-19)** | `plans/P0-A-…` validado (§16). **PASS para P0-B (2026-12-03)**. `P0-C-…` sigue en borrador, **sin G4** |
| G5–G7 de **P0-A** | **PASS con límites (cerrada por la usuaria 2026-12-03)** | `execution/VERIFICATIONS.md` · `plans/P0-A-…` §19. Límites: modo seguro ante versión futura solo en pruebas automáticas · tiempos de migración y respaldo sin medir · reglas de respaldo sin probar con un respaldo real · la corrección posterior a la revisión (`f5ef47d`) sin repetir en teléfono ni re-revisar |

## Fases de F16 (estado formal)
| Fase | Estado | Nota |
|---|---|---|
| **P0-A** | **CERRADA 2026-12-03** (con límites) · rama sin mergear a `dev` | `plans/P0-A-…` §19 |
| P0-B, P0-C, P0-D1/D2 | Planes en borrador, **sin G4** · hay trabajo exploratorio de SDK 52/53 en ramas (sin gate) | `execution/NOCHE-2026-12-02.md` |
| **P1 · Seguridad, privacidad, cumplimiento y ciclo de vida de datos** (P1-A gobierno · P1-B controles móviles · P1-C Play y cuenta · P1-D contratos de servidor) | **Definida en el ROADMAP v3 y `FICHAS-DE-FASE §P1`; sin G4; ninguna prueba ejecutada** (`SECURITY-VERIFICATIONS.md`: 0 de 42 en PASS) | **D-S1 resuelta (2026-11-18): P1-A (abogado) se hace al final del MVP; textos legales en borrador.** D-17 = SÍ (columnas del outbox en la migración 4 de P0-A). Las demás decisiones se responden una a una; D-18 = SÍ (exclusión de respaldos). **D-3 = A con ajustes (2026-11-18):** P0-A → 51→54 → Nueva Arq. en 54 → 54→58 → P2 → P3; 54 transitorio sin funcionalidades; sin ramas hasta G4. Con D-17 y D-18 respondidas, **P0-A puede pasar a G4** cuando la usuaria lo ordene (`/epic-fase plan P0-A`). **P1-D bloquea producción en Play** |
| P2 … P11 | sin abrir | heredan la ficha de privacidad y seguridad (`RULES F16-C`) |
**Documentos de la fase:** `SECURITY-PRIVACY.md` (rector) · `REQUISITOS-NORMATIVOS.md` · `DATA-INVENTORY.md` · `DATA-RETENTION.md` · `PERMISSIONS-MATRIX.md` · `SECURITY-VERIFICATIONS.md`. **Cumplimiento declarado: ninguno** (ni GDPR, ni Play, ni MASVS); textos legales 0.1.0 sin revisión de abogado.

## Fase vigente
**P0-B: salto 54 construido, revisado y probado en teléfono (2026-12-08, según la usuaria); falta cerrar G5–G7.** Pendientes que no bloquean el código: V-B5 (push, falta `google-services.json`), V-B6 (certificado ajeno), V-B7 (fotos de 51), D-20 (fecha API 37 en Play Console). Reanimated 3.19.5 y FlashList 1.8.3 se mantienen hasta P0-D1 (Nueva Arq.); `expo-file-system/legacy` hasta el salto 55. Ramas locales apiladas `f16/p0b-sdk52 → sdk53 → sdk54` en `C:\kb-sdk`, sin push. P0-A cerrada 2026-12-03.

## Tareas de documentación
| ID | Tarea | Estado |
|---|---|---|
| T-DOC-1 | Corregir `apps/mobile/CLAUDE.md` y `CLAUDE.md` raíz (cola-primero → D+R; sin `expo-camera`/firma/SHA-256 en cliente/sync de 30 s/last-write-wins; hash autoritativo en servidor) | **Hecha 2026-11-18** (sin commitear) |
| T-DOC-2 | `F10/BUILD-PLAN §5` y `ui-screen-map §1` desactualizados | Pendiente (P11) |
| T-DOC-3 | Memoria `epic-f16-movil-al-dia` | Hecha |

## Decisiones
Lista viva: **`DECISIONES.md`**. Cerradas por tu mensaje del 2026-11-18: D-8 (concepto), D-11, D-12 (3 capas), D-16, P0-A primero, separación P0-A/B/C. Abiertas: **D-17, D-18** (P0-A) · **D-3** (P0-B) · D-1/2/4/5/6 (P0-C) · G2, R-4, D-21 (P2) · **D-19**, D-7, D-14, D-9, D-10 (P3) · D-13, D-12b (P4).

## Pendientes de verificación (D) que condicionan planes
| Tema | Fase que lo cierra |
|---|---|
| API de respaldo y `withExclusiveTransactionAsync` en `expo-sqlite ~14.0.6` | G1 de P0-A |
| **G1 de P0-A: HECHO y completado (2026-11-18)** — dependencias instaladas en un *sandbox* fuera del repo, manifiesto generado (`allowBackup="true"`: V), bases sintéticas v3 generadas, `node:sqlite` validado. Pendiente solo: tu base real (opcional: tamaño real en el teléfono) | G4 de P0-A |
| Compatibilidad de MapLibre 10.2.1 con RN 0.81 · target exacto de SDK 52/53 · fecha de Play para API 37 · si SDK 54 recibe parches | G1 de P0-B |
| Permisos heredados por plugins (X-3) · alineación 16 KB de `.so` de terceros | P0-B |
| Retención de `Idempotency-Key` en el servidor · qué ocurre con la cola tras `clearSession` por `AUTHZ_STALE` (H-8) | G1 de P2 |
| Cláusula offline de proveedores de mapas · tamaño de paquete por ciudad · límite de teselas · `pmtiles://` en MapLibre Native | prueba D-19 |
| `eventId` que devuelve el formulario de calendario en Android · política de Play sobre `READ_CALENDAR` | G1 de P4 |
| Si `/analytics/*` acota a «mis créditos» (W-3) | P9 |
| **Seguridad/privacidad:** manifiesto real y permisos añadidos por plugins (`RECORD_AUDIO`, almacenamiento) · valores de producción de `SCOPE_RLS_MODE`, `PII_MOBILE_MASK`, `AUTHZ_VERSION_CHECK` · cron/destino/cifrado de `db:backup` y cifrado de disco · texto exacto de los push y si el push usa Expo Push o FCM directo · si el pinning cubre descargas y mapas · si hay `last_error` con PII · Expo/EAS como subencargados | G1 de P0-A / P1-B / P1-D |
| **Normativa:** texto de GDPR Art. 9, 13–15, 25, 28(3), 32, 34, 35, 44–49 · políticas de Play (Financial Services, Location, Permissions, Notifications) y vigencia de Data safety · texto oficial de MASVS/MASTG · Constitución y Ley 164 · estado oficial del PL 538 · contratos y normas sectoriales de entidades financieras | P1-A (abogado) |
