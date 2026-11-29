# F16 · DISCOVERY (G1) — hallazgos verificados

> 2026-11-18. Tres lecturas de código (móvil, web/API) y una investigación en fuentes oficiales, más comprobaciones directas. Cada hallazgo lleva **certeza**: **V** VERIFICADA (leído en código/doc oficial; archivo:línea) · **I** INFERIDA (deducida) · **D** DESCONOCIDA (a averiguar; dónde).
> Rutas relativas a `apps/mobile` salvo indicación. «Informe móvil/web» = lectura de agente re-verificada solo donde se indica **(re-verificado)**.

## 0. Estado de ramas (cierra el pendiente de ROADMAP §8)
| Hallazgo | Cert. | Evidencia |
|---|---|---|
| `f14/p8-movil` y `f13/multi-oficina` **ya están integradas en `dev`** (0 commits fuera de `dev`) | V | `git rev-list --count dev..<rama>` = 0 para ambas, 2026-11-18 |
| Rama actual `dev`; `docs/epics/F16/` sin commitear; `README.md` raíz modificado | V | `git status` |

## 1. P0 — datos locales (SQLite)
| # | Hallazgo | Cert. | Evidencia |
|---|---|---|---|
| S-1 | Al no coincidir `meta.schema_version` con `SCHEMA_VERSION` (=3) se ejecuta `DELETE FROM cache; DELETE FROM queue; DELETE FROM meta` **sin transacción** y sin respaldo. Los pagos y visitas pendientes se pierden en silencio | V (re-verificado) | `src/db.ts:29, 199-206` |
| S-2 | `DELETE FROM meta` también borra los **mapas de ids locales** de la cola (el propio comentario lo dice) | V | `db.ts:192-193` |
| S-3 | **Mientras `SCHEMA_VERSION` no suba, una actualización de la app NO borra la cola.** El riesgo es condicional: se activa el día que alguien suba el número (o que una versión intermedia lo haga) | V | `db.ts:201` (`return` si coincide) |
| S-4 | El **único** camino de producción que borra la cola es `ensureVersion`; `clearCache` y `purgeCache` no la tocan | V | `db.ts:202-203, 246-263, 391-394` |
| S-5 | Existe `QUEUE_VERSION=1` por fila (filas de versión mayor → «no soportado») pero no hay migrador de payloads por tipo de acción | V (informe) | `sync/queue.ts:91,766` |
| S-6 | La cola se cifra en reposo con llave en SecureStore; sin llave se escribe en claro y se cifra luego (`upgradeToSealed`, sin tocar la versión) | V | `db.ts:213-234`, `at-rest.ts` |
| S-7 | Fotos pendientes viven **fuera** de la base: `documentDirectory/queue-photos/`; si falta el archivo al subir se crea el aviso `photo.lost` | V (informe) | `queue-photos.ts:239-250`, `queue.ts:440-451` |
| S-8 | Respaldo automático de Android (`allowBackup`): no hay `android/` ni se configura en `app.json`; el manifiesto generado trae `allowBackup="true"` → la base cifrada puede restaurarse en otro teléfono **sin su llave** (SecureStore no viaja) | **V** | manifiesto de `expo prebuild`, 2026-11-18 |
| S-9 | Los tests de `db` usan un mock de `expo-sqlite`; **no hay prueba de migración sobre SQLite real ni sobre una base de una instalación anterior** | V | `db.test.ts:39,50` (mock) |
| S-10 | Cobertura del índice de tipos de cola: ~28 `QueueKind` | V | `db.ts:97-138` |

