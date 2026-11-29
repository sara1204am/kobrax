# F16 · DATA-RETENTION — cuánto dato necesita cada dispositivo, por cuánto tiempo y cómo se elimina sin perder operaciones

> 2026-11-18 · **PROPUESTA — ningún plazo está aprobado.** Toda cifra marcada **PPA** (= PROPUESTA PENDIENTE DE APROBACIÓN) se deriva de una finalidad y se presenta con alternativas. **No se fija ninguna conservación definitiva sin revisar las obligaciones contractuales y sectoriales de cada entidad financiera cliente** (no disponibles hoy). Evidencia: `DISCOVERY-G1.md §10`, `REQUISITOS-NORMATIVOS.md`. Certeza: V/I/D.
> Principios: el teléfono **no** es el repositorio permanente de Kobrax; una limpieza **nunca** puede borrar una operación no confirmada (Principio C); el servidor es la fuente autoritativa de lo confirmado.

## 1. Ocho relojes distintos (no se confunden)
| # | Reloj | Qué mide | Hoy (V salvo indicación) | Quién lo fija |
|---|---|---|---|---|
| R1 | Retención legal en servidor | cuánto debe/puede guardarse un dato en la base central | **No hay política**: «El borrado no borra» (soft delete sin purga, `docs/security/PLAN-SEGURIDAD.md §4.2`); `retention.service.ts` es simulación | contrato con cada cliente + ley (PVL) |
| R2 | Copia local de trabajo | cuánto necesita el móvil una copia para operar | caché con TTL 7 días y tope 50 MB (`offline-budget.ts:83,85`), purgado solo al final de `hydrate()` (`hydrate.ts:277`) | **decisión de producto** (esta política) |
| R3 | Vigencia de la sesión | cuánto vive el acceso (token) | refresh hasta 7 días (`session.ts:37-58`) | seguridad |
| R4 | Ventana offline autorizada | cuánto puede abrirse la app sin validar con la API | 8 h de inactividad (2 h con `assignment:write`/`user:write`) (`session.ts:37-58`); **solo la hace cumplir la app** | seguridad/rol |
| R5 | Permanencia de una operación pendiente | cuánto espera una acción no confirmada | **sin límite** (correcto: no se borra); falta alerta de antigüedad | esta política (sin TTL de borrado) |
| R6 | Conservación de evidencias | fotos/GPS pendientes y confirmadas | fotos de cola: hasta subir/descartar; tope 150 MB (`offline-budget.ts:41`); sin cifrar | esta política + R1 |
| R7 | Caché y temporales | miniaturas, tiles, archivos del picker, logs | image-cache LRU 40 MB sin TTL temporal; packs de mapa tope 150 MB; sin logs | esta política |
| R8 | Backups | copias del servidor y del sistema operativo | servidor: `pg_dump` sin cifrar, mismo disco, sin prueba de restauración (INFERIDA); móvil: **`allowBackup="true"` sin exclusiones** (V manifiesto generado; S-8) | seguridad/ops |
**Consecuencia:** R3 y R4 **no** autorizan ni obligan a borrar datos locales; solo controlan el acceso. Las tres políticas siguientes lo hacen explícito.

## 2. Tres tipos de conservación local (modelo normativo de F16)
| Tipo | Qué es | Regla | Ejemplos |
|---|---|---|---|
| **1 · Caché de trabajo** | Copia de lo que el servidor ya conoce, necesaria solo mientras dure la jornada/ventana offline | Se conserva **mientras sea necesaria**; expira por eventos y por tiempo; se **re-descarga**; puede borrarse en cualquier momento sin pérdida | `cache`: portfolio, clientes, créditos, agenda, ruta, catálogos; `image-cache`; tiles |
| **2 · Datos operativos pendientes** | Lo que el cobrador hizo y el servidor **aún no confirmó** | **Sin TTL de borrado.** Se conserva (cifrado) hasta: confirmación · rechazo definitivo **ya procesado/visto** · resolución del conflicto · cancelación válida · resolución documentada. Alertas por antigüedad, nunca eliminación silenciosa | `queue` (pagos, visitas, altas), `queue-photos/` pendientes, mapas de ids locales, borradores de ruta |
| **3 · Confirmados y temporales** | Lo ya respaldado por el servidor y archivos efímeros | Se **eliminan** las copias locales que ya no sirven (solo queda la referencia mínima justificada); temporales con plazo corto | recibo `CONFIRMED`, foto subida, archivo del picker, muestra de importación, logs |

