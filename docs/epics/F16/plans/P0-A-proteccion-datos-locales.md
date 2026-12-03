> ESTADO: **VALIDADO (PASS 2026-11-19)** — ver `§16`. Autorizado por la usuaria el 2026-11-19: G3 confirmado, ajuste §4.9 aprobado, rama y ejecución.

# Plan P0-A · Protección de los datos locales (SQLite y archivos asociados)

Contexto: `DISCOVERY-G1.md` S-1…S-10 y §11 · `DISENO-DR.md §2, §3, §11` · `DATA-RETENTION.md §2` · `SECURITY-PRIVACY.md` · `REQUISITOS-NORMATIVOS.md §C` · `FICHAS-DE-FASE.md §P0-A`. **Independiente de Play (P0-C) y de SDK (P0-B)**: se ejecuta sobre SDK 51 tal como está y **precede a cualquier salto**.

## 1. Objetivo
Que **ningún dato operativo pendiente** (acciones en cola, fotos pendientes, mapas de ids locales→servidor, llave de cifrado, borradores de ruta) se pierda por actualizar la app, cambiar el esquema, interrumpir una migración o restaurar un respaldo del sistema; y que cambiar el esquema pase a ser una operación rutinaria, probada y reversible.

## 2. Rama
`f16/p0a-datos-locales`, desde `dev` (RULES F16-B). Commits atómicos (§12). Commits locales; push/PR solo si lo pides. **No se crea hasta G4 PASS y tu orden.**

## 3. Estado inicial con evidencia (releído 2026-11-18 contra el código)
| # | Hallazgo | Evidencia | Cert. |
|---|---|---|---|
| E1 | `ensureVersion`: si `meta.schema_version` ≠ `SCHEMA_VERSION` (=3, `db.ts:29`) ejecuta `DELETE FROM cache; DELETE FROM queue; DELETE FROM meta` y re-estampa. Sin transacción, sin respaldo. Comentario «dev-only» (`db.ts:192-197`). **Es el único camino de producción que borra la cola** | `db.ts:199-206` | V |
| E2 | `resetForTests` borra cache, queue y meta; **solo lo llaman tests** (`db.test.ts:48`, `db-sealed.test.ts:40`). El comentario «y el borrado de datos del dispositivo» es inexacto | `db.ts:495-499` | V |
| E3 | Una sola conexión (`openDatabaseAsync('kobrax.db')`, `db.ts:156`, única apertura en `src/`). Esquema creado con `CREATE TABLE IF NOT EXISTS`: `cache`, `queue` (id AUTOINCREMENT, user_id, kind, payload, idempotency_key, attempts, last_error, created_at), `meta` | `db.ts:159-182` | V |
| E4 | Las bases instaladas tienen `PRAGMA user_version = 0` (nunca se usó) y `meta.schema_version='3'` | grep de `user_version` = 0 resultados | V |
| E5 | «Rechazado» se representa con `attempts = REJECTED_ATTEMPTS (99)`; `markFailed` suma intentos; `dequeue` borra la fila (éxito) | `db.ts:472-493` | V |
| E6 | Payload sellado con `enc1:` (XChaCha20-Poly1305, llave `kobrax.db.key` en SecureStore). **Sin llave la cola se escribe en claro** y `upgradeToSealed` la sella después. `pending()` entrega ilegibles tal cual (nunca borra) | `db.ts:213-232, 414-443`; `at-rest.ts` | V |
| E7 | `meta` contiene `schema_version`, **`idmap:<localId>`** (operativo), índice de `image-cache` (descartable) y bandera de permisos pedidos (re-derivable) | `queue.ts:603`; `image-cache.ts` | V |
| E8 | Datos operativos **fuera de SQLite**: `queue-photos/` (`queue-photos.ts`), borradores de ruta en SecureStore (`route-draft.ts`), llave `kobrax.db.key` (`at-rest.ts`). La fila guarda la **ruta** de la foto, no los bytes | archivos citados | V |
| E9 | `putAll` **sin transacción a propósito** (deadlock real hidratación + pantallas) | `db.ts:276-283` | V |
| E10 | Manifiesto generado con `expo prebuild` (sandbox fuera del repo): **`allowBackup="true"`**, sin `dataExtractionRules` ni `fullBackupContent`. Trae además `RECORD_AUDIO`, `READ/WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` (sin uso; se bloquean en P0-B/P1-B, **no** aquí) | `HUB H16-036` | V (prebuild) / D (fusionado del AAB) |
| E11 | `expo-sqlite` **14.0.6**: sin `backupDatabaseAsync`; sí `withExclusiveTransactionAsync`, `serializeAsync`, `deserializeDatabaseAsync`, `deleteDatabaseAsync`; compila **SQLite 3.45.3** (`VACUUM INTO` disponible) | paquete instalado en el sandbox | V |
| E12 | Tests de la base: mock que captura SQL (`db.test.ts`, `jest.setup.js` mockea `expo-sqlite` global). **`node:sqlite` funciona dentro de `jest-expo`** (prueba corrida en el sandbox: abre base, escribe, lee `user_version`) | corrida 2026-11-18 | V |
| E13 | El script `test` del móvil es `jest` con `testMatch **/*.test.ts(x)`: **toda prueba nueva se descubre sola** (no hay lista manual como en la API; RULES B12 no aplica al móvil) | `package.json`, `jest.config.js` | V |
| E14 | Bases sintéticas v3 para pruebas (19 filas de cola de 17 tipos + `enc1:` + tipo desconocido + `idmap:*`): 0,66 MB y 52,6 MB (techo de caché). `VACUUM INTO` en escritorio: 13 ms / 629 ms | `scratchpad/make-fixture.js` (no está en el repo) | V (sintético) / D (tiempos en Android) |
| E15 | **Línea base 2026-11-19 (repo, antes de tocar nada):** `tsc --noEmit` sin errores; `jest` = **89 suites, 1053 pruebas, todas verdes**. Corrijo G1: las dependencias **sí están instaladas, hoisted en `node_modules` de la raíz** (`expo-sqlite` 14.0.6 allí); lo que faltaba era `apps/mobile/node_modules`. El sandbox siguió siendo útil (manifiesto sin tocar el repo) | corrida 2026-11-19 | V |
| E16 | **Cruce con la alineación móvil↔web en curso (RULES D1):** `F10/plans/alineacion-web/README.md` está «EN EJECUCIÓN — ronda 3 (2026-10-10)»; sus fases pendientes (0.2, 0.4, 0.5, 0.7, 0.8, 1–6) son de **pantallas y servicios**. P0-A no toca pantallas (salvo un aviso de modo seguro) ni servicios; toca `db.ts`, un módulo nuevo y un plugin. Sin colisión de archivos; la ronda 3 declara la cola idempotente con id del teléfono (P-1), que P0-A **preserva** | lectura 2026-11-19 | V |

