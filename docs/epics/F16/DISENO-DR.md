# F16 · DISEÑO TÉCNICO D+R — diario local y outbox transaccional

> **Propuesta v1 · 2026-11-18 · G2 NO autorizado.** La usuaria aprobó el modelo **conceptual** (diario previo → envío directo → cola de respaldo). Este documento es el diseño para validarlo en G2/G4; **no se implementa nada** hasta G4 de P2 (y G4 de P0-A para lo que toca persistencia). Evidencia: `DISCOVERY-G1.md` (Q-*, S-*, H-*), `PRINCIPIOS.md §1`. Certeza: **V** verificada · **I** inferida · **D** desconocida.

## 1. Invariantes (lo que el diseño debe garantizar siempre)
| # | Invariante | Cómo se cumple |
|---|---|---|
| I-1 | **Nada que el cobrador confirmó en pantalla se pierde** (cierre forzado, batería, actualización, corte, sesión vencida) | La intención se escribe en disco **antes** de cualquier red (diario previo) |
| I-2 | **Nada se ejecuta dos veces** aunque se reenvíe | `op_id` generado en el cliente = clave de idempotencia; el servidor devuelve lo ya guardado |
| I-3 | **No se espera al drenaje** para operar online | Si la API responde, se envía en el acto; la cola solo respalda |
| I-4 | **El cobrador siempre sabe en qué estado está cada acción** | 6 estados visibles, un solo vocabulario |
| I-5 | **Orden respetado por entidad** (no cerrar una ruta antes de subir sus visitas) | `entity_key` + `seq`; el envío directo no se adelanta |
| I-6 | **Resultado desconocido ≠ fallo** | Si no hay respuesta, se conserva y se reenvía con la misma clave (o se reconcilia) |
| I-7 | **Sesión vencida no destruye trabajo** | `NEEDS_AUTH`: se conserva y reanuda tras entrar |
| I-8 | **Ningún camino de código borra una acción pendiente** salvo descarte explícito del usuario | Test de repo (ver P0-A) |

## 2. Inventario de datos operativos locales (qué hay que proteger)
| Dato | Dónde vive hoy | ¿Operativo (irrecuperable)? | Riesgo hoy | Cert. |
|---|---|---|---|---|
| Acciones pendientes (`queue`: payload sellado, `idempotency_key`, intentos) | SQLite `kobrax.db` | **Sí** | `ensureVersion` lo borra al cambiar `SCHEMA_VERSION` (`db.ts:199-206`) | V |
| Fotos de evidencia encoladas | `documentDirectory/queue-photos/` (`queue-photos.ts`) | **Sí** | fuera de la DB: ninguna migración las ve; se borran al subir o descartar | V |
| Mapas de ids locales (`meta`) | SQLite `meta` | **Sí** (sin ellos las acciones encoladas apuntan a ids que ya no resuelven) | se borran junto con la cola (`db.ts:497`, `ensureVersion`) | V |
| Llave de cifrado en reposo `kobrax.db.key` | SecureStore (`at-rest.ts:22-37`) | **Sí** (sin ella los payloads sellados son ilegibles) | si el respaldo de Android restaura la DB sin la llave (`allowBackup`, S-8) | V / I |
| Borradores de ruta (paradas elegidas) | SecureStore (`route-draft.ts`) | **Sí** (trabajo del cobrador, pequeño) | fuera de SQLite; no entran en ningún respaldo ni migración | V |
| Banderas (`ASKED_KEY` de permisos, etc.) | `meta` | No (re-derivables) | — | V |
| Caché (`cache`) | SQLite | **No** (descartable) | — | V |
| Recordatorios programados | SO + derivables de la agenda | No (se reprograman) | — | V |
| Sesión/tokens | SecureStore | Continuidad, no dato | — | V |

**Consecuencia:** «proteger la cola» no basta. P0-A protege **todo lo marcado «Sí»**, y el diario D+R **es** la cola (misma tabla, ver §11), de modo que no hay un segundo almacén que proteger.