## 3. Matriz de retención local (propuesta)
Formato exigido: dato · ubicación · finalidad · evento que inicia el plazo · retención local propuesta · retención servidor · acción al expirar · excepción. **PPA** = pendiente de aprobación.
| Dato | Ubicación | Finalidad | Evento de inicio | Retención local propuesta | Servidor | Acción al expirar | Excepción |
|---|---|---|---|---|---|---|---|
| **T1** Lista de cartera (créditos al día y mora) | `cache` kind `portfolio`, `mora` (cifrado) | trabajar y buscar sin señal | última hidratación **completa** exitosa | Mientras haya sesión válida **y** hidratación ≤ **N días** (PPA; ver alternativas §4). Reemplazo total en cada hidratación (hoy ya) | R1 | `purgeCache` **al abrir la app y al volver a primer plano** (hoy solo tras hidratar) | Pendientes de §T2 no se tocan |
| **T1** Fichas de cliente/crédito/mora (≤150 clientes, `MAX_FICHAS`) | `cache` `client`, `client.context`, `mora.detail`… | visita/cobro en parada | última hidratación | **Poda por pertenencia**: tras cada hidratación con red, borrar fichas cuyo id **ya no está** en la cartera asignada (hoy: persisten hasta 7 días, `cached.ts:62-74`) | R1 | `removeOne` ante 404/403 y poda al hidratar | cliente con operación pendiente (T2) conserva su ficha mínima hasta resolver |
| **T1** Agenda (7 días hacia delante + vencidos) | `cache` `agenda*` | gestiones del día | hidratación | hasta cumplida la fecha + gracia corta PPA | R1 | purga | — |
| **T1** Ruta activa y paradas; coordenadas de clientes | `cache` `route` | ejecutar la jornada | **fin de ruta** (COMPLETED/CANCELLED) o pérdida de asignación | hasta cerrar la ruta + gracia PPA (alt.: fin del día) | R1 | borrar coordenadas/paradas del día | ruta con paradas sin enviar |
| **T1** Catálogos, `session` (perfil) | `cache` (protegidos de TTL) | operar offline | hidratación | mientras haya sesión | — | borrar en logout | — |
| **T2** Acciones pendientes (`queue`) | `queue.payload` cifrado | no perder pagos/visitas | creación de la acción | **hasta CONFIRMED / REJECTED visto / resuelta / descartada con confirmación.** Sin TTL de borrado | R1 | — (nunca por tiempo) | **Alerta** por antigüedad (§5) |
| **T2** Fotos pendientes | `documentDirectory/queue-photos/` (**hoy sin cifrar**) | evidencia | captura | hasta subida confirmada y asociada | R1 + hash | borrar copia tras `CONFIRMED` + recibo (§6) | si subida falla: se conserva y se alerta |
| **T2** Mapas de ids locales | `meta` | resolver ids de acciones encoladas | creación de la acción | mientras exista alguna acción que los use | — | borrar al confirmar la última | — |
| **T2** Borrador de ruta | SecureStore | trabajo en curso | creación | hasta crear la ruta o descartar | — | borrar | cambio de usuario (ya) |
| **T3** Recibo `CONFIRMED` | `queue` (fila) | mostrar «Confirmado», reconciliar | 2xx | **corto** (propuesta 7 días, PPA) | R1 | purga explícita | — |
| **T3** Foto ya subida | `queue-photos/` | — | 2xx del servidor con id y asociación | **0** tras confirmar (borrar) | R1 | borrar | conservar solo si finalidad operativa justificada (no hay hoy) |
| **T3** Fotos de fachada descargadas | `image-cache/` (sin cifrar) | ver la parada | descarga | LRU 40 MB (hoy) **+ TTL por tiempo y cifrado/o excluir de backup** (PPA) | R1 | borrar al terminar la ruta y en logout (hoy en logout) | — |
| **T3** Archivo de importación (CSV/Excel) | cache del picker + SecureStore `SAMPLE` (ruta) | importar | selección | **borrar tras el import** | — | `forgetSampleFile` + borrar archivo | — |
| **T3** Mapa offline (packs) | almacén de MapLibre | ver mapa sin red | descarga | hasta **fin de la ruta + gracia** o N días PPA; tope 150 MB | tiles: R1 no aplica | borrar paquete | — |
| **Credenciales** Tokens | SecureStore | sesión | login | refresh ≤ 7 d (R3); borrar en logout y ante revocación | sesiones R1 | `clearSession` | — |
| **Credenciales** Llave `kobrax.db.key` | SecureStore (Keystore) | cifrar caché y cola | primer arranque | **no se borra mientras haya T2**; se rota/borra al purgar todo | — | borrar solo si T2 vacío | **hoy nunca se borra** (V) |
| Notificaciones locales | SO | recordatorio | programación | hasta su hora; cancelar al hacer logout (hoy sí) | — | cancelar/descartar | sin PII (§7) |
| Logs/errores | — | — | — | **no existen** logs locales con PII (V: 0 `console.*`); no introducir sin redactado | — | — | `last_error` puede traer texto del servidor (D) |
| Copia de seguridad de P0-A (`kobrax.db.bak`) | privado de la app | recuperar migración | antes de cada migración | hasta migración verificada + 1 arranque PPA | — | borrar | — |
| Auto Backup de Android | Google Drive | — | — | **excluir** `kobrax.db`, `-wal`, `-shm`, `queue-photos/`, `image-cache/`, SecureStore (D-18 ampliada) | — | — | — |