## 4. Alcance / fuera de alcance
**Dentro**
1. **Framework de migraciones** con `PRAGMA user_version`, lista numerada, cada migración en **transacción exclusiva** (`withExclusiveTransactionAsync`), solo las pendientes y en orden.
2. **Arranque sobre bases ya instaladas:** `user_version=0` + `meta.schema_version='3'` ⇒ **línea base v3** (se estampa `user_version=3` sin tocar datos); `user_version=0` sin meta ⇒ instalación nueva.
3. **Separar lo descartable de lo operativo:** nueva `meta.cache_version`; si cambia, **solo** se vacía `cache` y `image-cache`. `queue` y `idmap:*` **nunca** se descartan por versión. Se **elimina** el `DELETE FROM queue`/`meta` de `ensureVersion`.
4. **Compatibilidad hacia atrás:** `meta.schema_version` se **mantiene en `'3'`** como marca heredada para que un APK anterior **no** borre la cola si se reinstala encima (V-A10).
5. **Respaldo previo a cada migración**, validado, en directorio privado de la app y **excluido** del respaldo del sistema. Método: `PRAGMA wal_checkpoint(TRUNCATE)` + `VACUUM INTO '<ruta>'`; plan B: checkpoint + copia del archivo. El respaldo se **valida** (abrirlo y contar filas de `queue` y `meta`) antes de migrar. Se comprueba espacio libre antes. Retención: el último bueno.
6. **Diario de migración** (`meta.migration_journal`: origen, destino, paso, marca de tiempo, intentos). Si la app muere a mitad, al abrir se reanuda o se restaura el respaldo. **Nunca** se borra la cola para «arreglar».
7. **Modo seguro:** si la migración falla dos veces, el respaldo no valida, falta espacio, o la base es de **versión futura**, la cola **no se abre en escritura**, se muestra el aviso «Hay trabajo pendiente que esta versión no puede abrir: actualiza la app» y se **conserva todo**.
8. **`payload_version` y migradores por `QueueKind`:** framework + registro vacío + test que exige un migrador si cambia la forma de una acción. Hoy ninguno cambia.
9. **Migración 4 aditiva (D-17 = SÍ):** columnas del outbox de `DISENO-DR §3` (nullable o con defecto): `op_id, state, entity_key, seq, depends_on, payload_version, sending_since, outcome_unknown, next_attempt_at, http_status, error_code, confirmed_at, receipt, app_version`, más índice **no único** sobre `op_id`. **Relleno:** `op_id = idempotency_key ?? UUID`, `seq = id`, `payload_version = 1`, `app_version`. **Sin cambio de comportamiento ni de UI** (nadie lee las columnas nuevas todavía). `enqueue()` pasa a escribir `op_id` y `payload_version` en filas nuevas.
   - **Ajuste (APROBADO por la usuaria el 2026-11-19):** `state` y `entity_key` **no** se rellenan en P0-A. Razones: `state` duplicaría la verdad de `attempts=99` (E5) y habría que mantener dos fuentes sincronizadas; `entity_key` exige **descifrar** cada payload (con llave ausente el relleno sería parcial y mezclaría dos caminos). Ambos los calcula **P2** (donde se usan) con su propia migración 5. La derivación por `kind` queda como insumo en `plans/…` de P2 (§6 fila 10 del plan v1).
