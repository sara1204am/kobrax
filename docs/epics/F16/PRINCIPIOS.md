# F16 · PRINCIPIOS DE PRODUCTO (prevalecen sobre cualquier lectura anterior)

> Revisión 2026-11-18. Si `ROADMAP.md`, `METODO-POR-MODULO.md`, `RULES.md` o `apps/mobile/CLAUDE.md` dicen algo distinto, **manda este archivo** hasta que esos documentos se corrijan (tarea T-DOC-1, **hecha 2026-11-18** para `apps/mobile/CLAUDE.md` y `CLAUDE.md` raíz).
> Evidencia: `DISCOVERY-G1.md`. Estados de certeza: VERIFICADA · INFERIDA · DESCONOCIDA.

---

## Principio 1 · Online y offline son experiencias de primer nivel

### 1.1 Qué dice el código hoy (VERIFICADA)
La regla escrita («toda acción se guarda PRIMERO en la cola», `METODO-POR-MODULO.md §1.4`, `apps/mobile/CLAUDE.md:44-52`) **no es lo que hace la app**. La app ya hace «**directo primero; cola solo si no hay red**»:

| Acción | Dónde | Comportamiento real |
|---|---|---|
| Visita, cobro, foto, promesa | `app/rutas/resultado.tsx:156-245` | llama a la API (timeout 15 s); encola solo ante `offline` |
| Iniciar / cerrar / cancelar ruta | `preview.tsx:71-75`, `resumen.tsx:55-69`, `route-cancel.ts:214-220` | igual |
| Gestión de agenda | `agenda-register.tsx:100-125` | igual |
| Borrador de ruta | `route-draft.ts` | único flujo «local primero» real |

Conclusión: **la regla escrita estaba desactualizada y el código ya está más cerca del Principio 1 que el documento.** Lo que falta no es «apagar la cola online», es cerrar los huecos de ese modelo.

### 1.2 Huecos del modelo actual (todos VERIFICADA salvo indicación)
| # | Hueco | Evidencia | Consecuencia |
|---|---|---|---|
| H-1 | Si la app muere (o el sistema la mata) **entre** el envío y la respuesta, no queda registro local | `resultado.tsx:156-176`: la cola se escribe después del fallo | Cobro o visita perdidos sin aviso |
| H-2 | `unauthenticated` **no se encola** en visita, agenda y `preview.tsx` | `resultado.tsx:177-180`, `agenda-register.tsx:127-131`, `preview.tsx:71-79` (solo `offline`); `resumen.tsx:57` sí lo cubre | Se pide al cobrador reintentar a mano; en `preview` la ruta queda `PLANNED` en servidor y la app avanza igual |
| H-3 | «Online» = NetInfo optimista (`store/net.ts:17,28-32`), sin sondeo de la API; el endpoint `GET /health/live` existe y el móvil no lo usa | grep `health` en `apps/mobile`: 0 | Wi-Fi sin salida o API caída se confunden con red buena; cada acción espera 15 s |
| H-4 | Timeout 15 s (JSON) / 60 s (subidas) bloquea la UI | `api.ts:42,67` | Mala experiencia en señal intermitente |
| H-5 | No existe estado «confirmado»; solo «en espera / N intentos / rechazado / no soportado» | `pendientes.tsx`, `db.ts:488` | El cobrador no distingue «guardado local» de «el servidor lo aceptó» |
| H-6 | Una acción directa puede **adelantarse** a otra pendiente de la misma entidad | arquitectura (INFERIDA) | Orden roto: p. ej. cerrar ruta antes de que suba la visita |
| H-7 | Todo 4xx (salvo 408/429/426) es rechazo definitivo; 409 y 422 no tienen tratamiento genérico | `queue.ts:730-732`, `rejection.ts:318-336` | Conflictos reales se presentan con el texto crudo del servidor |
| H-8 | `401 AUTHZ_STALE` que persiste tras refrescar **limpia la sesión** (`api-client.ts:77`) | VERIFICADA el código; **DESCONOCIDA** qué pasa con la cola al volver a entrar (la cola es por `user_id` y solo se borra en `db.ts:203`) | Posible cola «huérfana» tras relogin; se verifica en P2 |
| H-9 | Sin sincronización incremental en la API (no hay `since`/ETag/`rev` en rutas) | grep en `apps/api/src` | Cambios de la web llegan solo por refetch al enfocar; ver §Rutas |