## 3. Esquema del diario/outbox
**Decisión de diseño: evolucionar la tabla `queue` (aditivo), no crear otra.** Así se conservan `id`, `idempotency_key`, orden y todo lo ya encolado, y la migración es la oportunidad de probar el framework de P0-A con datos reales.

| Columna | Tipo | Uso |
|---|---|---|
| `id` (existe) | INTEGER PK | orden local de llegada |
| `user_id` (existe) | TEXT | dueño; una acción nunca se envía con otra sesión |
| `kind` (existe) | TEXT | tipo (`QueueKind`, ~28) |
| `payload` (existe) | TEXT sellado | datos de la acción |
| `idempotency_key` (existe) | TEXT | clave enviada al servidor |
| `attempts`, `last_error`, `created_at` (existen) | | `REJECTED_ATTEMPTS=99` hoy codifica «rechazado» (`db.ts:488`) |
| **`op_id`** | TEXT UNIQUE | UUID del cliente, generado **antes** del diario; = `idempotency_key` cuando el endpoint la usa |
| **`state`** | TEXT | ver §4. Reemplaza la codificación por `attempts=99` |
| **`entity_key`** | TEXT | p. ej. `route:<id>`, `credit:<id>`, `client:<id>`; define el orden |
| **`seq`** | INTEGER | posición dentro de `entity_key` |
| **`depends_on`** | TEXT NULL | `op_id` que debe estar `CONFIRMED` antes (p. ej. cobro → visita) |
| **`payload_version`** | INTEGER | para los migradores de payload por `kind` |
| **`sending_since`** | INTEGER NULL | marca de inicio del envío (arrendamiento, §5.3) |
| **`outcome_unknown`** | INTEGER 0/1 | se envió y no hay respuesta |
| **`next_attempt_at`** | INTEGER NULL | backoff |
| **`http_status`**, **`error_code`** | | último resultado, para mensajes |
| **`confirmed_at`**, **`receipt`** | | recibo breve (id del servidor) |
| **`app_version`** | TEXT | versión que lo escribió (diagnóstico de migraciones) |

Fotos: siguen en `queue-photos/`; la fila guarda la ruta. Una fila `CONFIRMED` se conserva como **recibo** unos días (para «Confirmado» visible y para reconciliar), luego se purga (limpieza explícita, nunca la del migrador).

## 4. Estados
| Estado interno | Lo que ve el cobrador | Significa | Siguiente |
|---|---|---|---|
| `PENDING` | «Guardado en el teléfono» / «Pendiente de enviar» | escrito en disco, aún no enviado (sin red, API caída, o detrás de otra acción de la entidad) | `SENDING` |
| `SENDING` | «Enviando…» | hay una petición en vuelo (con arrendamiento) | `CONFIRMED` · `REJECTED` · `NEEDS_AUTH` · `NEEDS_UPDATE` · `PENDING` (+`outcome_unknown`) |
| `CONFIRMED` | «Confirmado» | el servidor respondió 2xx (o «ya existía» por idempotencia) | purga posterior |
| `REJECTED` | «Rechazado» + qué hacer | 4xx de negocio (409/422/404/403) que no se arregla reintentando | descarte, corregir y reenviar |
| `NEEDS_AUTH` | «Requiere tu atención: entra de nuevo» | 401 que persiste tras refrescar; se conserva | `PENDING` al iniciar sesión **del mismo usuario** |
| `NEEDS_UPDATE` | «Actualiza la app» | 426 | `PENDING` tras actualizar |
| `NEEDS_ATTENTION` | «Requiere tu atención: verifica antes de repetir» | resultado desconocido en una acción **sin idempotencia** (§6); no se reenvía a ciegas | el usuario confirma o descarta |
| `BLOCKED` | «Esperando otra acción» | su `depends_on` está `REJECTED`/`NEEDS_*` | se resuelve con la dependencia |

Transiciones prohibidas (se verifican en test): `CONFIRMED → *`; `REJECTED → SENDING` sin acción explícita del usuario; cualquier estado → borrado sin descarte explícito.

