# F16 · DATA-INVENTORY — inventario y clasificación de datos, flujos y terceros

> 2026-11-18 · Solo lectura del código; sin ejecutar nada. Certeza: **V** leído en código · **I** inferido · **D** desconocido. Bases legales, roles y excepciones son **PVL** (validar con abogado, `REQUISITOS-NORMATIVOS.md`). Retención y eliminación: ver `DATA-RETENTION.md` (móvil) y la columna «Servidor». Evidencia detallada en `DISCOVERY-G1.md §10`.

## 0. Campos comunes a todas las filas (los 18 pedidos, no repetidos fila a fila)
**Titular:** el cliente deudor/garante/familiar (**tercero respecto de Kobrax**), el cobrador/usuario, el administrador de la organización. **Responsable/encargado (PVL):** datos de deudores y créditos → la **organización cliente es responsable**, Kobrax **encargado** (DPA `/dpa`); datos de cuentas de usuario, sesiones, auditoría de plataforma y soporte → Kobrax **responsable**. **Sensibilidad:** *Alta* = financiero + identidad + ubicación exacta; *Media* = contacto; *Baja* = catálogos. **Base legal:** ejecución de contrato / obligación legal / interés legítimo del cliente; **consentimiento solo** para lo opcional (marketing, analítica); no se usa consentimiento indiscriminado (Art. 6, `REQUISITOS G-03`). **Excepciones de conservación:** obligaciones contables/regulatorias del cliente y de ASFI para entidades reguladas (**PINV**: sin leer los contratos).

## 1. Inventario por tipo de dato
| Dato | Origen → Destino | Tabla / entidad (servidor) | Endpoint principal | En el móvil (ubicación · cifrado) | Terceros | Retención servidor hoy | Eliminación real hoy | Cert. |
|---|---|---|---|---|---|---|---|---|
| **Identidad del deudor** (nombre, razón social, género) | web/import/móvil → API | `clients` (`schema.prisma:882`) | `/clients*` | `cache` `client` · cifrado `enc1` (XChaCha20) | — | indefinida | soft delete `deletedAt`; **sin purga** | V |
| **Documento de identidad / NIT** | alta → API | `clients.national_id`, `tax_id` (AES-256-GCM) + `national_id_hash` (índice ciego) | `/clients*` | en ficha del caché; `PII_MOBILE_MASK=off` por defecto (V) | — | indefinida | ídem | V |
| **Contacto** (teléfono, correo, WhatsApp) | alta → API | `client_contacts` (cifrado `value`) | `/clients/:id/contacts` | `client.context` · cifrado; sale a `tel:`/`wa.me` | WhatsApp/telefonía del SO (el usuario inicia) | indefinida; **sin `deletedAt`** | sin eliminación | V |
| **Dirección y coordenadas del cliente** | alta → API | `client_locations` (`address` cifrado; **lat/long en claro**) | `/clients/:id/locations` | `client.context`, ruta, **packs de mapa** (sin PII propia) | tiles OSM (IP/zona) | indefinida; sin `deletedAt` | sin eliminación | V |
| **Garantes, familiares, bienes, adjuntos** | alta → API | `client_relations`, `credit_guarantors`, `collaterals`, `client_attachments` | `/clients/...` | no se confirmó qué baja el móvil | — | indefinida | — | I |
| **Créditos, cuotas, mora, saldos** | API | `credits`, `credit_installments`, `arrears` | `/credits*`, `/mora*` | `portfolio`, `mora.*`, `credit` · cifrado; **cartera completa** | — | indefinida | `credits` soft delete | V |
| **Pagos y comprobantes** | móvil/web → API | `payments` (inmutable), `payment_requests`, `receipt_url/hash` | `/payments*`, `/payment-requests` | cola (T2) hasta confirmar; `payment` en caché | — | indefinida; `payments` no se borra | **no hay borrado** (inmutable) | V |
| **Historial de cobranza** (gestiones, notas libres, promesas) | móvil/web → API | `credit_activities`, `credit_notes` | `/mora/:id/activities` | `mora.notes`, `mora.promises` | — | indefinida | notas soft delete | V |
| **Ubicación del cobrador** (GPS de visita) | móvil → API | `field_visits.lat/long`, `field_evidences.lat/long` | `/visits` | **solo en cola/visita**; no hay tracking continuo (D-11) | — | indefinida | `field_evidences`: `UPDATE/DELETE` revocados (`rls/005c`) | V |
| **Fotografías de evidencia / fachada** | móvil → API | `field_evidences.file_url/file_hash`, `files`, `file_owners` | `/uploads`, `/files/:id/link` | `queue-photos/` y `image-cache/` · **SIN cifrar** | — | **disco local de la API** (`UPLOADS_DIR`), **sin S3/R2**, sin cifrado en reposo, **sin copia de respaldo** (V) | job `files-cleanup` solo borra huérfanos (24 h → 7 d); retención de fotos **solo simulada** (`retention.service.ts`) | V |
| **Firmas** | — | la API acepta `SIGNATURE`; el móvil no las captura | `/uploads` | no aplica | — | — | — | V |
| **Agenda** (tareas, observaciones) | móvil/web → API | `agenda_items` | `/agenda*` | `agenda*` · cifrado; avisos locales **con nombre del cliente** | — | indefinida | soft delete | V |
| **Notificaciones** (título/cuerpo) | API → móvil | `notifications` | `/notifications*` | `cache` | **Google FCM** (token + título/cuerpo) | indefinida; sin `deletedAt` | sin purga | V (texto: I) |
| **Credenciales de usuario** | usuario → API | `users` (bcrypt, `mfaSecret` cifrado), `profiles` (documento, teléfono) | `/auth/*` | tokens en SecureStore (Keystore); `kobrax.db.key` | — | `users.deletedAt` | soft | V |
| **Sesiones y dispositivos** (IP, SO, ciudad) | API | `user_sessions`, `refresh_tokens` (hash), `device_push_tokens` | `/auth/sessions`, `/notifications/devices` | `push.installationId` | FCM | sin purga | `DELETE /auth/sessions*`; denylist Redis 7 d | V |
| **Auditoría** | API | `audit_logs` (antes/después redactados; `ip`, `user_agent`; **`email`/`firstName`/`lastName` NO redactados**) | — | no aplica | — | append-only, **sin retención** | no se puede borrar (REVOKE) | V |
| **Aceptaciones y consentimientos** | usuario → API | `user_legal_acceptances`, `consent_records` (IP, UA, appVersion) | `/legal/*` | — | — | **para siempre** (`INFORME-CUMPLIMIENTO:35`) | — | V |
| **Solicitudes de derechos** | titular/usuario → API | `privacy_requests`, `privacy_request_events` | `/privacy/*`, `/public/reports` | — | Gmail SMTP (avisos) | indefinida | **tickets manuales; no ejecutan nada** | V |
| **Importaciones** | web/móvil → API | `client_import_runs/items` (before/after) | `/import*` | archivo de muestra en cache del SO + ruta en SecureStore | — | I | I | I |
| **Analítica/IA** | — | módulo interno `analytics`; **sin proveedor de IA ni analytics externos** (grep) | `/analytics/*` | no se consume | — | — | — | V (ausencia) |
| **Logs** | API / móvil | Nest Logger sin redacción; **móvil: 0 `console.*`** | — | sin logs; `last_error` en `queue` (texto del servidor, en claro) | — | no definida | — | V; `MailService` sin SMTP **loguea el cuerpo del correo** (enlaces de reset) |
| **Copias de seguridad** | servidor | `pg_dump|gzip` en `BACKUP_DIR`, poda 14 d; **sin cifrar, mismo disco, no cubre archivos subidos, programación no verificada, sin prueba de restauración** | — | Auto Backup de Android **activo** (`allowBackup="true"`, V) y **sin exclusiones** | — | 14 d | — | V / D |