## 4. Alternativas para el plazo de la caché de trabajo (T1) — decide la usuaria
| Opción | Regla | A favor | En contra |
|---|---|---|---|
| **A** | «Hasta N días sin hidratar» (hoy N=7 fijo) + poda al abrir | simple; ya existe el mecanismo | N arbitrario; datos viejos si no hay señal |
| **B** (recomendada como base) | Eventos manda, tiempo respalda: borrar al **logout**, **cambio de usuario/cuenta/oficina**, **pérdida de asignación** (poda por pertenencia), **fin de ruta**, y un techo de tiempo **N** (PPA: entre 2 y 7 días; a medir con cobradores sin señal prolongada) | cada borrado tiene un motivo; minimiza datos de gente que ya no atiende | más lógica; requiere tombstones o poda al hidratar |
| **C** | Ventana = jornada (borrar al cierre del día) | mínimo dato local | rompe offline de varios días; mal para zonas sin señal |
La cifra de N **no se inventa**: se deriva de (a) cuántos días seguidos un cobrador real queda sin señal (pregunta a usuarios), (b) la ventana de sesión de refresh (7 d), (c) lo que exijan los clientes financieros.

## 5. Operaciones pendientes antiguas (T2): alerta y escalamiento, no borrado
| Antigüedad (propuesta PPA) | Qué ocurre |
|---|---|
| > 1 h con red | aviso «tienes N pendientes» y reintento manual destacado |
| > 24 h | banner persistente + insignia «Requiere tu atención» |
| > 72 h | recordatorio local cada día **sin PII** + visible para supervisor si D-15 lo permite (requiere endpoint) |
| > 7 d | queda marcada «Atención crítica»; **jamás** se elimina sola; solo se descarta con confirmación explícita que **liste** monto/cliente y quede **auditada** |
**Resolución de rechazados:** `REJECTED` no se borra hasta que el usuario lo vea y lo cierre; el rechazo por «cliente ya no asignado» conserva la **evidencia** (foto/GPS) hasta que alguien decida (no se pierde silenciosamente).
**Logout con pendientes:** hoy la cola y las fotos **sobreviven** al logout y la llave nunca se borra (V `session.ts:134`). Propuesta: aviso con 3 opciones (enviar ahora / cerrar y conservar bloqueado / descartar con confirmación). **Cambio de usuario:** las acciones de A quedan ligadas a A y **no** se muestran a B (hoy ya filtra por `user_id`, `db.ts:414-426`); se avisa «hay trabajo pendiente de otra cuenta». **Sin resolver tras N días:** escalamiento a la organización (decisión R-7).

## 6. Evidencias (fotos): del teléfono al servidor
Hoy (V): captura → `persistPhoto` copia a `queue-photos/` **sin cifrar** → sube → `deleteQueuePhoto`; el servidor calcula el hash sobre lo recibido (`uploads.service.ts`).
Propuesta: (1) **cifrar** las fotos pendientes con la misma llave en reposo (o `noBackupFilesDir` + cifrado) — **ARQ, PPA**; (2) relacionar cada foto con su `op_id`; (3) **«subida confirmada»** = 2xx con `fileId` + asociación a la visita comprobada (respuesta lo permite: **D**, verificar `uploads.controller`); (4) tras confirmar: borrar la copia local; (5) integridad: comparar el hash devuelto con un hash local solo si D-16 se reabre (hoy no se calcula en cliente); (6) fallo de subida: conservar, reintentar con backoff, alertar (§5).

