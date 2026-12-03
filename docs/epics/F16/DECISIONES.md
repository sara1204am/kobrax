# F16 · DECISIONES — lo que realmente requiere tu aprobación

> 2026-11-18 (v3). Única lista viva de decisiones. Si otro documento menciona una decisión, **manda este**. Gates G2, G3 y G4 **siguen sin autorizar**.

## A. Ya cerradas por tu mensaje del 2026-11-18 (se aplican, no se vuelven a preguntar)
| Tema | Resultado |
|---|---|
| Tres principios | Se mantienen |
| D-8 · modelo D+R | **Aprobado el modelo conceptual.** El diseño técnico (`DISENO-DR.md`) se valida en G2/G4 |
| P0-A | **Precede a cualquier salto de SDK**; protege **todos** los datos operativos (no solo la cola) |
| Separación P0-A / P0-B / P0-C | P0-A **no** depende de decisiones de publicación (D-1, D-2, D-4, D-5, D-6) |
| D-11 · tracking GPS continuo | **No se implementa** |
| D-12 · agenda | Se conservan las 3 capas; orden: acciones → avisos sin PII → exportación voluntaria por formulario del sistema, **sin permisos generales** al inicio |
| D-16 · hash de evidencia | **Autoritativo = servidor.** El móvil no lo calcula (ver `RULES`, `CLAUDE.md`) |
| P3 | Sigue como primera fase funcional; incluye versionado de rutas, cambios web durante ruta activa, «cliente no encontrado», pausa y estrategia de evidencias |
| D-3 · destino de SDK | **No aprobada** (ver B) |
| D-7 · autoalojar mapas | **No aprobada** (ver B) |
| T-DOC-1 | Ordenada y hecha (`apps/mobile/CLAUDE.md`, `CLAUDE.md` raíz) |

## B. Decisiones que necesito de ti, **en el orden en que se necesitan**
### Para abrir P0-A (solo estas dos; ambas con recomendación)
| ID | Pregunta | Recomendación | Si dices «no» |
|---|---|---|---|
| **D-17** — **RESUELTA: SÍ (2026-11-18, usuaria; solo afecta al SQLite del móvil, no a web/API)** | ¿La migración 4 de P0-A añade ya las columnas del outbox (`op_id`, `state`, `entity_key`, `seq`, `payload_version`…), sin cambiar comportamiento? | **Sí** (opción 1 de `DISENO-DR §11`): la primera migración real prueba el framework con datos reales y evita un cambio de esquema tras los saltos de SDK | P0-A solo trae el framework; las columnas llegan en P2 |
| **D-18** (ampliada) — **RESUELTA: SÍ (2026-11-18, usuaria)** | ¿Excluir de **todo** respaldo del sistema (nube **y** transferencia dispositivo-a-dispositivo) la base, `-wal`, `-shm`, `queue-photos/`, `image-cache/`, el respaldo de migración y SecureStore? Con target 36 se hace con `dataExtractionRules` + `fullBackupContent`; **`allowBackup=false` solo puede no bastar** en algunos fabricantes (Android Developers, comprobado hoy) | **Sí.** Auto Backup está activo por defecto (V) y restaurar sin la llave deja filas ilegibles; además es una copia de datos personales fuera de nuestro control | Se mantiene el valor por defecto (la base y las fotos se respaldan en Google Drive del usuario) |
Con D-17 y D-18, más tu orden, queda el **G4 de P0-A** (autorizar el plan `plans/P0-A-…`). **No necesita** D-1…D-6 ni D-3.