10. **Verificación de lo que está fuera de la DB:** tras migrar, comprobar que cada ruta de foto referenciada por la cola existe, que la llave existe y que los borradores de ruta se leen; **solo se reporta** (contadores sin PII), **no se borra ni se mueve nada**.
11. **Protección del respaldo del sistema (D-18 = SÍ):** plugin de configuración de Expo en `apps/mobile/plugins/` que escribe `dataExtractionRules` (`cloud-backup` **y** `device-transfer`) y `fullBackupContent` excluyendo `kobrax.db`, `-wal`, `-shm`, `queue-photos/`, `image-cache/`, la carpeta del respaldo de migración y SharedPreferences/SecureStore. Verificación con `prebuild` en carpeta temporal. **No** se cambia `allowBackup` a `false` por sí solo (no basta para transferencia entre dispositivos: `REQUISITOS A-04`).
12. **Reglas de repo con test:** (a) cambiar `SCHEMA_VERSION` sin migración registrada rompe el CI; (b) ningún `DELETE FROM queue` ni `DELETE FROM meta` en `apps/mobile/src` salvo `dequeue` y el descarte explícito (búsqueda estática); (c) `resetForTests` pasa a un módulo/export claramente de pruebas y se corrige el comentario.
13. **Pruebas con SQLite real** (`node:sqlite` en jest; `sql.js` solo si falla) para V-A1…V-A12.
14. **Seguridad heredada:** sin PII en `last_error` (se revisa lo que escribe `markFailed`/`markRejected`); falla segura sin llave (no reescribir filas selladas, no sellar en claro lo que no se pueda leer).

**Fuera:** cualquier cambio de comportamiento de la cola, estados, `commit()`, `entity_key`/orden (P2); UI nueva salvo el aviso de modo seguro; bloqueo de permisos y `FLAG_SECURE` (P0-B/P1-B); cifrado de fotos pendientes (D-S4, P1-B); política de logout y TTL del caché (D-S2/D-S3, P1-B); `apps/api`, `apps/web`, `schema.prisma`, `packages/shared`; borrado automático de huérfanas; SDK/Play/build.

## 5. Dependencias
- **Decisiones aprobadas:** D-17 = SÍ, D-18 = SÍ, D-3 (orden: P0-A primero), separación P0-A/B/C. **Ajuste de §4.9** (`state`/`entity_key` a P2): **APROBADO 2026-11-19**. **G3 confirmado 2026-11-19.**
- **Gates:** G3 PASS (confirmado por la usuaria 2026-11-19), G4 PASS (§16). Nada de G2 más allá de lo ya aprobado en concepto (`DISENO-DR`).
- **No depende de:** D-1…D-6, D-7, D-S*, SDK.
- **Habilita:** P0-B (no se abre hasta que P0-A esté en G7) y P2 (migración 5).
- **Entorno:** Node 22.23 local (ya presente) para `node:sqlite` (emite un `ExperimentalWarning`; no afecta); devDependency posible `@types/node` ≥ 22 si `tsc` no conoce `node:sqlite` (**D**: se reporta, no requiere decisión).

## 6. Archivos afectados (IDs HUB consultados en `hub/HUB.md`; F16 no tiene `IMPACT-MAP` propio)
| Archivo | Cambio | HUB |
|---|---|---|
| `apps/mobile/src/db.ts` | quitar el borrado de `ensureVersion`; `cache_version`; integrar migrador y modo seguro; `enqueue` escribe `op_id`/`payload_version`; `resetForTests` movido/acotado | H16-006 |
| `apps/mobile/src/db-migrations.ts` (**nuevo**) | lista numerada, línea base, diario, respaldo/restauración, validación | H16-006, H16-026 |
| `apps/mobile/src/sync/queue.ts` | registro de migradores de payload (vacío) y tipo `payload_version`; **sin** cambiar envío | H16-006, H16-026 |
| `apps/mobile/src/at-rest.ts` | solo lectura/verificación de llave (sin cambios de cifrado) | H16-026 |
| `apps/mobile/src/queue-photos.ts`, `route-draft.ts` | solo lectura para el verificador (sin cambios) | H16-026 |
| `apps/mobile/plugins/with-backup-rules.js` (**nuevo**) + `app.json` | reglas de exclusión de respaldo | H16-025, H16-036 |
| `apps/mobile/app/_layout.tsx` o la pantalla raíz | aviso de modo seguro (única UI) | — |
| Tests nuevos `*.test.ts` junto a cada módulo | V-A1…V-A12 | — |
**No se tocan:** `apps/api`, `apps/web`, `packages/*`.