## 2. Rutas y visitas (estado real del móvil)
| # | Hallazgo | Cert. | Evidencia |
|---|---|---|---|
| R-1 | El tab Rutas muestra **solo la ruta de HOY del propio usuario** (`listRoutes({collectorId})` + filtro `plannedDate`) | V | `app/(tabs)/rutas.tsx:64-70` |
| R-2 | Estados de ruta en uso: `PLANNED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`. **No existe «pausada»** (tampoco en la API) | V | `rutas.tsx:32`; API `schema.prisma:1600` |
| R-3 | Siguiente parada = primer `PENDING`; progreso «Visitas x/y» y «Cobrado» | V | `rutas.tsx:235,299-315` |
| R-4 | Mapa activo con pines, polilínea por calles (servidor) o recta, «Estoy aquí» a pedido (sin seguimiento continuo) | V | `app/rutas/mapa.tsx:52-60,122-133` |
| R-5 | Navegación: intent `geo:` (Android) vía `Linking.openURL`; no hay `google.navigation:` ni Waze; sin `<queries>` declaradas | V | `mapa.tsx:217`, `agenda.service.ts:141-157` |
| R-6 | Acciones de parada: WhatsApp (`wa.me` **sin plantilla**), Llamar (`tel:`), Otra dirección, Historial, Detalle | V | `mapa.tsx:201-275` |
| R-7 | Registrar visita con 6 variantes. **Corregido v3:** «cliente no encontrado» **sí existe en la API y en shared** (`VisitOutcome.NOT_FOUND`, `visit-outcome.enum.ts`) y `route-day.ts` ya lo agrupa en «inubicables»; el **móvil no lo ofrece** (`VISIT_VARIANT_KEYS` no lo incluye) — brecha de pantalla, no de API | V | `visit-result.ts:15-25,112`, `visit-outcome.enum.ts` |
| R-8 | GPS de la visita con *fallback* a la coordenada de la parada (`gpsFallback:true`); si no hay ninguna, bloquea | V | `resultado.tsx:119-123`, `field.service.ts:69-79` |
| R-9 | Foto: comprimida (≤800 KB, 1280 px) y subida a `POST /uploads`; **el móvil no calcula SHA-256**: lo calcula el servidor sobre la foto ya comprimida. El principio «hash del original al registrar» no se cumple como está escrito | V | `uploads.service.ts:3-4,41`; sin `sha256` en `src/` ni `app/`; `photo-compress.ts:148,177-196` |
| R-10 | **No hay firma** (ni UI ni dependencia); la API acepta `EvidenceType.SIGNATURE` | V | `field.service.ts:55`; `package.json` |
| R-11 | Cobro en la parada: Efectivo, QR, Transferencia; `Idempotency-Key = visit-<visitId>` | V | `resultado.tsx:226,410-414`, `queue.ts:579` |
| R-12 | Pedidos de cambio de ruta: desde el móvil **solo `CANCEL`**; aprobar/rechazar/retirar encolan | V | `pedidos.tsx:84`, `route-change-requests.ts:278-283` |
| R-13 | **Mapa offline:** `offline-packs.service.ts` (`downloadRegionPack`, `listPacks`, `deleteRegionPack`) existe, con presupuesto 10 km/zoom 10–15, y **ninguna pantalla lo invoca** (solo `tiles.ts` y sus tests) | V (re-verificado) | grep de `offline-packs.service`/`downloadRegionPack` en `app`/`src` |
| R-14 | **Tiles:** `MAP_STYLE = EXPO_PUBLIC_MAP_STYLE_URL ?? raster OSM público`. La variable no está definida en el repo, así que el build por defecto usa `tile.openstreetmap.org`, cuya política **prohíbe uso offline y prefetch** y no es para producción | V (código) / I (que el build de producción caiga ahí) | `maps/tiles.ts:11,21,31-34`; política OSM (§7) |
| R-15 | `PointAnnotation` por pin: el propio código advierte que escala hasta ~30 paradas | V | `MapCanvas.tsx:230-232` |
| R-16 | Reacción a cambios de la web: **refetch al enfocar** y pull-to-refresh; sin polling ni websocket; un push en primer plano solo muestra alerta; `hydrate` solo baja el detalle de la ruta `IN_PROGRESS` | V | `rutas.tsx:83-87`, `mapa.tsx:63-67`, `push.service.ts:102-112`, `hydrate.ts:~181-188` |
| R-17 | La API **no tiene** sincronización incremental (`since`/ETag/`rev`); control de concurrencia en rutas = compare-and-swap por estado (409 `ROUTE_STATE_CHANGED`) y errores `ROUTE_STOP_DONE/TRANSITION`, `ROUTE_CLOSED`, `ROUTE_REQUEST_STALE` | V | `routes.service.ts:839`, `routes.errors.ts:67` |
| R-18 | **No existe tracking GPS** (ni endpoint, ni tabla, ni uso en web, ni `watchPosition`/segundo plano en móvil); `expo-task-manager` ausente | V | grep API y móvil |
| R-19 | **BUG:** `preview.tsx` solo encola el inicio de ruta ante `offline`; con `unauthenticated` no encola y navega a «confirmar» → ruta queda `PLANNED` en servidor. `resumen.tsx:57` sí lo cubre | V (re-verificado) | `preview.tsx:71-79`, `resumen.tsx:57` |
| R-20 | Sin tests de pantalla en `app/**` (rutas incluidas), `MapCanvas`, `tiles` ni flujo «sin señal → reconectar» | V | `jest.config.js` |
| R-21 | El móvil permite al cobrador generar/optimizar/editar su ruta (`crear.tsx`, `preview.tsx`, `routes.service.ts:53-119`) | V | ídem |
| R-22 | `src/route-step.ts` **no** es lógica de rutas (es `goToStep` de login) | V (informe) | `route-step.ts:1-22` |