## 5. Algoritmos
### 5.1 `commit(accion)`
```
1. op_id = uuid(); entity_key, seq = siguiente de la entidad          (ms, local)
2. TRANSACCIÓN única: INSERT fila state=PENDING (payload sellado, foto ya copiada a queue-photos)   ← diario previo
3. UI optimista: pinta la acción como «Guardado en el teléfono»
4. si hay filas no terminales previas en entity_key  → fin (el drenaje la enviará en orden)
5. si alcanzable(API) y sesión válida:
      claim: UPDATE state=SENDING, sending_since=now  WHERE state=PENDING   (atómico; un solo ganador)
      enviar con op_id como Idempotency-Key / id de cliente, presupuesto 6–8 s (propuesta; calibrar)
      2xx → CONFIRMED · 4xx negocio → REJECTED · 401 → refresco único → NEEDS_AUTH · 426 → NEEDS_UPDATE
      timeout / red cortada / 5xx → PENDING + outcome_unknown=1 + backoff
6. si no alcanzable → queda PENDING; el drenaje la entrega al recuperar la API
```
`durability: 'none'` solo para acciones triviales e idempotentes por naturaleza (p. ej. `notification.read`); es propiedad del tipo, no de la pantalla.

### 5.2 Recuperación al arrancar (cierre forzado)
Al abrir la app, antes de pintar: toda fila `SENDING` con `sending_since` anterior al arranque pasa a `PENDING` con `outcome_unknown=1`. Se reenvía con la **misma** `op_id`. Si el servidor ya la había procesado, devuelve lo guardado (idempotencia) → `CONFIRMED`. **Esto cierra H-1** (app muerta entre envío y respuesta).

### 5.3 Arrendamiento y envío único
Un solo «envío en vuelo» por `op_id` (mutex + `UPDATE … WHERE state='PENDING'`): la ruta directa y el drenaje comparten el mismo reclamo, así que no hay carrera ni doble envío (riesgo de P2). Arrendamiento caducado (p. ej. > 2 min sin respuesta) → vuelve a `PENDING`.

### 5.4 Drenaje
Disparadores: app a primer plano · NetInfo cambia · la sonda de API pasa de «no alcanzable» a «ok» · tras iniciar sesión · acción manual «Reintentar ahora» · temporizador con backoff exponencial + jitter y tope (propuesta: 5 s → 5 min; **calibrar**). **No hay tarea en segundo plano** hoy (el «cada 30 s» de `apps/mobile/CLAUDE.md` era falso, V): la entrega ocurre con la app abierta; lo que se pierda de vista entre aperturas **sigue en disco**. Evaluar `expo-background-task` es una decisión aparte (no se asume).

### 5.5 Orden y dependencias
Por `entity_key` estricto (FIFO por `seq`); entre entidades, libre. `depends_on` para pares conocidos (cobro depende de la visita: hoy ya viaja en una sola acción, `queue.ts:99`). Si una acción queda `REJECTED`, las que dependen pasan a `BLOCKED` y se explican; no se descartan solas.

## 6. Resultado desconocido e idempotencia (API y móvil)
| Endpoint / acción | Idempotencia hoy | Si no hay respuesta | Trabajo de API |
|---|---|---|---|
| Visita, cliente, crédito, agenda, gestión de mora, nota, pedidos de cambio | `id` de cliente (devuelve la fila guardada) — V | reenviar misma `op_id` | ninguno |
| Pago | `Idempotency-Key` — V | reenviar | ninguno |
| `POST /payment-requests` | **ninguna** (V) | **no se reenvía a ciegas**: `NEEDS_ATTENTION` con «verifica antes de repetir» o búsqueda previa | aditivo: `id` de cliente (R-4) |
| `postpone` relativo | **ninguna** | idem; preferir posponer a una **hora absoluta** | opcional |
| `POST /routes/:id/stops` | 422 `ROUTE_STOP_DUPLICATE` (V) | el 422 en reintento = «ya estaba» → tratar como éxito | ninguno (mapear el código) |
| Altas de teléfono/dirección | búsqueda previa (`queue.ts:636-679`, V) | reenviar tras búsqueda | ninguno |
| Cambios de estado de ruta | compare-and-swap por estado (409 `ROUTE_STATE_CHANGED`, V) | 409 en reintento = **reconciliar** (leer la ruta y comparar) | `rev` (D-14) |
- **D:** durante cuánto tiempo el servidor recuerda una `Idempotency-Key` (no verificado). Debe poder cubrir días de offline; si es menor, un reenvío tardío podría duplicar. Se verifica en el G1 de P2 y, si hace falta, se pide ampliar.
- **Regla móvil:** `op_id` se genera **una vez**, antes del diario, y **nunca** se regenera en un reintento ni al migrar.
- **Regla servidor:** una clave repetida con **distinto cuerpo** = error explícito, no sobrescritura (a verificar, **D**).