## 7. Invariantes que aplican
RULES F16-B (datos locales: ninguna migración sin prueba; prohibido subir `SCHEMA_VERSION` esperando descartar la cola; afirmaciones con V/I/D; los números de propuesta se calibran) · F16-C (**ninguna limpieza/actualización elimina T2**; todo código que borre datos locales se prueba con T2 presente; sin PII en logs/`last_error`) · `PRINCIPIOS §6` (el teléfono no es repositorio permanente) · `DISENO-DR` invariantes I-1…I-8 (en especial I-1 «nada pendiente se pierde» e I-5 «`op_id` estable») · D1/D2 heredadas de F13 (leer la alineación móvil↔web en curso antes de planear móvil; no arrastrar cambios ajenos: hoy el árbol tiene `CLAUDE.md`, `apps/mobile/CLAUDE.md`, `docs/epics/README.md` y `docs/epics/F16/` sin commitear — la rama se crea desde `dev` **limpio** y esos archivos no entran).

## 8. Perfiles de tenant y protección del gratuito individual
P0-A es **local al teléfono**: no toca API, RLS, planes ni permisos, y no depende de `account_id`. Aplica igual a todos los perfiles. **Regresión del gratuito individual:** la suite completa del móvil (`jest`) y V-A1/V-A4 se ejecutan con una cola de un usuario individual (`user_id` único, sin oficina) y con una cola multiusuario en el mismo teléfono (`user_id` distintos): `pending(userId)` devuelve exactamente lo suyo antes y después; ninguna fila de otro usuario se pierde ni se mezcla.

## 9. Ficha de privacidad y seguridad (RULES F16-C)
| Pregunta | Respuesta |
|---|---|
| Qué datos | Cola operativa (cobros, visitas, agenda, notas: puede contener nombres, montos, GPS), mapas de ids, rutas de fotos, llave de cifrado |
| Por qué | Que el trabajo del cobrador no se pierda (T2) |
| Quién accede | Solo la app (sandbox de Android); payload sellado con llave del Keystore |
| Dónde | `kobrax.db` + `queue-photos/` + SecureStore; **el respaldo de migración es nuevo**: misma carpeta privada, contiene la misma información que la base (filas selladas siguen selladas; las filas escritas sin llave van en claro, como hoy) |
| Cuánto | Un solo respaldo (el último bueno); se borra al validar la migración siguiente, al cerrar sesión **solo si no hay T2** y al eliminar la cuenta (P1) |
| A quién se envía | A nadie; **se excluye** de Auto Backup y transferencia entre dispositivos (D-18) |
| Cuándo se elimina | Política completa en `DATA-RETENTION.md`; P0-A **no** añade eliminaciones nuevas, solo **quita** la que borraba la cola |
| Riesgo nuevo | El respaldo duplica datos locales → mitigado por exclusión de respaldos y carpeta privada; ver §10 |

## 10. Riesgos
| Riesgo | Mitigación |
|---|---|
| Copiar la base con WAL en uso la corrompe | `wal_checkpoint(TRUNCATE)` + `VACUUM INTO`; validar abriendo y contando filas antes de migrar (V-A2/V-A3) |
| `VACUUM INTO` con ruta `file://` o permisos distintos en Android | Se prueba en teléfono (V-A7); plan B: checkpoint + copia con `expo-file-system`. **D** hasta V-A7 |
| Poco espacio libre | Comprobar antes (tamaño de la base × 2); si no alcanza → no migrar, modo seguro con aviso |
| La app muere a mitad de la migración | Diario + migraciones pequeñas + restauración al abrir (V-A2, V-A8) |
| Deadlock por transacciones (E9) | Migrar **antes** de que arranque la hidratación (el migrador corre dentro de `open()` y nada más usa la conexión hasta que termina); prueba V-A9 con hidratación simultánea |
| `node:sqlite` ≠ SQLite 3.45.3 de Android | Las pruebas validan **lógica**, no el binario; lo que depende del binario/archivo (ruta, espacio, tiempos) se prueba en teléfono (V-A7/V-A8) |
| `@types/node` no conoce `node:sqlite` en `tsc` | devDependency o `// @ts-expect-error` acotado en el adaptador de prueba; se reporta (**D**) |
| Un APK anterior sobre base nueva borra la cola | `meta.schema_version` se mantiene en `'3'`; V-A10 lo prueba con el código actual real |
| Cerrar el esquema antes de diseñar P2 | Solo columnas aditivas nullable; P2 añade migración 5 |
| El respaldo contiene datos sensibles | §9; excluido de respaldos; carpeta privada; se borra según §9 |
| Reglas de exclusión mal escritas (Android las ignora en silencio) | Verificar con `prebuild` temporal que el XML existe y está referenciado (V-A12) y, en teléfono, con `adb shell bmgr`/`dumpsys backup` si hace falta (**D**, lo hace la usuaria) |