## 3. Cola, conectividad y sesión
| # | Hallazgo | Cert. | Evidencia |
|---|---|---|---|
| Q-1 | Flujo real «directo, y encola si offline» (ver `PRINCIPIOS.md §1.1`); `CLAUDE.md` describe «cola primero» | V | `resultado.tsx:156-245` y demás |
| Q-2 | «Online» = NetInfo (`isConnected !== false && isInternetReachable !== false`), arranque optimista; sin sondeo de API; `GET /health/live` público sin uso | V | `store/net.ts:17,28-32`; grep `health` |
| Q-3 | Timeouts 15 s (JSON) y 60 s (multipart); timeout = `offline` con `reason:'timeout'` (resultado desconocido, seguro por ids) | V | `api.ts:42,67,139-145,175-179` |
| Q-4 | Motor: ciclo de 60 s (no 30), `MAX_ATTEMPTS=3` **sin backoff**, FIFO, un error `auth`/`offline`/`upgrade` corta el drenaje sin contar intento; tras 3 intentos espera «Reintentar ahora» | V | `sync.service.ts:159-223,174,176` |
| Q-5 | **401:** `authedFetch` refresca una vez; si sigue 401 → `clearSession()`. En la cola, `unauthenticated` → `auth`: detiene el drenaje y **no descarta**. `AUTHZ_STALE` no tiene rama propia (cae en el 401 genérico; con test) | V | `api-client.ts:71-78`, `queue.ts:701`, `api-client.test.ts:122-147` |
| Q-6 | Rechazo permanente = todo 4xx salvo 408/429/426; **404 en DELETE = éxito**; 409 y 422 sin tratamiento genérico (solo agenda y códigos de oficina); 403/404/oficina se explican en `rejection.ts` | V | `queue.ts:715-718,730-732`, `rejection.ts:318-336` |
| Q-7 | Hallazgo D del ROADMAP («AUTHZ_STALE dentro de la cola → rechazo permanente») **está mal formulado**: un 401 no cae en `isPermanentRejection` porque `apiMutate` lo convierte antes en `unauthenticated`. El riesgo real es otro: ver H-2 y H-8 de `PRINCIPIOS.md` | V | `queue.ts:701,730-732` |
| Q-8 | Idempotencia: `nuevoId()` de cliente, `Idempotency-Key` en pagos, `stabilize` para ítems viejos sin id | V | `queue.ts:7-12,366-370,579` |
| Q-9 | Estados de UI: banner «Subiendo · N pendientes» / «Sin conexión · N pendientes»; pantalla «Sin subir» con En espera / N intentos / Rechazado / No soportado; **no existe «confirmado»** | V | `ui.tsx:711-725`, `pendientes.tsx:57,113` |
| Q-10 | No se encolan (solo online): altas de teléfono/dirección desde editar, garantes, garantías, generar ruta, preview/optimizar, pedidos (listar), historial de visitas | V | `queue.ts:231-236`, `rutas.tsx:152` |
| Q-11 | Ventana offline por rol: 8 h campo, 2 h con `assignment:write`/`user:write`, 8 h `soloUser`; refresh 7 días | V | `session.ts:36-75` |
| Q-12 | Permisos de tabs y de ventana con **strings** (`'agenda:read'`, `'assignment:write'`…) y no `Permission.*` (el resto de pantallas sí usa `Permission.*`) | V | `tabs.ts:32-38`, `session.ts:56` |
| Q-13 | Roles que pueden usar el móvil: ACCOUNT_ADMIN, MANAGER, SUPERVISOR, COLLECTOR (`MOBILE_ROLE_NOT_ALLOWED` 403 en login) → **el supervisor usa el móvil**; no tiene herramientas de supervisión de rutas ajenas | V | `roles.ts:11`, `auth.service.ts:303,570` |