## 7. Notificaciones (T3)
Hoy el recordatorio local pone «Tipo + con <nombre del cliente>» en la pantalla de bloqueo (`agenda-reminders.ts:84-88`, V). Propuesta: **sin PII por defecto** («Tienes una visita a las 3:00 pm · toca para abrir»), `lockscreenVisibility` privado en el canal, nombre solo por preferencia del usuario (D-13). Se cancelan al cerrar sesión (hoy sí). Los push del servidor: contenido a revisar (D).

## 8. Limpieza local (diseño)
| Disparador | Qué limpia | Qué **no** toca |
|---|---|---|
| Abrir app / volver a primer plano | `purgeCache` (TTL y tope), temporales vencidos, packs vencidos | T2 |
| Fin de hidratación con red | poda por pertenencia de fichas; `replaceAll` de listas | T2 |
| 404/403 de una entidad | `removeOne` de su ficha y coordenadas | su acción pendiente (T2) |
| Fin de ruta | paradas/coordenadas del día, packs de esa ruta tras gracia | T2 |
| Logout (cuenta que continúa) | tokens, caché T1, image-cache, borradores, avisos locales | T2 (con aviso) |
| Cambio de usuario/cuenta | caché T1 (hoy ya, `auth-service.ts:225-232`) | T2 del usuario anterior (ligado a su `user_id`) |
| **Cambio de oficina** (misma cuenta) | **hoy no limpia** (V): proponer poda inmediata de lo fuera de alcance | T2 |
| Retiro de asignación | poda al hidratar (arriba) | T2 |
| Eliminación de cuenta | **todo**, incluida T2 **tras advertir** (enviar primero), base, fotos, llave, backups locales | — |
| Revocación de acceso (sesión revocada, cobrador desactivado) | T1 y llave tras vaciar/poner en cuarentena T2 (D: la API debe distinguir «revocada» de «vencida») | T2 en cuarentena cifrada hasta resolver |
**Recuperación si la limpieza se interrumpe:** diario de limpieza en `meta` (idempotente: re-ejecutar es seguro); nunca borrar la llave antes de vaciar T2; mismo marco de P0-A (respaldo, modo seguro).

## 9. Pérdida del dispositivo, revocación y eliminaciones sincronizadas
- **Servidor primero:** revocar sesiones/refresh y push token; el teléfono desconectado **no recibe** ninguna orden (**no hay borrado remoto garantizado**; no se promete). La mitigación es de **diseño**: poco dato local (Tipo 1 acotado), cifrado con llave en Keystore, ventana offline corta (8 h/2 h, aplicada solo por la app: un atacante con root puede alargarla, D), y bloqueo biométrico del acceso a la app.
- **Debilidades verificadas hoy:** la llave de cifrado se lee sin biometría tras desbloquear el teléfono (`requireAuthentication` ausente); fotos y archivos en claro; sin `FLAG_SECURE`.
- **Rehidratación de datos eliminados/sin derecho:** (1) sin tombstones ni `since` en la API (V); (2) el reemplazo total de listas (V) evita rehidratar lo ya no asignado; (3) fichas se podan por pertenencia; (4) **eliminaciones por derechos de titulares (ERASURE)** requieren mecanismo explícito: **410/404 sobre la entidad + marca `erasedAt`** o endpoint `GET /sync/revocations?since=` (**cambio de API**, decisión D-S5). Un dispositivo offline restaura nada porque no puede pedirlo; al reconectar, el servidor decide.
- **Cambio de rol/oficina/tenant offline:** el `me()` de la siguiente conexión trae permisos nuevos (`AUTHZ_STALE`); la caché de otra oficina se poda al detectar el cambio.

## 10. Gestión visible del almacenamiento (pedido de la usuaria)
Pantalla futura «Más › Almacenamiento»: tamaño de **datos sincronizados**, **archivos pendientes**, **mapas descargados** (cada uno con botón «Liberar» **solo** para T1/T3), última sincronización, pendientes sin confirmar. **No** ofrece borrar T2 sin el flujo de §5. Se clasifica **nueva funcionalidad** y entra en la fase de seguridad (S-3).

## 11. Preguntas abiertas (a decidir con la usuaria)
N de la caché (§4) · umbrales de alerta (§5) · si el logout conserva o borra T2 por defecto · cifrar fotos pendientes · TTL de recibos · mecanismo de eliminación sincronizada (D-S5) · qué exigen las entidades financieras (R1 y conservación local).