## 11. Pruebas
**Existentes** (deben seguir verdes): toda la suite `jest` del móvil, en especial `db.test.ts`, `db-sealed.test.ts`, `queue.test.ts`, `rejection.test.ts`, `hydrate.test.ts`; `tsc --noEmit` del móvil (y de la web, por la regla de `packages/shared`, aunque no se toca). **Nuevas** (se descubren solas por `testMatch`; no hay lista manual en el móvil):
| Id | Prueba | Quién |
|---|---|---|
| V-A1 | Migrar fixture v3 (una fila de **cada** `QueueKind` + `enc1:` + desconocido + `idmap:*`) con SQLite real: 100 % de filas, mismos `id`, `idempotency_key`, `payload` | agente |
| V-A2 | Inyección de fallo/«muerte» tras **cada paso** de la migración (respaldo, diario, transacción, estampado) → al abrir: reanuda o restaura; **cero** filas perdidas | agente |
| V-A3 | Migración que lanza error → restaura respaldo; modo seguro; la app abre | agente |
| V-A4 | `op_id` = `idempotency_key` cuando existía; idénticos antes/después; reenviar no duplica (contra la API de pruebas) | agente + usuaria |
| V-A5 | Fotos en `queue-photos/` y borradores de ruta siguen presentes y referenciados; huérfanas/faltantes se **reportan** sin borrar | agente |
| V-A6 | Base sellada y llave **ausente** → no se reescribe, no se borra, aviso | agente |
| V-A7 | **Actualización real** en teléfono: APK actual con cola pendiente → instalar el nuevo → abre y **sube todo una sola vez**; medir tiempo de migración y de respaldo | **usuaria** |
| V-A8 | Dos actualizaciones seguidas, una **con la app cerrada a la fuerza durante el primer arranque** | **usuaria** |
| V-A9 | Hidratación + escritura de cola durante respaldo/migración, sin deadlock | agente |
| V-A10 | Bajada de versión: APK viejo (código actual) sobre base nueva **no borra**; APK nuevo sobre versión futura → modo seguro | agente + usuaria |
| V-A11 | Reglas de repo: subir `SCHEMA_VERSION` sin migración falla; búsqueda estática de `DELETE FROM queue/meta` fuera de lo permitido; `cache_version` distinto vacía **solo** `cache` con T2 presente | agente |
| V-A12 | `prebuild` en carpeta temporal: `dataExtractionRules` y `fullBackupContent` presentes, referenciados y con las exclusiones (cloud y device-transfer); manifiesto sin otros cambios | agente |
Se registran con salida pegada en `execution/VERIFICATIONS.md` (se crea al abrir la fase). **Ninguna se ejecutó todavía.**

## 12. Rollback
- **Código:** revertir la rama; no hay otras fases apiladas.
- **Datos:** la migración 4 es **aditiva e irreversible a nivel de columnas** (SQLite no quita columnas con seguridad), pero **inofensiva**: un APK anterior las ignora (sus `INSERT` nombran columnas) y no borra la cola porque `meta.schema_version` sigue en `'3'` (V-A10). El respaldo previo permite volver al estado exacto anterior a la migración (se conserva hasta validar la siguiente).
- **Reglas de respaldo:** reversibles quitando el plugin; el efecto en teléfonos ya instalados es solo que vuelve el comportamiento previo.
- **Si V-A7/V-A8 fallan:** no se publica; se corrige en la rama. Ningún APK de P0-A llega a usuarios finales antes de pasar ambas.