### 1.3 Modelo: «Diario previo + envío directo + cola de respaldo» (D+R) — **aprobado en concepto (2026-11-18)**
> Diseño técnico completo (esquema, estados, recuperación, idempotencia, sesión, pruebas): **`DISENO-DR.md`**. G2 sin autorizar.
**No elimina la regla de la cola; la separa en dos cosas** que hoy están mezcladas:
1. **Persistir la intención** (siempre, ~ms, local) → garantía de no perder nada.
2. **Entregarla** (directo si la API responde; diferido si no) → experiencia fluida.

```
commit(accion):
  1. id y idempotency-key del CLIENTE (siempre, antes de todo)
  2. escribir fila en la cola con estado SENDING            ← diario previo (H-1)
  3. pintar la UI como LOCAL de inmediato (optimista)
  4. si la entidad ya tiene filas pendientes  → no adelantarse: queda PENDING y drena en orden (H-6)
  5. si alcanzable(API)                       → enviar ya (presupuesto 6–8 s; propuesta, calibrar)
        2xx  → CONFIRMED (borrar fila; dejar recibo breve)
        4xx de negocio → REJECTED explicado (no reintenta)
        401  → NEEDS_AUTH (se conserva; reanuda tras login/refresh)  (H-2, H-8)
        red / timeout / 5xx → PENDING (reintento; resultado desconocido, seguro por idempotencia)
  6. si no alcanzable → PENDING (se entrega al recuperar la API)
```
Estados visibles al cobrador (nuevo vocabulario único, mismos textos que en `pendientes.tsx`): **Guardado en el teléfono · Enviando · Pendiente de enviar · Confirmado · Rechazado (con qué hacer) · Requiere tu atención (sesión / actualizar app)**.

**Por qué no «ejecución directa sin cola» a secas:** perdería H-1 (el cobro de la puerta del deudor es lo peor que se puede perder). **Por qué no «cola primero y esperar al drenaje»:** añade latencia donde hay red y oculta errores del servidor. D+R pide solo una escritura local extra (milisegundos) a cambio de cerrar H-1 y H-2.
Acciones triviales y de valor fijo (p. ej. `notification.read`) pueden saltarse el diario (`durability: 'none'`); es una propiedad por tipo de acción en el registro de acciones de `queue.ts`.

### 1.4 «Alcanzable» no es «hay Wi-Fi» (INFERIDA como diseño; a decidir en P2)
Tres capas independientes y un resultado único:
| Capa | Fuente | Hoy |
|---|---|---|
| Red del dispositivo | NetInfo | existe (`store/net.ts`) |
| API alcanzable | último éxito reciente + sondeo `GET /health/live` (público, ya existe) con timeout corto, solo cuando NetInfo dice «sí» pero el último intento falló | **no existe** |
| Sesión válida | token + `refresh` + ventana offline por rol (`session.ts:39-75`) | existe |

Estado derivado: `ONLINE` · `DEGRADADO` (latencia alta) · `API_NO_ALCANZABLE` · `SESIÓN_VENCIDA`. Reglas: sesión vencida **no es** offline (no se pierde nada: se conserva y se pide entrar); `426` = actualizar app (ya existe, `queue.ts:704`).