## 4. Agenda y nativo
| # | Hallazgo | Cert. | Evidencia |
|---|---|---|---|
| A-1 | Agenda móvil completa (crear, completar, posponer, cancelar, editar, borrar, reagendar) con cola y conflictos | V | `agenda.service.ts`, `queue.ts:152-173`, `sync/agenda-conflicts.ts` |
| A-2 | Recordatorios locales: id `agenda:<id>`, 15 min antes (FIJA) o al inicio de franja (08/13/18), tope 50, canal `agenda` importancia HIGH | V | `agenda-reminders.ts:148-173,203`, `notifications.ts:28-31` |
| A-3 | **PII en pantalla de bloqueo:** título = «<Tipo> con <nombre del cliente>» | V | `agenda-reminders.ts:206-212` |
| A-4 | `data` de la notificación solo `{itemId}`; deep link a `/agenda/<id>` con validación UUID y descarte de otro `uid` | V | `notifications.ts:79`, `_layout.tsx:34-37`, `push-target.ts:129-188` |
| A-5 | **Sin calendario nativo** (`expo-calendar` ausente); sin tareas en segundo plano → recordatorios dependen de programarse al hidratar/abrir | V | `package.json` |
| A-6 | Hora de pared del teléfono vs. «hoy» de la empresa (`tenant-day`): posible desfase si el teléfono tiene otra zona | I | `reminders.ts:143` |
| A-7 | Asignar agenda a otros exige `agenda:assign` (el cobrador no lo tiene) | V | `permissions.ts` |
| A-8 | `postpone` relativo **no es idempotente**; con `toTime` absoluto sí | V | `agenda.dto.ts:164-167` |

## 5. Permisos Android y plugins
| # | Hallazgo | Cert. | Evidencia |
|---|---|---|---|
| X-1 | Declarados: `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION`, `POST_NOTIFICATIONS`; ubicación **solo en primer plano** | V | `app.json:23`, `location.ts:323` |
| X-2 | `CAMERA` no se declara; `expo-camera` **no** está (se usa `expo-image-picker`); `CLAUDE.md` los lista | V | `package.json` |
| X-3 | Plugins heredan permisos al `prebuild` (`USE_BIOMETRIC`, `VIBRATE`, `RECEIVE_BOOT_COMPLETED`, lectura de medios): no hay `android/` para confirmarlo | I / D | verificar en el manifiesto generado |
| X-4 | `with-ssl-pinning`: `network_security_config.xml` con `pin-set` SPKI para `api.kobrax.ikigaisystems.lat`, **vence 2027-09-30** (después Android valida solo con CA del sistema); solo cubre la API (no tiles ni imágenes); falla el build si el manifiesto ya tiene otro `networkSecurityConfig` | V | `plugins/with-ssl-pinning.js:67-229`, `app.json` |
| X-5 | `with-gradle-plugin-dedupe` edita `settings.gradle` por el doble `includeBuild` de pnpm; sin test; NO-OP con aviso si cambia el template | V | `plugins/with-gradle-plugin-dedupe.js` |
| X-6 | Push remoto FCM opcional: sin `google-services.json` el build sale sin push | V | `app.config.js:12-25` |
| X-7 | `applicationId` = `demo.kobrax.mobile`; `versionCode 10100`; sin `eas.json`; sin `android/` | V | `app.json`, `ls` |