### Para abrir P0-B (SDK) — D-3 RESUELTA; falta G4 de P0-A y luego de P0-B
**Orden aprobado:** P0-A → SDK 51→54 (sin funcionalidades nuevas; AAB interno solo prueba técnica) → Nueva Arq. en 54 (MapLibre v11, FlashList 2, Reanimated 4) → 54→58 (una rama por salto; 58 se revalida; revisar Node/CI/EAS antes) → P2 → P3. Condiciones completas: `ROADMAP §2`.
| ID | Pregunta | Recomendación |
|---|---|---|
| **D-3** — **RESUELTA: A con ajustes (2026-11-18, usuaria)** | Destino de SDK (`COMPARATIVA-SDK.md`) | **A:** 51→52→53→54 (arq. vieja) → publicar interna → **Nueva Arq. en 54** → P2 → 55→58 **antes de P3** (revalidar el destino al abrir esa fase). **54 es transición, no destino.** Alternativas B/C/D con su costo en el documento |
| **D-20** | API 37 | **Dato de la usuaria: exigido a partir de agosto de 2027.** No lo he verificado: se confirma en Play Console al abrir P0-B y se planifica la subida tras SDK 58 |

### Para abrir P0-C (build y publicación) — no bloquean P0-A ni P0-B
| ID | Pregunta | Nota |
|---|---|---|
| D-1 | ¿Cuenta de Play **personal u organización**? | Si es personal: 12 testers × 14 días antes de producción |
| D-2 | `applicationId` definitivo (hoy `demo.kobrax.mobile`), nombre, ícono | **Permanente** al publicar |
| D-4 | ¿EAS Build o build local? | |
| D-5 | Firma: Play App Signing y custodia de la llave de subida | |
| D-6 | Privacidad: formulario «Seguridad de los datos» y política | Se completa en P1 |

### Para abrir P2 (motor D+R)
| ID | Pregunta | Recomendación |
|---|---|---|
| G2 | Autorizar la arquitectura D+R (`DISENO-DR.md`) | tras tu revisión |
| R-4 | Pedir a la API un `id` de cliente en `POST /payment-requests` (idempotencia) | Sí (aditivo) |
| D-21 | Pedir a la API verificar/ampliar cuánto tiempo recuerda una `Idempotency-Key` (debe cubrir días de offline) | Verificarlo primero (**D**) |

### Para abrir P3 (rutas)
| ID | Pregunta | Recomendación |
|---|---|---|
| **D-19** | Autorizar la **prueba de mapas con una ruta real** (`COMPARATIVA-MAPAS §5`) y darme una ruta (puede ir anonimizada) y las ciudades | Sí, antes de decidir D-7 |
| D-7 | Autoalojar vs proveedor con offline explícito | **No decidir hasta la prueba.** Mientras tanto: modo «sin teselas» siempre disponible |
| D-14 | Pedir a la API `rev`/`updatedAt` aditivo en rutas y paradas (versionado) | Sí |
| D-9 | **Pausa de ruta**: ¿(a) solo local, reanudable, sin estado nuevo en la API, o (b) campo aditivo `pausedAt`/evento en la API para que el supervisor la vea? | (a) al inicio; (b) si el supervisor la necesita (D-15) |
| D-10 | Firma del deudor (la API acepta `SIGNATURE`; el móvil no) | Solo si un cliente/banco la exige |

### Para abrir P4 (agenda)
| ID | Pregunta | Recomendación |
|---|---|---|
| D-13 | Nombre del cliente en notificaciones/calendario | **Oculto por defecto**; preferencia del usuario |
| D-12b | ¿Se llega a la capa C-2 (calendario propio con `READ/WRITE_CALENDAR`)? | **Solo tras uso real de C-1** y verificar la política de Play (**D**) |