## 7. Sesión y conectividad
| Evento | Comportamiento |
|---|---|
| 401 | refresco **único** (single-flight, varias acciones comparten una sola renovación); si falla → `NEEDS_AUTH`, **sin** `clearSession` que destruya la cola |
| `AUTHZ_STALE` persistente | hoy limpia la sesión (`api-client.ts:77`, V); la cola es por `user_id` y no se borra (V); **D**: confirmar en teléfono qué ve el cobrador al volver (V-2.5) |
| Re-login **mismo usuario** | `NEEDS_AUTH → PENDING` y drena |
| Re-login **otro usuario** | las filas del primero **no** se envían ni se muestran como suyas; aviso «hay trabajo pendiente de otra cuenta»; **no se borra** |
| Wi-Fi sin salida / API caída | la sonda `GET /health/live` (V: existe, público) con timeout corto decide `API_NO_ALCANZABLE`; el envío directo se salta y la acción queda `PENDING` en ms |
| Conexión que se corta durante un envío | `AbortController` + `outcome_unknown=1` → `PENDING` |
| 403/404/409/422 | `REJECTED` con texto del catálogo (no el crudo del servidor) |
| 5xx / 429 / 408 | `PENDING` con backoff; 429 respeta `Retry-After` |
| Modo avión → red recuperada | NetInfo + sonda disparan drenaje |

## 8. Concurrencia con SQLite (restricción real, V)
`db.ts:276` documenta un **deadlock real** al envolver escrituras del caché en `withTransactionAsync` sobre la misma conexión. Por eso: (1) las mutaciones del **outbox** pasan por **una sola cola de escritura serializada** (promesa encadenada), (2) las transacciones que sí hacen falta (diario, claim, migraciones) usan `withExclusiveTransactionAsync` y **se prueban bajo carga concurrente** (hidratación + escritura de cola a la vez) antes de adoptarlas, (3) el caché sigue sin transacción. Es una prueba obligatoria de G5 de P0-A y P2.

## 9. Fotos y evidencia dentro del diario
Copia a `queue-photos/` **antes** del `INSERT` (si la copia falla, se encola la ruta original, como hoy). La subida es un paso dependiente de la visita. Foto ausente al drenar → fallo **explícito** (`photo.lost`, ya existe), nunca silencioso. El hash autoritativo lo calcula el **servidor** (`uploads.service.ts:3-4,41`, V); el móvil no lo calcula (ver `RULES`). Una fila `CONFIRMED` libera su foto.

## 10. Qué se ve (copy único, propuesta)
Insignia por acción y contador global en «Más › Pendientes»: **Guardado en el teléfono · Enviando… · Pendiente de enviar · Confirmado · Rechazado — qué hacer · Requiere tu atención**. El banner offline no bloquea nunca. Las pantallas de ruta y cobro muestran la insignia de cada parada. «Confirmado» aparece tras el 2xx; no se muestra «guardado» como si fuera confirmado.