## 13. Tareas ordenadas (datos → API → web → móvil; aquí solo móvil)
Todo en `f16/p0a-datos-locales`, commits atómicos, cada uno con su prueba verde:
1. **Adaptador de prueba** con `node:sqlite` + fixtures sintéticas (generador en `apps/mobile/src/__fixtures__`, sin datos reales) + prueba de humo.
2. **Framework de migraciones** + línea base v3 + `cache_version` + quitar el borrado de `ensureVersion` (V-A1, V-A11).
3. **Respaldo, validación, diario, restauración** (V-A2, V-A3, V-A9).
4. **Modo seguro** y su aviso (V-A3, V-A6, V-A10).
5. **Migración 4** (D-17) y `enqueue` con `op_id`/`payload_version` (V-A1, V-A4); registro de migradores de payload.
6. **Verificador de lo externo** (fotos/llave/borradores; solo reporta) (V-A5).
7. **Plugin de reglas de respaldo** (D-18) (V-A12).
8. **Reglas de repo** y acotar `resetForTests` (V-A11).
9. Suite completa + `tsc` móvil y web; APK de desarrollo para la usuaria (V-A7/V-A8/V-A10 real).

## 14. Criterios de cierre (G5–G7)
- **G5:** V-A1…V-A12 con salida pegada en `execution/VERIFICATIONS.md`; V-A7, V-A8 y la parte real de V-A10 las ejecuta **la usuaria** y quedan «no verificado» hasta entonces; `jest` y `tsc` (móvil y web) verdes; regresión del gratuito individual (§8).
- **G6:** `/code-review` sin hallazgos abiertos; recorrido de HUB H16-006/025/026/036.
- **G7:** actualizar `HUB`, `STATUS`, `HANDOFF`, `SECURITY-VERIFICATIONS` (solo las pruebas realmente ejecutadas) y `DATA-RETENTION §2`; **no** abrir P0-B. Cada gate lo abre la usuaria.
- **Criterio de aceptación:** una base v3 con cola real se abre en la versión nueva y conserva el 100 % de filas, ids, fotos y borradores, y sube una sola vez; una migración interrumpida o fallida restaura y no pierde nada; ningún camino de código borra `queue` salvo `dequeue`/descarte explícito (test); subir una versión de esquema sin migración rompe el CI; el manifiesto generado excluye los datos locales de ambos respaldos.

## 15. Preguntas abiertas para ti (antes de `validar`)
1. **Confirmar G3** (orden y D-3 ya aprobados): ¿lo marco PASS?
2. **Ajuste §4.9:** `state` y `entity_key` se rellenan en P2, no en P0-A. ¿De acuerdo?
3. **Tu base real** (opcional): solo sirve para medir tamaño real; el plan no depende de ella.

## 16. VALIDACIÓN PLAN P0-A — **PASS** (2026-11-19)
| # | Ítem del gate G4 | Resultado | Evidencia |
|---|---|---|---|
| 1 | Secciones de T4 existen y llenas, sin «TBD» | PASS | §1–§14 (+§15 y §16); búsqueda de «TBD»: 0 |
| 2 | Estado inicial con `archivo:línea`, releído hoy | PASS | §3 E1–E16; líneas exactas verificadas con grep el 2026-11-19 |
| 3 | Archivos afectados con HUB consultado; transversal en IMPACT-MAP | PASS (con nota) | §6; H16-006/025/026/036. **F16 no tiene `IMPACT-MAP` propio**: el cambio es local al móvil, no transversal |
| 4 | Decisiones sustentadas APROBADAS | PASS | D-17 = SÍ, D-18 = SÍ, D-3, ajuste §4.9 (todas por la usuaria; el ajuste y G3 el 2026-11-19) |
| 5 | Respeta RULES | PASS | §7 (F16-B, F16-C, D1/D2) |
| 6 | §8 perfiles y regresión del gratuito individual | PASS | §8 (cola de un usuario y multiusuario) |
| 7 | Pruebas existentes y nuevas; registro | PASS | §11 (descubrimiento por `testMatch`; línea base 89/1053 en E15) |
| 8 | Rollback; migraciones solo aditivas | PASS | §12 (migración 4 aditiva) |
| 9 | Orden datos → API → web → móvil | PASS (N/A API y web) | §13 solo móvil |
| 10 | Cruce con alineación móvil en curso (D1) | PASS | E16 |
| 11 | Sin código ni capturas en el plan | PASS | revisado |
**Advertencias (no bloquean):** (a) V-A7/V-A8/V-A10 reales dependen de tu teléfono; (b) `VACUUM INTO` en Android es **D** hasta V-A7; (c) el manifiesto fusionado del AAB sigue **D**; (d) árbol con cambios documentales ajenos a la rama: no se incluyen en commits (rutas explícitas).

## 17. EJECUCIÓN (2026-11-19) — estado y desviaciones registradas
**Rama:** `f16/p0a-datos-locales` (desde `dev`, 4 commits locales: `155e332`, `b739433`, `9042719`, `9bd0ebb`; sin push). **Estado: implementado y verificado por el agente; faltan las pruebas en teléfono (V-A7, V-A8, V-A10 real) y el code review.** Evidencia pegada en `execution/VERIFICATIONS.md`.