## 6. Web/API: lo nuevo y lo faltante (resumen; detalle en `MATRIZ-WEB-MOVIL.md`)
| # | Hallazgo | Cert. |
|---|---|---|
| W-1 | **No hay endpoint de sync incremental**; el móvil hidrata listando (`hydrate.ts`, `cached.ts`) | V |
| W-2 | No existen metas, cuotas ni mensajes entre usuarios; las guías (`user_guide_states`) son solo web | V |
| W-3 | `/analytics/summary`, `/collection-trend`, `/portfolio-aging`, `/agenda-summary` aceptan `report:read` (COLLECTOR lo tiene) y la API acota a «sus créditos»; el móvil no los consume → KPIs personales sin trabajo de backend | V (permiso) / I (acotación exacta) |
| W-4 | `GET /legal/me`, `POST /legal/acceptances` (409 `LEGAL_VERSION_STALE`), `POST /privacy/requests` (`ACCOUNT_DELETION`) existen; el móvil no los usa | V |
| W-5 | `/files/:id` y enlaces firmados (`POST /files/:id/link`, 5 min) existen; el móvil no usa `fileId` | V |
| W-6 | `POST /payment-requests` sin `id` idempotente; confirmar exige `payment:approve` (el cobrador no lo tiene) | V |
| W-7 | `/branches` (resumen por oficina) exige `office:read` (el cobrador no lo tiene) | V |
| W-8 | `workspace` viaja en `/auth/me`; el móvil no lo lee (solo `theme.ts`) | V |
| W-9 | Permisos del COLLECTOR: sin `route:write`, `route:assign`, `agenda:assign`, `payment:approve`, `office:read`, `assignment:write`, `user:read`, `audit:read` | V (`permissions.ts:91-120`) |

## 7. Compatibilidad y requisitos externos (fuentes oficiales; fecha 2026-11-18)
| Dato | Valor | Cert. | Fuente |
|---|---|---|---|
| Play: apps nuevas y actualizaciones deben apuntar a **API 36** desde 2026-08-31 (prórroga posible hasta 2026-11-01, **ya vencida**) | Con SDK 51 (target 34) **no se puede publicar nada** | V (oficial) | support.google.com/googleplay/android-developer/answer/11926878 |
| Páginas de **16 KB**: toda app que apunte a API 35+ debe soportarlas; **desde 2027-02-01 no se aceptan actualizaciones que no** | exige AGP ≥ 8.5.1 y NDK r28+ para código nativo | V | developer.android.com/guide/practices/page-sizes |
| Cuentas personales nuevas: **12 testers × 14 días** en prueba cerrada | vigente | V | support.google.com/googleplay/android-developer/answer/14151465 |
| Expo SDK último: **58** (RN 0.88, React 19.3, compile 37/target 36); **55 en adelante: Nueva Arquitectura obligatoria**; 54 es el último que permite desactivarla | | V | expo.dev/changelog/sdk-54, -55, docs.expo.dev/versions/latest |
| SDK mínimo con tabla oficial de target 36 verificada: **56**. El changelog de SDK 54 dice que RN 0.81 «targets API 36» | el target exacto de 53 y 54 **no se verificó** | V / **D** | ídem |
| 16 KB: SDK ≥ 53 (expo 53.0.14+) | | V | github.com/expo/fyi/android-16kb-page-sizes (fechas desfasadas; vale Google) |
| `@maplibre/maplibre-react-native` **v11.5.1**: **solo Nueva Arquitectura**, RN ≥ 0.80; API con *breaking changes* (`MapView→Map`, `ShapeSource→GeoJSONSource`, `PointAnnotation→ViewAnnotation`, packs con `id` UUID) | v10.2.1 con Nueva Arq. tiene bugs conocidos | V / I | maplibre.org/maplibre-react-native/docs/setup/migrations/v11 |
| `@shopify/flash-list` **v2**: solo Nueva Arq.; quita `estimatedItemSize` | v1.6.4 funciona en la arquitectura vieja | V | shopify.github.io/flash-list/docs/v2-migration |
| `react-native-reanimated` **4**: solo Nueva Arq. y exige `react-native-worklets`; 3.x ya sin mantenimiento activo | | V | docs.swmansion.com/react-native-reanimated |
| `expo-sqlite`: migraciones manuales con `PRAGMA user_version`; `expo-sqlite/legacy` quitado en SDK 52; libSQL quitado en SDK 58 | revisar importaciones | V | docs.expo.dev/versions/latest/sdk/sqlite |
| Android 16 (target 36): edge-to-edge obligatorio; predictive back por defecto; orientación fija ignorada en ≥600 dp | probar `app.json` `orientation: portrait` en tablets | V | developer.android.com/about/versions/16/behavior-changes-16 |
| MapLibre offline: `OfflineManager.createPack({mapStyle,minZoom,maxZoom,bounds,metadata})`; tope de tiles por defecto 6000 (INFERIDO desde la doc de Compose) | **tamaño por ciudad: no verificado** | V / I / D | maplibre.org/maplibre-react-native/docs/modules/offline-manager |
| **OSM `tile.openstreetmap.org`: «Offline use is not permitted»**; tampoco prefetch | no sirve para paquetes | V | operations.osmfoundation.org/policies/tiles |
| MapTiler: términos silencian offline → licencia personalizada | | V | maptiler.com/terms |
| PMTiles: sin soporte de packs offline de MapLibre; ruta local en Android no confirmada | | V / D | docs.protomaps.com |
| `expo-calendar`: permisos `READ/WRITE_CALENDAR`; API nueva (`calendar.createEvent`, `addEventWithForm` sin permiso, alarmas `relativeOffset`); **sin listeners de cambios**; el formulario del sistema devuelve `id: null` | métodos viejos movidos a `expo-calendar/legacy` | V | docs.expo.dev/versions/latest/sdk/calendar |
| Intent `ACTION_INSERT` de calendario desde `expo-intent-launcher` | no documentado en Expo | **D** | — |
| Notificaciones locales: sin permiso de alarma exacta la entrega es aproximada (Doze); `SCHEDULE_EXACT_ALARM` requiere declaración en Play; `RECEIVE_BOOT_COMPLETED` restaura tras reinicio | | V | docs.expo.dev/versions/latest/sdk/notifications; Play 13161072 |
| Ubicación en segundo plano: declaración en Play Console, una sola función, video ≤30 s, divulgación destacada | aprobación no garantizada | V / I | support.google.com/googleplay/android-developer/answer/9799150 |
| Android 11+: hay que declarar `<queries>` para abrir apps por paquete/intent; `QUERY_ALL_PACKAGES` restringido; `Linking.openURL` rechaza si no hay app | patrón seguro: try/catch + URL web | V | developer.android.com/training/package-visibility |
| `google.navigation:q=lat,lng&mode=d` y `geo:` (Google Maps); Waze `https://waze.com/ul?ll=…&navigate=yes` | | V | developers.google.com |