## 11. Integración con la persistencia de P0-A (evaluación)
| Opción | Qué | A favor | En contra |
|---|---|---|---|
| **1 (recomendada)** | P0-A entrega el **framework** + respaldo + protección de todos los datos, **y** la migración 4 **aditiva** que añade las columnas de §3 (`op_id`, `state`, `entity_key`, `seq`, `payload_version`, …) con valores por defecto y relleno desde las filas existentes. **Sin cambio de comportamiento** | La primera migración usa datos reales (prueba de verdad el framework); un solo cambio de esquema antes de los saltos de SDK; P2 no migra nada nuevo | Congela el esquema antes del diseño de P2; mitigación: solo columnas nullables; P2 puede añadir la migración 5 |
| 2 | P0-A solo framework; las columnas llegan en P2 | P0-A más pequeña | El primer uso real del framework sería P2, después de 3 saltos de SDK; más riesgo acumulado |
| 3 | Tabla nueva `outbox` paralela a `queue` | Aislamiento | Dos almacenes que proteger, ids duplicados, riesgo de migración de datos |
**Relleno de la migración 4 (propuesta):** `op_id = idempotency_key ?? uuid()`; `state = attempts >= 99 ? REJECTED : PENDING`; `entity_key` calculada desde el `payload` por `kind` (si no se puede, `kind:<id de fila>` = sin orden estricto, comportamiento actual); `seq = id`; `payload_version = 1`. Es **decisión D-17** (de la usuaria).

## 12. Verificación (G5 de P2; las de persistencia, también P0-A)
| Id | Escenario | Resultado esperado |
|---|---|---|
| V-DR1 | Matar la app **después** del diario y **antes** de enviar | al abrir: `PENDING`, sube una vez |
| V-DR2 | Matar la app **durante** el envío (el servidor sí lo procesó) | al abrir: `SENDING→PENDING+desconocido`; reenvío devuelve lo guardado; **un** registro |
| V-DR3 | Respuesta perdida (corte justo tras el servidor) | igual que V-DR2 |
| V-DR4 | 401 con acción en curso | `NEEDS_AUTH`; tras login mismo usuario sube; otro usuario: no se mezcla |
| V-DR5 | Wi-Fi sin salida | la acción queda `PENDING` en < 1 s (no espera 15 s) |
| V-DR6 | Modo avión → red | drenaje en orden; sin duplicados |
| V-DR7 | Dos acciones de la misma ruta (visita, cierre) con la primera sin enviar | el cierre **no** se adelanta |
| V-DR8 | Doble toque / carrera directo-drenaje | un solo envío |
| V-DR9 | 409/422/404 | `REJECTED` con texto claro; no se reintenta |
| V-DR10 | Foto borrada del almacenamiento | fallo explícito, resto de la acción conservado |
| V-DR11 | Actualización de la app con cola mixta (todos los estados) | 100 % de filas, `op_id` y fotos intactos (V-A* de P0-A) |
| V-DR12 | Escritura concurrente hidratación + outbox | sin deadlock (§8) |
Cada fila se prueba **online, offline y con conectividad cambiante** (`METODO-POR-MODULO §6`).

## 13. Cambios de API que este diseño pide (todos aditivos; ninguno se hace sin tu orden)
`id` de cliente en `POST /payment-requests` (R-4) · confirmar/ampliar retención de `Idempotency-Key` (D) · `rev`/`updatedAt` en rutas y paradas (D-14, ver `FICHAS P3`). Ninguno bloquea P0-A; P2 funciona sin ellos con las salvaguardas de §6.

## 13b. Relación con la política de retención
Las filas del outbox son **T2** (`DATA-RETENTION §2`): **ningún TTL las borra**; solo se purgan los recibos `CONFIRMED` (T3). Logout, cambio de usuario y revocación las conservan (cuarentena) hasta resolución; las alertas por antigüedad están en `DATA-RETENTION §5`. Seguridad: sin llave no se escribe la cola en claro (`V-SEC-02`).

## 14. Preguntas abiertas
D-17 (columnas del outbox en P0-A o en P2) · retención de la idempotencia en servidor (D) · si `expo-background-task` entra (no se asume) · tamaño de la purga de recibos `CONFIRMED` (propuesta: 7 días).