## 2. Flujos relevantes de seguridad
1. **Hidratación:** el móvil baja la **cartera completa** del cobrador (todos sus créditos) + fichas de hasta 150 clientes (`hydrate.ts:37,139`); sin delta (`replaceAll`). Es más de lo necesario para «la jornada» → ver `DATA-RETENTION §3/§4` y decisión D-S2.
2. **Escritura:** envío directo o cola cifrada; archivos por `/uploads` (8 MB, JPEG/PNG/WebP, firma de contenido, SHA-256 del buffer **recibido**).
3. **Lectura de archivos:** enlaces HMAC de 5 min que sirve la API (no hay bucket público) (V).
4. **Salida a terceros:** §3.

## 3. Terceros y subencargados (inventario)
| Tercero | Qué recibe | Finalidad | Rol (PVL) | Declarar en Data safety | Cert. |
|---|---|---|---|---|---|
| **Gmail SMTP** (nodemailer) | correo, asunto y cuerpo (enlaces de reset, invitaciones, avisos de reportes) | notificaciones transaccionales | subencargado de Kobrax | Sí (correo, ids) — del lado servidor; **no es dato del SDK móvil** | V |
| **Google FCM** (HTTP v1) | token, título/cuerpo del push, `data` | notificaciones push | subencargado | **Sí** (identificadores, contenido); lo transmite el SDK/servidor | V (texto I) |
| **OpenStreetMap tiles** (web y móvil) | IP + zona vista | mapa | tercero | **Sí** (ubicación aproximada/IP vía SDK de mapa) | V |
| **ArcGIS imagery** (web) | IP + tiles | satelital | tercero | solo web | V |
| **Google Fonts** (web) | IP del navegador | tipografía | tercero | solo web (Política de privacidad web) | V |
| OSRM | autohospedado; el móvil no lo llama | optimizar rutas | — | no | V |
| GeoIP | local (`geoip-lite`) | ciudad/país de sesión | — | no | V |
| Expo / EAS | servicios de build/push **D**: no se confirmó si hay Expo Push o FCM directo | — | — | **D** | I |
| Sentry/analytics/IA/WhatsApp API/S3/R2 | **no encontrados** (grep sobre `package.json` y código) | — | — | — | V (ausencia) |
| GitHub | espejo del repo (`mirror-backup.yml`) | — | — | no es dato de usuarios | V |
**Para Data safety:** el formulario debe incluir lo que el móvil **transmite** (identificadores de cuenta, ubicación precisa en visitas, fotos, información financiera, contactos de clientes, token de push, IP vía mapas) y declarar «cifrado en tránsito» solo si **todo** (incluido el SDK de mapas con OSM/estilo propio y el pinning solo en el dominio de la API) va cifrado — **D**: el pinning solo cubre la API (V).

## 4. Brechas de gobierno de datos (resumen; detalle y prioridad en `SECURITY-PRIVACY.md`)
Sin purga ni anonimización · retención de fotos simulada · fotos y backups sin cifrar y en el mismo disco · sin DPA/acuerdos de transferencia verificados · llave de cifrado de aplicación única sin rotación · auditoría sin retención y sin redactar email/nombres · `SCOPE_RLS_MODE` y `PII_MOBILE_MASK` en `off` por defecto (prod: D).