## 8. Contradicciones internas del harness detectadas
| # | Contradicción | Resolución |
|---|---|---|
| C-1 | `RULES F16-B`: «un salto de SDK **por rama**» vs `P0 §4.3`: «cada salto en **su commit**» | **Rama por salto** (stack), ver `RULES.md` y `plans/P0` §3 |
| C-2 | `METODO §1.4` «toda acción a la cola primero» vs código «directo primero» vs `apps/mobile/CLAUDE.md:44-52` | `PRINCIPIOS.md §1` (modelo D+R); T-DOC-1 corrige los otros dos |
| C-3 | `METODO` «Aplica a P2–P10» y `ROADMAP` termina en P11; `§4` ordena P3–P7 por «valor» sin dependencias técnicas | Reordenado en `ROADMAP.md` |
| C-4 | `ROADMAP §5`: «planificar rutas» no se porta, pero el móvil **ya** lo hace para el cobrador | Reclasificado: planificar **propia** = existente; planificar/asignar **de otros** = web |
| C-5 | `ROADMAP §5` lista cerrada («por diseño») | Sustituida por `MATRIZ-WEB-MOVIL.md` (revisable) |
| C-6 | `ROADMAP` hallazgo D (AUTHZ_STALE como 4xx permanente) | Corregido (Q-7) |
| C-7 | `STATUS` G1 «falta verificar ramas» | Verificado (§0) |
| C-8 | `EPIC §3` lista como DESCONOCIDO el SDK mínimo, la Nueva Arq. y 16 KB | Resuelto en §7 (con las dudas residuales marcadas **D**) |
| C-9 | `apps/mobile/CLAUDE.md` vs código: «foto + GPS + timestamp siempre», `expo-camera`, `CAMERA`, firma con `expo-signature-canvas`, SHA-256 en cliente, sync cada 30 s con backoff exponencial, last-write-wins | Ninguna es cierta (§2, §3, §5). Se corrige en T-DOC-1; el ROADMAP ya no las toma como hechos |
| C-10 | `CLAUDE.md` raíz: «Evidencia inmutable: foto, GPS y firma → SHA-256 guardado en DB **al registrar**» vs R-9/R-10 | Decisión D-10 (firma) y T-3.x (hash de evidencia) en P3 |