| Tarea de §13 | Estado |
|---|---|
| 1 Adaptador `node:sqlite` + fixture sintético (28 `QueueKind`) | HECHA (`src/__testing__/`) |
| 2 Framework + línea base + `cache_version` + sin borrado | HECHA (`db-migrations.ts`, `db.ts`) |
| 3 Respaldo, validación, diario | HECHA en código; **`db-backup.ts` sin probar en teléfono (D)** |
| 4 Modo seguro y aviso | HECHA (`safe-mode.ts`, `safe-mode-banner.tsx`, `app/_layout.tsx`) |
| 5 Migración 4 + `enqueue` con `op_id`/`payload_version`/`app_version` | HECHA |
| 6 Verificador de lo externo | HECHA (`db-verify.ts`; solo contadores) |
| 7 Plugin de reglas de respaldo | HECHA (`plugins/with-backup-rules.js`; `prebuild` verificado) |
| 8 Reglas de repo y `resetForTests` acotado | HECHA (`db-rules.test.ts`) |
| 9 Suite + `tsc` + APK de desarrollo | Suite y `tsc` PASS; **APK para la usuaria: pendiente** |

**Desviaciones respecto al plan validado (todas hacia más seguridad o por una limitación comprobada):**
1. **Son 28 tipos de acción, no 25** (conteo del código releído; el fixture exige coincidencia con `QueueKind`).
2. **Ubicación del respaldo:** `expo-sqlite` 14.0.6 **no** acepta directorio en `openDatabaseAsync` (solo `databaseName`), así que para poder **validar** el respaldo (abrirlo y contar) se guarda como `documentDirectory/SQLite/kobrax-premigration.db`. Queda excluido del respaldo del sistema porque el plugin excluye todo el dominio `file`.
3. **Respaldo solo si hay algo que proteger** (cola o mapas de ids con filas): una instalación nueva o una base solo con caché no se respalda. Resultado de V-A1: `backedUp:false` en instalación nueva.
4. **Sin restauración «por reemplazo de archivo».** La migración es una transacción exclusiva **atómica** y, dentro de ella, se verifica que el conteo de cola y de `idmap` no cambió (si cambia, se revierte). Por eso nunca hay una base a medio migrar que restaurar; el respaldo se conserva para recuperación asistida. V-A2 inyecta la muerte en **cada** sentencia y comprueba que la base queda como estaba. Si más adelante se quiere restauración automática (p. ej. ante corrupción del archivo), es una mejora aparte.
5. **`SCHEMA_VERSION` ahora se deriva** de la última migración (`LATEST_VERSION`), en vez de una constante: es lo que hace imposible subirla sin migración.
6. **`meta.schema_version` se queda en `'3'` para siempre** (marca heredada) para que un APK anterior no tome la base por «vieja» y la borre. Un esquema de desarrollo **anterior a 3** (marca `<3`) vacía solo el caché y conserva la cola (antes la borraba).
7. **Modo seguro, revisado tras el code review (corrige §4.7 del plan):** la cola **solo se bloquea** cuando la app **no entiende** el esquema (versión futura o marca ilegible): `pending()` devuelve `[]` y toda escritura lanza `SafeModeError` (`queue.enqueue` devuelve `false`). Si la migración solo **falló** (sin espacio, respaldo inválido, error) y la base sigue intacta en v3, la cola **sigue funcionando como antes** (se guarda con las columnas de siempre): bloquearla habría impedido al cobrador guardar un cobro, contra el principio «no se pierde nada / no se bloquea al cobrador». En ambos casos se muestra el aviso.
8. **`jest.setup.js` y dos suites existentes** (`db.test.ts`, `db-sealed.test.ts`) se actualizaron: sus mocks ganaron `withExclusiveTransactionAsync`/`closeAsync`, y los casos que afirmaban «cambiar la versión borra la cola» ahora afirman lo contrario (la cola y los mapas se conservan). Es el cambio de comportamiento pedido por el plan.

**Pendiente para G5 completo (tú):** instalar el APK de desarrollo de esta rama sobre uno con cola real y ejecutar V-A7, V-A8, V-A10.