### 1.5 Concurrencia, conflictos e idempotencia
- **El servidor manda.** No hay last-write-wins real (`sync.service.ts`); los conflictos son rechazos explicados. Se mantiene.
- **Idempotencia obligatoria en todo POST de campo.** Con `id` de cliente ya: visita, cliente, crédito, agenda, gestión de mora, nota, pedidos de cambio, pago (`Idempotency-Key`). **Sin idempotencia (requiere trabajo de API o alta con búsqueda previa):** `POST /payment-requests`, `postpone` relativo, `POST /routes/:id/stops` (devuelve 422 `ROUTE_STOP_DUPLICATE`), altas de teléfono/dirección (hoy resueltas con búsqueda previa, `queue.ts:636-679`).
- **Rutas sin versión** (`PATCH /routes/:id` usa compare-and-swap por estado → 409 `ROUTE_STATE_CHANGED`, `routes.service.ts:839`): un cambio de supervisor se detecta solo como 409/404/422. Decisión pendiente D-14: pedir a la API un `rev`/`updatedAt` aditivo en rutas y paradas (cambio de API, no de móvil).
- **Dos pestañas de verdad:** a) *servidor ganó* (409/422/404 → mensaje con la acción a tomar), b) *conservar localmente* (fotos, evidencia GPS), c) *duplicado imposible* (ids).

### 1.6 Lo que hay que poder demostrar
Ver `METODO-POR-MODULO.md §6` (matriz de verificación: online, offline, transición en mitad de una operación, app muerta a media operación, sesión vencida, concurrencia web, actualización con cola pendiente).

---

## Principio 2 · Rutas es uno de los ejes del móvil

**Web = planificación, configuración, supervisión. Móvil = ejecución, navegación y seguimiento en campo.** No se adapta la pantalla web: se diseña el flujo de la jornada.

Matiz verificado: el móvil **ya** deja al cobrador generar, optimizar y editar **su propia** ruta (`app/rutas/crear.tsx`, `routes.service.ts:53-119`; COLLECTOR con `route:execute`). Eso se **conserva** (clasificado «existente»). Lo que sigue **exclusivo de la web** es planificar/asignar rutas **de otros** (`route:assign`/`route:write`, que el COLLECTOR no tiene) y la supervisión.

Estado real de la ejecución en campo (resumen de `DISCOVERY-G1.md §2`):
- Existe: ver ruta de hoy, progreso, siguiente parada, registrar visita (6 variantes) con GPS y foto, cobrar, promesa, iniciar/cerrar/cancelar, pedido de cancelación, cambio de dirección de parada, WhatsApp/llamar/«Ir en mapa» (intent `geo:`), historial de la parada.
- Falta o está roto: **la pestaña muestra solo la ruta de hoy**; **no hay pausa** (la API no tiene ese estado); **mapa sin tiles sin red** (el servicio de paquetes offline existe y **ninguna pantalla lo invoca**; el estilo por defecto es OSM público, prohibido para offline y producción); **sin firma** (la API acepta `SIGNATURE`); **sin reacción a cambios de la web** salvo refetch al enfocar; «cliente no encontrado» solo como `WRONG_ADDRESS`; sin tracking (tampoco lo hay en API).
- Clasificación de cada propuesta (existente / mejora / nueva / decisión pendiente) en `FICHAS-DE-FASE.md §P3`.

Prioridad: **inmediatamente después de los cimientos** (P0 datos+SDK, P1 Play, P2 motor de sync), antes que clientes, mora, pagos o notificaciones. Ver `ROADMAP.md`.

---

## Principio 3 · Agenda aprovecha el teléfono

La agenda no es un formulario web reducido. Tres capas, de menor a mayor permiso y riesgo; **cada capa se aprueba por separado** (D-12):

| Capa | Qué | Permiso Android | Estado |
|---|---|---|---|
| A. Acciones desde la gestión | llamar (`tel:`), WhatsApp con plantilla, navegar (`geo:`/`google.navigation:`), compartir, cámara | ninguno nuevo (las `<queries>` de paquetes se declaran por intent) | parcial (existe llamar, `wa.me` sin plantilla, `geo:`) |
| B. Avisos del sistema | notificación local programada con deep link a la gestión | `POST_NOTIFICATIONS` (ya) | existe (`agenda-reminders.ts`); **mejorar privacidad** (hoy el título lleva el nombre del cliente en pantalla de bloqueo, `reminders.ts:206-212`) |
| C. Calendario del teléfono | «Añadir al calendario» | **A: formulario del sistema, sin permiso** (`addEventWithForm`) · **B: `READ/WRITE_CALENDAR`** con calendario propio «Kobrax» | no existe |