## 9. Adiciones v3 (2026-11-18, tras la revisión de la usuaria)
| Id | Hallazgo | Cert. | Evidencia |
|---|---|---|---|
| S-11 | **Datos operativos fuera de SQLite:** fotos pendientes (`documentDirectory/queue-photos/`), borradores de ruta (SecureStore), llave `kobrax.db.key` (SecureStore). Sin ellos, una cola migrada pierde evidencia o es ilegible | V | `queue-photos.ts`, `route-draft.ts`, `at-rest.ts:22-37` |
| S-12 | **Segundo camino de borrado:** `resetForTests` (`DELETE FROM cache; queue; meta`), documentado también como «borrado de datos del dispositivo» | V (quién lo invoca: **D**) | `db.ts:494-499` |
| S-13 | Las transacciones sobre la conexión compartida causaron un **deadlock real**; cualquier outbox/migración debe serializar escrituras y probarse bajo concurrencia | V | `db.ts:270-280` |
| S-14 | `queue` codifica `rechazado` con `attempts=99` (sin columna de estado) | V | `db.ts:484-492` |
| X-8 | **SDK 54 ya salió de la ventana de soporte de Expo** (política: correcciones críticas hasta el siguiente SDK; SDK 58 salió 2026-10-15) | I | changelog Expo 54/58, política de SDK |
| X-9 | **La Nueva Arq. puede activarse en SDK 54**; MapLibre v11 exige `expo>=54`, RN ≥ 0.80, React ≥ 19.1; npm `latest` = 11.5.1 (2026-10-29) | V | `COMPARATIVA-SDK.md` |
| X-10 | En SDK 54 `expo-file-system` mueve la API antigua a `/legacy`; `queue-photos.ts` la usa | V | changelog 54 |
| X-11 | SDK 54 y 58 apuntan a API 36 (58: compileSdk 37); fecha de exigencia de API 37 en Play: **D** | V / D | changelogs, `COMPARATIVA-SDK.md` |
| M-1 | Mapas: OSM público prohíbe offline (R-14); los términos de Mapbox exigen su SDK; MapTiler/Stadia/otros: cláusula offline **D** | V / D | `COMPARATIVA-MAPAS.md` |
| W-10 | `apps/mobile/CLAUDE.md` y `CLAUDE.md` raíz afirmaban cola-primero, `expo-camera`, firma, SHA-256 en cliente, sync cada 30 s con 3 reintentos y last-write-wins: **corregidos** (T-DOC-1) | V | `git diff` |