### 17.1 Code review (G6, nivel medio) — 10 hallazgos y su resolución
| # | Hallazgo | Resolución |
|---|---|---|
| 1 | En modo seguro `enqueue` descartaba el cobro | **Corregido** (desviación 7 revisada): la cola solo se bloquea si la app no entiende el esquema; `db-safe-mode.test.ts` |
| 2 | Los intentos se gastaban con fallos transitorios (sin espacio, respaldo) | **Corregido**: el intento cuenta solo cuando la migración empieza de verdad (tras respaldo válido); prueba «revisión de código» |
| 3 | `createBackup` borraba el respaldo anterior antes de crear el nuevo | **Corregido**: se escribe y valida con nombre temporal y recién entonces reemplaza al anterior |
| 4 | `open()` cacheaba una promesa rechazada | **Corregido**: se limpia `dbPromise` si la apertura falla; marcar `cache_version` ya no puede tumbar la apertura |
| 5 | `persistPhoto` antes de saber si la base abrió en modo bloqueado | **Aceptado, riesgo mínimo**: `getUserId()` ya abre la base (la sesión vive en ella) y el layout la abre al arrancar; en el caso bloqueante la foto queda como huérfana y se **reporta**, no se pierde evidencia |
| 6 | Conteos tomados fuera de la transacción | **Corregido**: el conteo «antes» de la integridad se toma dentro de la transacción |
| 7 | El respaldo (copia de la cola) se conservaba de por vida | **Corregido**: se borra en el primer arranque sano posterior a migrar (`deleteBackup`); prueba incluida. *(Corrige §9 de este plan: «se borra al validar la migración siguiente».)* |
| 8 | `hasFreeSpace` ignoraba el `-wal` | **Corregido**: suma `kobrax.db` + `kobrax.db-wal` |
| 9 | Reglas de respaldo: iOS y dominios `device_*` | `device_*` **añadidos** a `data_extraction_rules` (formato antiguo no los define; **D**: se confirma al compilar el AAB en P0-C). **iOS no está en alcance**: Kobrax Mobile se publica solo en Android; si algún día se publica en iOS, el respaldo de iCloud necesita su propio control (registrado como riesgo) |
| 10 | Huérfanas calculadas con filas ilegibles | **Corregido**: con filas ilegibles `orphans = null` («no se puede saber»), para que ninguna limpieza futura borre evidencia pendiente |

## 18. Desviación 2026-12-02: corrección de un fallo previo hallado al probar en teléfono
**Autorizada por la usuaria el 2026-12-02** («arreglaolo», «hazlo»). No estaba en el alcance del plan; se hace en esta rama porque sin ella V-A7 no se podía ejecutar.

- **Fallo (previo a P0-A, desde `8864766`):** `at-rest.ts` descifraba con `TextDecoder`, que Hermes no trae. Lo guardado sin conexión no se podía leer ni enviar.
- **Corrección 1:** decodificación UTF-8 propia (`at-rest.ts`), con prueba que quita `TextDecoder`.
- **Corrección 2:** `drain` envía solo lo que quedó «Rechazado» por ilegible cuando ya se lee (`sync.service.ts`, `rejection.ts`).
- **Evidencia:** `execution/VERIFICATIONS.md` (95 suites / 1102 pruebas, `tsc` móvil; pruebas en teléfono del 2026-12-02).
- **Pendiente:** V-A8; llevar la corrección a `dev` y producción (rama de hotfix aparte); code review de este cambio.

## 19. CIERRE (2026-12-03) — G5, G6, G7
Orden de la usuaria: «cierra P0-A», con los límites de abajo a la vista. Sustituye lo «pendiente» de §17 y §18.

| Gate | Estado | Evidencia |
|---|---|---|
| G5 | **PASS con límites** | Sobre `f5ef47d`: `jest` móvil 95 suites / 1104; suites de V-A 8 / 75; `tsc` móvil y web sin errores. V-A7 y V-A8 en teléfono. Regresión del gratuito individual: `db-migrations.test.ts` «un mismo usuario y varios usuarios» |
| G6 | **PASS con límite** | Revisión de P0-A (§17.1) y de las correcciones del 2026-12-02: 2 fallos corregidos en `f5ef47d`; el riesgo de duplicar un pago recargado a mano queda **aceptado** (solo había datos de prueba). `f5ef47d` no se re-revisó. HUB H16-006/025/026/036 actualizado |
| G7 | **PASS** | `STATUS`, `HANDOFF`, `HUB`, `SECURITY-VERIFICATIONS`, este plan. `DATA-RETENTION §2` sin cambios: P0-A no altera qué se conserva. P0-B **no** se abre |

**Límites aceptados:** modo seguro ante versión futura solo en pruebas automáticas · tiempos de migración y respaldo sin medir · reglas de respaldo sin probar con un respaldo real · la corrección posterior a la revisión (`f5ef47d`) sin repetir en teléfono ni re-revisar · V-A10 real solo la primera mitad (APK anterior sobre base nueva). `db-backup.ts` no se observó directamente en el teléfono.
**Antes de publicar a usuarios finales** siguen sin verificar el manifiesto fusionado del AAB y el respaldo real (P0-C).