**Prioridad (2026-11-18):** A (acciones directas desde la actividad) → B (avisos sin información sensible) → C-1 (exportación voluntaria por el formulario del sistema, sin permisos generales al inicio). **C-1 no es sincronización:** es una exportación de una sola vez; no hay sincronización bidireccional garantizada con este mecanismo (ver `FICHAS-DE-FASE.md §P4`). Solo C-2 (calendario propio, permisos de calendario) intenta mantener el calendario al día, y aun así en un solo sentido (Kobrax → calendario).

Reglas de C-2 (resumen; detalle en `FICHAS-DE-FASE.md §P4`): Kobrax es la fuente de verdad (sentido único Kobrax → calendario); un mapa local `agenda_item_id ↔ event_id` evita duplicados; los cambios hechos en el calendario externo **no** se importan; al abrir la app se reconcilia (evento borrado fuera → se marca «ya no está en tu calendario», no se recrea solo); permiso denegado → capa B sigue funcionando; sin internet todo funciona porque la agenda está en la caché local.
Datos sensibles: **por defecto** ni calendario ni notificaciones llevan nombre completo, teléfono, monto ni dirección; llevan «Visita 3:00 pm · toca para abrir en Kobrax». Mostrar el nombre es una preferencia del usuario (D-13). Los eventos de calendario son legibles por otras apps con permiso de calendario: se trata como superficie pública.

---

## Principio 4 · Integraciones nativas con criterio
Cada integración nativa requiere una **ficha**: valor al cobrador · permiso mínimo · consentimiento/aviso · alternativa si se deniega · comportamiento con y sin internet · qué dato sale de Kobrax y adónde · declaración en Play. Sin ficha no se agrega el permiso. No se pide `READ_CONTACTS`, `QUERY_ALL_PACKAGES`, ubicación en segundo plano ni alarmas exactas sin decisión escrita.

## Principio 5 · La API es la autoridad
El móvil no autoriza: ocultar un botón es comodidad, no seguridad. Permisos por **acción** con `Permission.*` (no strings, hoy `tabs.ts:32-38` y `session.ts:56` usan literales), mensajes claros ante 403/404/409/422, y nada de reintentos infinitos.

---

## Principio 6 · Seguridad, privacidad y ciclo de vida de los datos (2026-11-18)
**A. Privacidad desde el diseño y por defecto**: toda función justifica qué datos, por qué, quién los ve, dónde se guardan, cuánto, a quién se transmiten y cuándo se eliminan (ficha de privacidad por fase, `SECURITY-PRIVACY §3`). **B. El teléfono no es el repositorio permanente**: solo cartera/ruta/agenda asignadas, acciones pendientes, evidencias sin sincronizar y cachés temporales; el servidor es la fuente autoritativa de lo confirmado. **C. No perder operaciones**: las limpiezas, TTL, logout, cambio de oficina y actualizaciones **nunca** borran T2 (`DATA-RETENTION`). **D. Seguridad transversal**: cada fase hereda los controles; la fase formal es P1 (A–D).
**Tres clases de conservación** (no se confunden con la vigencia de sesión ni con la ventana offline): **T1 caché de trabajo** (mientras sea necesaria, re-descargable) · **T2 operativos pendientes** (sin TTL de borrado; requieren confirmación o resolución) · **T3 confirmados y temporales** (se eliminan al respaldarse en el servidor). Los plazos son **PROPUESTAS PENDIENTES DE APROBACIÓN**; ninguno se fija sin revisar los contratos de las entidades financieras.
Clasificación de requisitos: OLA / PLAY / AND / REC / ARQ / PVL / PINV (`REQUISITOS-NORMATIVOS.md`). **Nada es PASS sin evidencia** (`SECURITY-VERIFICATIONS.md`).