## 10. Auditoría de seguridad, privacidad y ciclo de vida (2026-11-18, solo lectura)
Fuentes: tres auditorías de código (legal/privacidad web+API; datos, seguridad e infraestructura; móvil) y verificación de fuentes oficiales (`REQUISITOS-NORMATIVOS.md`). Cert.: V leído · I inferido · D desconocido.
| Id | Hallazgo | Cert. | Evidencia |
|---|---|---|---|
| S-15 | **Las solicitudes de derechos no ejecutan nada** (ERASURE, ACCOUNT_DELETION, ACCESS, PORTABILITY son tickets que una persona marca «Completada»); no hay `due_at`/SLA | V | `privacy-requests.controller/logic`, `PENDIENTES-LEGALES.md §E.3` |
| S-16 | **No existe exportación de datos personales** (solo `mora/export.csv/pdf`) | V | `mora.controller.ts:28,35` |
| S-17 | **Sin purga ni anonimización**; `retention.service.ts` solo simula; «El borrado no borra» | V | `PLAN-SEGURIDAD.md §4.2`, `retention.service.ts:15-60` |
| S-18 | **Archivos en disco local de la API**, sin S3/R2, sin cifrado en reposo, **sin respaldo**; backups de BD sin cifrar, mismo disco, poda 14 d, sin programación verificada ni prueba de restauración | V / D (cron) | `uploads.service.ts:92-111`, `backup.service.ts:11,34-66` |
| S-19 | Documentos legales 0.1.0 con `[PENDIENTE DE CONFIRMACIÓN LEGAL]`; faltan NIT/domicilio | V | `docs/legal/documentos/*.es.md` |
| S-20 | Re-aceptación solo bloquea la UI web; la API no corta; el móvil no tiene pantalla | V / I | `legal-self.service.ts` |
| S-21 | Auditoría: append-only (REVOKE), **sin retención**; `redactPII` no cubre email/nombres; IP y UA completos | V | `redact.ts:6-21`, `rls/005c` |
| S-22 | `MailService` sin SMTP **loguea el cuerpo** del correo (enlaces de reset) | V | `mail.service.ts:~37` |
| S-23 | Terceros que reciben datos: Gmail SMTP, FCM, OSM tiles, ArcGIS, Google Fonts; **sin DPA ni transferencias verificados**; sin Sentry/analytics/IA externos | V / D (acuerdos) | `DATA-INVENTORY §3` |
| S-24 | `SCOPE_RLS_MODE` y `PII_MOBILE_MASK` por defecto `off` (valor de producción D); llave AES de aplicación única, sin versión | V / D | `env.validation.ts`, `PLAN-SEGURIDAD.md:3.1` |
| S-25 | Móvil: caché y cola cifrados (XChaCha20-Poly1305, llave en SecureStore); **sin llave la cola se guarda en claro** | V | `at-rest.ts`, `db.ts:217-220,295` |
| S-26 | Móvil: **fotos de cola y miniaturas sin cifrar**; **cola, fotos y llave sobreviven al logout** por diseño | V | `queue-photos.ts`, `image-cache.ts`, `session.ts:134` |
| S-27 | Móvil: **purga de caché solo al final de `hydrate()`**; fichas de clientes desasignados persisten hasta 7 d y se leen offline; 404/403 no borran; cambio de oficina no limpia | V / I | `hydrate.ts:277`, `cached.ts:62-74`, `auth-service.ts:225-232` |
| S-28 | Móvil: **sin `FLAG_SECURE`**; avisos locales con nombre del deudor; llave de BD sin biometría; portapapeles del TOTP sin limpiar | V | grep 0; `agenda-reminders.ts:84-88`; `mfa-setup.tsx:177` |
| S-29 | Móvil: fallback `http://127.0.0.1:4010/api` sin guardia HTTPS; pinning solo del dominio de la API (cubre `fetch`; **D**: descargas y mapas) | V / D | `api.ts:5`, `with-ssl-pinning.js` |
| S-30 | Hidratación baja la **cartera completa** y fichas de hasta 150 clientes (más de «la jornada»); sin delta ni tombstones | V | `hydrate.ts:37,139`, `cached.ts:29` |
| W-11 | Corrección: `docs/security/SSL-PINNING-MOVIL.md`/PLAN-SEGURIDAD dicen «sin pinning»; **existe** el plugin con pines hasta 2027-09-30 | V | `app.json:52-62` |
| W-12 | Corrección propia: mi texto previo «archivos a R2» era falso; Kobrax **no** usa R2/S3 hoy | V | `uploads.service.ts` |

## 11. G1 de módulo P0-A (2026-11-18, solo lectura)
Resultados completos en `plans/P0-A-proteccion-datos-locales.md §6`. Resumen: **`backupDatabaseAsync` no existe en `expo-sqlite` 14** (V, tag sdk-51) → respaldo con `VACUUM INTO`/checkpoint+copia; **`resetForTests` solo se usa en tests** (V) y el único borrado de cola en producción es `ensureVersion`; las bases instaladas tienen `user_version=0` + `meta.schema_version='3'` (línea base v3); `meta` guarda `idmap:*` operativos; **el manifiesto generado con `expo prebuild` trae `allowBackup="true"` (V)** — la inferencia inicial desde la plantilla («false») era **incorrecta**; las dependencias de `apps/mobile` **no están instaladas** en esta máquina; los tests de `db.ts` usan un mock que captura SQL (S-9 confirmado).