### Seguridad, privacidad y ciclo de vida (fase P1; cada una indica cuándo hace falta)
| ID | Pregunta | Recomendación | Hace falta para |
|---|---|---|---|
| **D-S1** | ~~Autorizar P1-A ya~~ **RESUELTA 2026-11-18 por la usuaria: P1-A (trabajo con abogado) se hace AL FINAL; para el MVP los textos legales y políticas quedan en BORRADOR.** Las demás decisiones se toman una a una | Aplicada | P1-A al cierre del MVP. **Consecuencia:** hasta entonces no se fija ningún plazo de retención definitivo ni se declara cumplimiento; los textos con `[PENDIENTE DE CONFIRMACIÓN LEGAL]` **no pueden ir a Play** en pista cerrada/abierta/producción (la interna sí, está exenta de Data safety) |
| **D-S2** | **Plazo N de la caché de trabajo** y umbrales de alerta de pendientes (`DATA-RETENTION §4–§5`) | Opción B (eventos + techo de tiempo); N entre 2 y 7 días **a medir** con cobradores sin señal; umbrales 1 h / 24 h / 72 h / 7 d | P2 / P1-B |
| **D-S3** | **Logout con operaciones pendientes:** ¿avisar y ofrecer «enviar ahora / cerrar y conservar bloqueado / descartar con confirmación»? | Sí | P2 |
| **D-S4** | **Protección de pantalla** (`FLAG_SECURE`/blur en recientes): ¿en toda la app o en pantallas sensibles?; **fotos pendientes cifradas**; **llave de BD con biometría** (costo de UX) | Sí a las tres; `FLAG_SECURE` en pantallas con datos de deudores | P1-B |
| **D-S5** | **Sincronizar eliminaciones y revocaciones** (cambio de API): 404/410 con marca `erasedAt` o endpoint `GET /sync/revocations?since=`; distinguir sesión «revocada» de «vencida» | Sí (aditivo) | P1-D / P2 |
| **D-S6** | **Qué hace «eliminar cuenta/datos» con lo inmutable** (`payments`, `field_evidences`, auditoría): ¿anonimizar identificadores y conservar el hecho financiero? Plazos de conservación legal | **Decide el abogado con tu aprobación**; no se borra nada sin base legal | P1-D (bloquea producción) |
| **D-S7** | Autorizar **P1-D** (cambios en `apps/api`/`apps/web`: ejecución de derechos, exportación, SLA, retención, redacción de PII, no loguear correos) | Sí, como fase aparte con su G4 | P1-C / producción |
| **D-S8** | **Almacenamiento de archivos:** hoy disco local de la API, sin cifrar ni respaldo. ¿Migrar a almacenamiento de objetos cifrado con respaldo (S3/R2 u otro) antes de producción? | Sí | P1-D / Data safety |
| **D-S9** | Alcance de **MASVS-RESILIENCE** (root, integridad, ofuscación) | No imponer ahora; decidir según lo que pidan los clientes financieros | P11 / contratos |
**Obligaciones que no son decisión tuya** (se informan): eliminar cuenta que **elimine** (Play); responder derechos en 1 mes (GDPR, si aplica); notificar brechas ≤ 72 h (GDPR, si aplica). Cuáles aplican a Kobrax lo determina D-S1.

### Para P5+ (más adelante)
R-1 (orden P5–P7) · R-2 (rastro de WhatsApp) · R-3 (bloqueo por términos) · R-5 (congelar gestión) · R-6 (versión mínima para `PII_MOBILE_MASK`) · D-15 (¿el supervisor usa el móvil?).

## C. Lo que **yo** resuelvo (no te lo pregunto; te lo informo)
Nombres de archivos, estructura de pruebas, orden interno de commits, valores de calibración (presupuesto de envío, backoff) — se proponen, se miden en teléfono y los validas con el resultado.

## D-22 · React 19 y la web (P0-B)
**APROBADA 2026-12-03 (usuaria): «Subir la web»** — Next 15 + React 19. Alternativas descartadas: aislar las dependencias del móvil; parar en SDK 52.

## D-23 · Alinear colores de web y app (APROBADA 2026-12-03)
Observación de la usuaria (2026-12-03): los formularios del móvil usan mucho morado y la web casi todo azul. Origen: `COLORS.purple` (`apps/mobile/src/theme.ts:11`) en chips, interruptores, enlaces y acordeones. **Decisión de la usuaria: «hazlo aparte, pero que quede registrado: hay que alinear web y app».** Cambio propio, fuera de P0-B (después de ella); no se limita al morado: se comparan los colores de ambas. Excepción aprobada a `RULES F16-A` (tokens). Aún sin plan.
