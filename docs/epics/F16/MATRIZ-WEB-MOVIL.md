# F16 · MATRIZ WEB → MÓVIL (clasificación justificada y revisable)

> Sustituye a la lista cerrada «Qué NO se porta de la web» (`ROADMAP.md` antiguo §5). **No es una prohibición:** cada fila se puede reabrir con una decisión escrita (campo «Revisar si»).
> Fuente: `DISCOVERY-G1.md` §2-§6 (VERIFICADA salvo marca **I**/**D**). Rol de referencia: COLLECTOR salvo que se diga otro (el móvil también lo usan SUPERVISOR, MANAGER y ACCOUNT_ADMIN, `roles.ts:11`).

## Categorías
**MC** móvil completo · **MA** móvil adaptado (versión de campo) · **MQ** móvil de consulta (ve, no gestiona) · **IN** integración nativa · **EW** exclusivo web · **PD** pendiente de decisión.
Propuesta = **E** existente · **M** mejora · **N** nueva · **D** decisión pendiente.

## Columnas
`Necesidad/valor` = ¿la necesita el cobrador en campo y qué mejora? · `Nativa` = herramienta del teléfono aplicable · `Offline` = ¿puede funcionar sin red? (idempotencia/caché) · `API` = contratos existentes · `Perm` = permiso de la API / de Android · `Cx` = complejidad B/M/A.

## 1. Rutas y visitas
| # | Funcionalidad (origen web) | Necesidad / valor | Nativa | Offline | API | Perm | Cx | Decisión | Prop. | Justificación · Revisar si |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Ver mi ruta y paradas (`rutas`, `rutas/[id]`) | Alta: es la jornada | mapas, `tel:` | Sí (caché; solo detalle de `IN_PROGRESS` se hidrata) | `GET /routes[/:id]` | route:read | M | **MA** | M | Hoy solo «hoy» (`rutas.tsx:64-70`); ampliar a días próximos y a rutas asignadas por supervisor. |
| 2 | Planificar **mi** ruta (generar, crear, optimizar) (`rutas/planificar`) | Media: cobrador independiente | — | Borrador local sí; preview/optimizar solo online | `POST /routes[/generate]`, `/optimize` | route:execute | M | **MA** | E | Existe (`crear.tsx`). No se amplía; se endurece offline. |
| 3 | Planificar / asignar rutas **de otros**, reasignar | Nula en campo | — | — | `POST /routes` con `collectorId` | route:assign / route:write | — | **EW** | — | Gestión del supervisor. Revisar si: un supervisor móvil (rol SUPERVISOR) pide re-planificar desde la calle. |
| 4 | Iniciar / completar / cancelar ruta | Alta | — | Sí (cola `route.status`, CAS idempotente) | `PATCH /routes/:id` | route:execute | B | **MC** | E | Corregir `preview.tsx:71-79` (R-19). |
| 5 | **Pausar** ruta | Media (comida, imprevistos) | — | — | **no existe** estado | — | M | **PD** | D | D-9: requiere cambio de API (`RouteStatus`) o se resuelve sin estado (paradas pendientes + «descanso»). |
| 6 | Pedidos de cambio (`rutas/[id]`) | Media | — | Sí (id cliente) | `POST/PATCH …/change-requests` | route:execute | B | **MA** | E/D | Móvil solo `CANCEL` (`pedidos.tsx:84`); `ADD_STOP/REMOVE_STOP/REORDER` existen en cola sin UI. Decidir si se exponen. |
| 7 | Registrar visita (`record-visit-dialog`) | Alta | GPS, cámara | Sí (`visit`, id cliente) | `POST /visits`, `/visits/:id/evidence` | route:execute | M | **MC** | E | 6 variantes; añadir «cliente no encontrado» explícito (hoy `WRONG_ADDRESS`, R-7). |
| 8 | Firma del deudor | Media (comprobante de entrega) | pantalla táctil | Sí (guardar local) | `EvidenceType.SIGNATURE` existe | route:execute | M | **PD** | D | D-10; no hay UI ni dependencia (R-10). Revisar si: bancos la exigen. |
| 9 | Evidencia: foto + GPS + hash | Alta | cámara, GPS | Sí | `POST /uploads` (hash en servidor) | route:execute | M | **MC** | M | Hash es del archivo comprimido y lo calcula el servidor (R-9): documentar o calcular en cliente (T-3.4). |
| 10 | Historial de visitas de la parada | Media | — | No (solo online, a propósito) | `GET /visits` | route:read + client:contact:read | B | **MQ** | E | `field.service.ts:81-87`. Revisar si: se quiere ver sin señal (PII en caché). |
| 11 | Navegar a la parada | Alta | Google Maps / Waze / `geo:` | Abre app externa; Maps puede tener mapas offline propios | — | `<queries>` en manifiesto | B | **IN** | M | Hoy solo `geo:`; añadir `google.navigation:` con `try/catch` y URL web de respaldo. |
| 12 | Mapa de la ruta sin conexión | Alta (zonas sin señal) | MapLibre offline packs | Sí (si hay paquete) | — | — | A | **MA** | N | Servicio existe, sin UI (R-13); **bloqueado por D-7** (proveedor de tiles) y por MapLibre v11 (Nueva Arq.). |
| 13 | Tracking GPS continuo / posición del cobrador | Supervisión, no campo | GPS segundo plano | No | **no existe** | ACCESS_BACKGROUND_LOCATION + declaración Play | A | **PD** | D | D-11. **Recomendación: no.** Costo de Play, batería y privacidad; sin API ni consumidor. |
| 14 | PDF/exportar ruta | Baja | compartir | Online | `GET /routes/:id/pdf` | route:read | B | **EW** | — | Revisar si: se pide compartir resumen del día. |
| 15 | Reacción a cambios del supervisor con ruta activa | Alta | notificación | — | sin `rev` en rutas | — | M | **MA** | N/D | Refetch al enfocar + push que fuerza refetch + mensajes de 409/404/422; `rev` en API = D-14. |
| 16 | Resumen de jornada / progreso / cobrado | Media | — | Sí (local) | — | — | B | **MC** | E/M | `summarizeDay` existe; añadir indicadores (§KPIs, #44). |

## 2. Pagos
| # | Funcionalidad | Necesidad / valor | Nativa | Offline | API | Perm | Cx | Decisión | Prop. | Justificación · Revisar si |
|---|---|---|---|---|---|---|---|---|---|---|
| 17 | Registrar pago (`payment-actions`) | Alta | cámara (comprobante) | Sí (`Idempotency-Key`) | `POST /payments` | payment:write | M | **MC** | E | |
| 18 | Crear solicitud de pago (QR/enlace) (`pagos/solicitudes/nueva`) | Media | compartir, WhatsApp | **No** (DTO sin `id`) | `POST /payment-requests` | payment:write | M | **PD** | D | R-4 + cambio de API para idempotencia. Hoy QR manual (`qr-cobro.tsx`). |
| 19 | Confirmar / rechazar solicitud | Nula en campo | — | — | `…/confirm` | payment:approve | — | **EW** | — | El COLLECTOR no tiene el permiso. |
| 20 | Compartir comprobante/recibo con el deudor | Media | share sheet, WhatsApp | Sí si es local | **I**: no hay endpoint de comprobante | — | M | **PD** | D | **D** si existe PDF de recibo; N° de recibo ya se guarda. |
| 21 | Ver pagos del día | Media | — | Sí (caché `payment`) | `GET /payments` | payment:read | B | **MQ** | E | |

## 3. Agenda
| # | Funcionalidad | Necesidad / valor | Nativa | Offline | API | Perm | Cx | Decisión | Prop. | Justificación · Revisar si |
|---|---|---|---|---|---|---|---|---|---|---|
| 22 | Agenda CRUD (`agenda/*`) | Alta | — | Sí | `…/agenda` | agenda:read/write | B | **MC** | E | |
| 23 | Asignar gestión a otro | Nula en campo | — | — | `assigneeId` | agenda:assign | — | **EW** | — | Móvil solo lectura del responsable. |
| 24 | Recordatorio local | Alta | notificación del sistema | Sí | — | POST_NOTIFICATIONS | B | **IN** | M | Existe; **quitar nombre del cliente por defecto** (A-3), añadir acciones. |
| 25 | Añadir al calendario del teléfono | Media-alta | Calendario Android | Sí | — | **ninguno** (formulario) o READ/WRITE_CALENDAR | M | **IN** | N | Capa C de `PRINCIPIOS §3`; D-12. |
| 26 | Llamar / WhatsApp / navegar desde la gestión | Alta | `tel:`, `wa.me`, mapas | Abre app; WhatsApp sin red queda pendiente | — | `<queries>` | B | **IN** | M | Hoy parcial (WhatsApp sin plantilla). |
| 27 | Enlace profundo desde evento/notificación | Alta | deep link | Sí | — | — | B | **IN** | E/M | Existe para agenda (`push-target.ts`); ampliar a ruta/cliente/crédito. |
| 28 | Compartir información | Baja | share sheet | Sí | — | — | B | **IN** | N | Solo datos no sensibles; ficha previa. |
| 29 | Acceso a **contactos** del teléfono | Nula demostrada | `READ_CONTACTS` | — | — | READ_CONTACTS | — | **PD** | D | **No se agrega.** Revisar si: guardar el teléfono del deudor en la libreta con consentimiento. |

## 4. Mora, clientes y créditos
| # | Funcionalidad | Necesidad / valor | Nativa | Offline | API | Perm | Cx | Decisión | Prop. | Justificación · Revisar si |
|---|---|---|---|---|---|---|---|---|---|---|
| 30 | Ficha de mora (episodios, métricas, promesas, notas, prioridad) | Alta | — | Sí (caché + cola) | `/mora/*` | collection:read/write | M | **MC** | E | |
| 31 | Plantillas de WhatsApp (`send-whatsapp-dialog`) | Alta | `wa.me` | Gestión pendiente sin señal | `catalog:read`; `templateCode` en `/mora/:id/activities` | catalog:read | M | **MA + IN** | M | Hoy `wa.me` sin mensaje (R-6). Componente mínimo en P3, ampliación en P6. R-2. |
| 32 | Categorías de mora, reglas de prioridad | Nula | — | — | `/arrear-categories` | account | — | **EW** | — | Se lee la categoría; no se edita. |
| 33 | Acciones masivas / exportar mora | Nula | — | — | `/mora/export.*` | collection:export | — | **EW** | — | |
| 34 | Alta/edición de cliente, legajo, contactos, ubicaciones | Alta | cámara, GPS | Sí (ids) | `/clients/*` | client:create/write | M | **MC** | E | F14·F8 **sin probar en teléfono** (HANDOFF F14). |
| 35 | Oficina en el alta de cliente (F13/F14) | Alta (evita 422) | — | Sí | `GET /branches`, 422 `CLIENT_BRANCH_*` | client:create | B | **MA** | E | `office-choice.ts`. |
| 36 | `otherCredits` y duplicados enmascarados (F14) | Media | — | Sí | agregado en `GET /clients/:id` | client:read | B | **MQ** | E | |
| 37 | Crear crédito / «mi préstamo» | Media | — | Sí (`id`) | `POST /credits` | credit:create | M | **MA** | E | Avisa topes de plan sin señal (`account` cacheado). |
| 38 | Ver comprobantes y archivos con `fileId`/enlace firmado | Media | visor de imagen | Online (enlace 5 min) | `/files/:id`, `/files/:id/link` | authenticated | M | **MQ** | N | Necesario para `PII_MOBILE_MASK` (R-6 del ROADMAP). |
| 39 | Importación masiva | Baja en calle | selector de archivos | Online | `/clients/imports` | client:import | M | **PD** | D | Existe en móvil (`app/import/*`); R-5: congelar, no ampliar. |

## 5. Organización, roles, workspace, cuenta
| # | Funcionalidad | Necesidad | Decisión | Prop. | Justificación · Revisar si |
|---|---|---|---|---|---|
| 40 | Árbol de oficinas, mover, papelera (F13) | Nula | **EW** | — | Gestión. |
| 41 | Resumen por oficina (`GET /branches/:id` con `members`, `credits`, `portfolio`) | Solo supervisor/gerente; COLLECTOR sin `office:read` | **PD** | D | Revisar si: el SUPERVISOR móvil lo pide (D-15). |
| 42 | Editor de roles, comparar, soporte (F14) | Nula | **EW** | — | |
| 43 | Sesiones activas, MFA, biometría | Alta (seguridad) | **MC** | E | Existe (`cuenta/sesiones.tsx`). |
| 44 | KPIs personales (cobrado, visitas, promesas cumplidas, mora de mi cartera) | Alta (motivación y control del día) | **MQ** | **N** | API lista (`/analytics/summary`, `/collection-trend`, `/agenda-summary`, `report:read` ya en COLLECTOR; acotada a «mis créditos» **I**). Sin metas (no existen). |
| 45 | Dashboard gerencial, desempeño comparativo de cobradores | Nula en campo | **EW** | — | `/analytics/collector-performance` es de supervisión. |
| 46 | Workspace (ocultar módulos) (F15) | Respetar, no editar | **MQ** | M | `visible = plan ∧ permiso ∧ workspace`; **solo quita, nunca autoriza**; cuidado con ocultar Rutas (O-1). |
| 47 | Onboarding, guías, spotlight (F15) | Baja | **EW** | — | (D-16 de F15). Revisar si: una guía corta de «primer día del cobrador» reduce soporte. |
| 48 | Plan, facturación, catálogos, avanzado, Actividad (auditoría), Exportación | Nula | **EW** | — | |
| 49 | Metas, mensajes entre usuarios | — | fuera | — | **No existen en la API** (W-2): no se inventan. |

## 6. Legal, notificaciones, evidencias transversales
| # | Funcionalidad | Necesidad / valor | Nativa | Offline | API | Perm | Cx | Decisión | Prop. | Justificación |
|---|---|---|---|---|---|---|---|---|---|---|
| 50 | Eliminar cuenta, derechos de privacidad | **Requisito Play** | — | Online | `POST /privacy/requests` | authenticated | M | **MC** | N | P1. |
| 51 | Re-aceptar términos (`LEGAL_VERSION_STALE`) | Requisito legal | — | Aviso offline; bloqueo = R-3 | `GET /legal/me`, `POST /legal/acceptances` | authenticated | M | **MC** | N | P1. |
| 52 | Consentimientos opcionales | Media | — | Online | `PUT /legal/consents/:p` | authenticated | B | **MC** | M | Existe parcial (`legal-consents.tsx`). |
| 53 | Campana de notificaciones | Media | — | Sí (caché) | `/notifications` | authenticated | B | **MC** | E | |
| 54 | Push remoto (FCM) | Alta (cambios de ruta, promesas vencidas) | FCM, canales Android 13+ | — | `/notifications/devices` | POST_NOTIFICATIONS | M | **IN** | M | Opcional hoy (`google-services.json`). Sirve a #15. |
| 55 | Preferencias de notificación | Baja | ajustes del sistema | — | solo web | — | B | **IN** | N | Enlace a ajustes del canal del sistema; no replicar. |

## Lectura rápida (cuántas hay en cada categoría)
Filas **PD** (alimentan las decisiones de `ROADMAP.md`): #5 pausa, #8 firma, #13 tracking, #18 solicitud de pago, #20 comprobante, #29 contactos, #39 importación, #41 resumen por oficina; #6 y #15 llevan además una decisión de API (D) dentro de su categoría.

## Cómo se revisa
Cada fase (G1 de módulo) **reabre las filas de su módulo**: confirma permiso y contrato en código, actualiza «Decisión» y deja constancia en `hub/HUB.md`. Una fila pasa de EW/PD a MA/MQ solo con: necesidad del cobrador demostrada, contrato de API verificado, plan offline y decisión de la usuaria.
