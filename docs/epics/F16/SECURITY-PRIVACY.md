# F16 · SEGURIDAD, PRIVACIDAD, CUMPLIMIENTO Y CICLO DE VIDA DE DATOS (fase formal P1)

> 2026-11-18 · Documento rector de la fase. **No declara ningún PASS** (ni GDPR, ni Play, ni OWASP): todo estado «cumple» exige evidencia en `SECURITY-VERIFICATIONS.md`. Solo documentación: no se modificó código, manifiestos, dependencias ni infraestructura. Mapa de documentos: `REQUISITOS-NORMATIVOS.md` (qué exige cada fuente y de qué clase) · `DATA-INVENTORY.md` (qué datos y dónde) · `DATA-RETENTION.md` (cuánto y cómo se elimina) · `PERMISSIONS-MATRIX.md` · `SECURITY-VERIFICATIONS.md` (pruebas). Hallazgos con `archivo:línea`: `DISCOVERY-G1.md §10`.

## 1. Veredicto en tres frases
1. **La web ya tiene mucho más de lo que parecía** (aceptaciones versionadas, consentimientos, buzón de solicitudes de derechos, reporte público, `/eliminar-cuenta`), pero **nada de eso ejecuta una eliminación ni una exportación**: son tickets que una persona marca «Completada». Eso, hoy, **no cumple la política de eliminación de cuenta de Google Play** (debe eliminar también los datos asociados).
2. **El móvil protege razonablemente la cola y el caché (cifrado XChaCha20 + Keystore), pero** fotos y miniaturas van en claro, no hay `FLAG_SECURE`, el manifiesto generado trae **`allowBackup="true"` y sin `dataExtractionRules` ni `fullBackupContent`** (V: manifiesto generado con `expo prebuild`, 2026-11-18) → `kobrax.db` y `queue-photos/` entran en Auto Backup, la caché solo se poda tras hidratar, y los avisos locales muestran el nombre del deudor.
3. **El servidor guarda para siempre** (soft delete, sin purga), **sin S3/R2, sin cifrar archivos ni backups, sin retención de auditoría**, y envía datos a Gmail SMTP, FCM, OSM y Google Fonts sin DPA verificado.

## 2. La fase en el ROADMAP: P1 (ampliada) — «Seguridad, privacidad, cumplimiento y ciclo de vida de datos»
Se **amplía P1 (Cumplimiento Play y legal)** sin renumerar el resto. Cuatro sub-fases con dependencias distintas:
| Sub-fase | Qué | Código | Depende de | Cuándo |
|---|---|---|---|---|
| **P1-A Gobierno de datos** | Inventario validado, DPIA, registro de actividades (Art. 30), plantilla DPA y lista de subencargados, runbook de brechas (72 h), política de retención aprobada (con contratos de clientes financieros), criterio de Financial Declaration, textos de privacidad revisados por abogado, borrador de Data safety | **Ninguno** (documental/legal) | nada | **al cierre del MVP** (D-S1, decisión de la usuaria); hasta entonces borrador |
| **P1-B Controles técnicos del móvil** | S-1 backups excluidos *(entra en P0-A)* · S-2 `FLAG_SECURE`/privacidad en recientes · S-3 fotos pendientes cifradas + pantalla «Almacenamiento» · S-4 purga al abrir + poda por pertenencia + tombstones/`removeOne` · S-5 avisos sin PII y canal privado · S-6 política de logout con pendientes · S-7 limpieza de permisos no usados y guardia HTTPS · S-8 llave de BD protegida (decisión) | Sí (móvil) | P0-A (framework y respaldo), P2 (motor D+R, sesión) | repartido: P0-A, P2, P1-B |
| **P1-C Cumplimiento Play y cuenta en la app** | Eliminar/solicitar eliminación desde la app + enlace web; pantalla de re-aceptación; «Mi privacidad»; consentimientos; divulgación destacada previa a permisos; enlace a política dentro de la app; Data safety real; Financial Features Declaration; política de privacidad pública accesible | Sí (móvil + textos) | P0-B (target 36), P1-D (la eliminación debe **eliminar de verdad**) | antes de la **pista cerrada/abierta/producción** (la interna está exenta de Data safety) |
| **P1-D Contratos y ejecución en servidor** | Ejecutar `ERASURE`/`ACCOUNT_DELETION` (anonimizar/purgar con reglas de retención legal), exportación de datos personales, `due_at` y SLA de 1 mes, barrera API de re-aceptación, endpoint de revocaciones/tombstones, jobs de retención, archivos a almacenamiento de objetos cifrado con respaldo, redactar `email`/nombres en auditoría, no loguear cuerpos de correo | **`apps/api` y `apps/web`** (fuera de F16 móvil) | decisión de la usuaria D-S6/D-S8; abogado | **bloquea producción en Play** |
Cada sub-fase tiene su ficha de 17 secciones en `FICHAS-DE-FASE.md §P1`. **Gates G2/G3/G4 sin autorizar.**

## 3. Controles obligatorios en TODAS las fases funcionales
Toda ficha/plan de fase incluye una **«Ficha de privacidad y seguridad»** (se rechaza el plan sin ella):
1. Qué datos necesita · 2. por qué · 3. quién puede verlos (`visible = plan ∧ permiso ∧ workspace`; el móvil nunca amplía permisos) · 4. dónde se almacenan (tipo T1/T2/T3, `DATA-RETENTION §2`) · 5. cuánto · 6. a quién se transmiten (terceros, `DATA-INVENTORY §3`) · 7. cuándo y cómo se eliminan.
Además: permisos Android con ficha (`PERMISSIONS-MATRIX`); sin PII en logs, notificaciones, calendario ni portapapeles; ids de verificación `V-SEC-*` aplicables; si la fase toca datos locales, pasa por el framework de migraciones de P0-A; D+R no se compromete por limpiezas (Principio C).
| Fase | Control específico heredado |
|---|---|
| P0-A | S-1: exclusión de backups (cloud-backup **y** device-transfer, `REQUISITOS A-03/A-04`); inventario de **todo** dato operativo; sin `last_error` con PII; respaldo de migración dentro del privado, excluido de Auto Backup |
| P0-B | permisos del manifiesto generado (`aapt`); target 36/16 KB; SDK de terceros por versión; pinning bajo la nueva versión |
| P0-C | llaves fuera del repo; **pista interna exenta de Data safety, pero la cerrada no** |
| P2 | política de logout/cambio de usuario con pendientes (T2); cuarentena por revocación; sesión revocada ≠ vencida; poda por pertenencia; estados de acción sin PII |
| P3 | datos mínimos de ruta (T1 hasta fin de ruta); mapas = T3 (no PII); evidencias: cifrado, subida confirmada, borrado; sin tracking; D-7 con términos de proveedor por escrito |
| P4 | avisos sin PII, canal privado; calendario C-1 sin permisos y con título genérico; documentar que C-1 no sincroniza |
| P5–P7 | enmascarado de documento (R-6), `fileId` y enlaces firmados, WhatsApp sin volcar datos extra, solicitudes de pago con idempotencia |
| P8 | texto de push definido y sin PII; token de dispositivo y baja |
| P9–P11 | analítica/IA solo con base legal y sin decisiones exclusivamente automatizadas (Art. 22) |

## 4. Auditoría de lo que ya existe en la web/API
| Capacidad web | Implementación real (lo que se leyó) | Funciona de punta a punta | API | Necesidad móvil | Adaptación propuesta |
|---|---|---|---|---|---|
| `/privacidad`, `/terminos`, `/cookies`, `/dpa`, `/uso-aceptable`, `/ia` | páginas dinámicas con documentos versionados e inmutables (SHA-256); **textos 0.1.0 con marcadores `[PENDIENTE DE CONFIRMACIÓN LEGAL]`, faltan NIT/domicilio** | Páginas V; **contenido no validado** | `GET /legal/documents/:slug/current` (público) | Enlace desde la app y desde Play | Abrir la URL pública; no copiar el texto |
| Aceptación en registro e invitación | transaccional con la cuenta; servidor valida hash y versión | **V** (web y móvil) | `GET /legal/signup-documents`; `LEGAL_VERSION_STALE` 409 | ya existe (`legal-consents.tsx`) | mantener |
| Re-aceptación ante cambio material | web: `LegalReacceptGate` (bloquea UI); **la API no corta otros endpoints**; móvil sin pantalla | Web parcial / móvil no | `GET /legal/me`, `POST /legal/acceptances` | **Sí** | Pantalla móvil + (P1-D) barrera en API |
| Historial de aceptaciones | tabla con IP, UA, versión | V | `GET /legal/me` | consulta | pantalla simple «Lo que aceptaste» |
| Consentimientos opcionales | `PUT /legal/consents/:purpose` (cada cambio, fila nueva) | V; solo marketing tiene UI | ídem | gestionar | interruptores en «Mi privacidad» |
| Mi perfil › Privacidad | UI web + BFF | V | `/legal/me`, `/privacy/requests/mine` | sí, versión móvil | reutilizar contratos |
| Solicitudes de derechos (ACCESS, ERASURE, PORTABILITY, … , ACCOUNT_DELETION) | **registro y seguimiento V (máquina de estados); ejecución NO** | **Parcial**: tickets | `POST /privacy/requests`, `GET /privacy/requests/mine` | iniciar y seguir | usar `type=ACCOUNT_DELETION` (I: permitido por DTO, no probado) |
| Solicitudes de titulares de cobranza (deudores vía la organización) | RLS y aislamiento V | V | rutas `org` (`account:write`) | **no**: es tarea de administración | **exclusivo web** (se explica: el cobrador no gestiona derechos de deudores) |
| Reporte público `/reportar` y `/eliminar-cuenta` | formulario público con verificación de correo (48 h) | **Solo si hay SMTP**; no elimina nada | `POST /public/reports` (+confirm) | URL requerida por Play | declarar `/eliminar-cuenta` como recurso web **cuando ejecute** |
| Eliminación de cuenta | formulario = ticket manual | **No ejecuta** | sin endpoint autenticado | **obligatorio (Play)** | P1-C + P1-D |
| Exportación de datos personales | **no existe** | — | — | derecho Art. 15/20 | P1-D; el móvil solo inicia |
| Sesiones activas / revocar | API completa (`GET/DELETE /auth/sessions`) | V | sí | consulta y revocar | pantalla «Dispositivos» en móvil (reutiliza) |
| Cierre de sesión, cambio de contraseña (revoca todas) | V | V | `/auth/*` | existe | mantener |
| MFA (TOTP + respaldos) | V | V | sí | existe en móvil (`mfa-setup`) | portapapeles del secreto: limpiar |
| RLS por tenant, alcance por oficina | RLS V; **`SCOPE_RLS_MODE=off` por defecto** (prod D) | parcial | — | respetar al pie de la letra | verificar valor de producción antes de P3 |
| Auditoría | append-only, redacta PII; **no redacta email/nombres; sin retención** | V | — | no aplica | P1-D |
| Enlaces de archivos | HMAC 5 min servidos por la API | V | `/files/:id/link` | fotos de evidencia | consumir en P5 (`fileId`) |
| Respaldos servidor | `pg_dump` sin cifrar, mismo disco, 14 d, sin prueba de restauración | **Parcial** | — | — | P1-D / ops |
| Runbook de brechas | **no existe** | No | — | — | P1-A |

**Reglas de reutilización:** el móvil usa los **mismos contratos** (`/legal/me`, `/privacy/requests`, `/auth/sessions`); no se crea un segundo sistema de privacidad; no se copian formularios web de administración.

## 5. Evaluación MASVS v2 (estado por grupo; **ningún grupo está certificado**)
| Grupo | Lo verificado | Brecha | Control propuesto | Clase |
|---|---|---|---|---|
| **STORAGE** | caché y cola cifrados; tokens en SecureStore; sin logs; TTL 7 d + tope 50 MB | fotos/miniaturas **en claro**; purga solo tras hidratar; Auto Backup activo y sin exclusiones (V); `kind/user_id/last_error/meta` en claro; sin `FLAG_SECURE` | P0-A (backups), P1-B (S-2, S-3, S-4) | REC |
| **CRYPTO** | XChaCha20-Poly1305 (`@noble/ciphers`, JS puro); nonce aleatorio; llave en Keystore | sin llave → **cola en claro** (`db.ts:217-220`); llave sin biometría, sin rotación, nunca se borra; **servidor: una sola llave AES sin versión** | decisión S-8; versionado de llave (servidor) | REC |
| **AUTH** | JWT 15 min, refresh 7 d rotatorio, denylist Redis, MFA, bloqueo por intentos, ventana offline 8 h/2 h | la ventana offline vive en el teléfono (root la alarga, D); distinguir «revocada» de «vencida» | P2 | REC |
| **NETWORK** | pinning de **un** dominio (3 pines, vence 2027-09-30); cleartext prohibido a ese dominio | fallback HTTP a localhost; pinning no cubre mapas/descargas (D); docs dicen «sin pinning» (desactualizado) | guardia HTTPS en builds; rotación de pines | REC / PLAY |
| **PLATFORM** | deep link `kobrax://` con expo-router; push valida `uid` y ids UUID | sin allowlist propia; `itemId` local no validado (D); portapapeles TOTP; intents `tel/wa.me/geo` expuestos al SO | allowlist de rutas; limpiar portapapeles | REC |
| **CODE** | sin SDK de analítica/crash; 0 `console.*` | sin telemetría de errores; dependencias sin escaneo (D) | `npm audit`/SBOM en P11 | REC |
| **RESILIENCE** | — | sin detección de root, integridad ni ofuscación | **decisión de riesgo (D-S9)**, no se impone | ARQ |
| **PRIVACY** | no hay analytics; hidratación acotada a 150 fichas | cartera **completa** local; avisos con nombre; tiles a OSM revelan zona; Data safety no preparado | `DATA-RETENTION`, P1-C | REC / PLAY |

## 6. Mejoras mobile-first (clasificadas)
| Propuesta | Clase |
|---|---|
| Ver política y términos (abrir URL pública) | Ya existe en web; **requiere adaptación móvil** (enlace dentro de la app, exigido por Play) |
| Aceptación en registro/invitación | Ya existe en móvil |
| Re-aceptación de términos | Requiere adaptación móvil + **contrato** (barrera en API) |
| Consentimientos opcionales (marketing, etc.) | Ya existe en web, **reutiliza** `/legal/consents/:purpose` |
| «Mis solicitudes» y **iniciar eliminación de cuenta** | Ya existe en web; **requiere adaptación móvil** + (P1-D) **contrato de ejecución** |
| Ver y revocar sesiones/dispositivos | Ya existe en API; **nueva en móvil** (reutiliza `/auth/sessions`) |
| «Almacenamiento»: tamaño de caché, archivos pendientes, mapas, última sincronización, pendientes sin confirmar, «Liberar» solo T1/T3 | **Nueva funcionalidad** (sin endpoint) |
| Pantalla de privacidad al ir a segundo plano / `FLAG_SECURE` | **Nueva** (decisión D-S4) |
| Cierre de sesión seguro con pendientes (3 opciones) | **Requiere adaptación móvil** (P2) |
| Aviso de revocación de acceso / «tu sesión fue cerrada por la organización» | **Requiere contrato** (distinguir revocación) |
| Exportar mis datos | **Requiere contrato** (P1-D); el móvil solo inicia |
| Gestión de derechos de **deudores** | **Exclusivo web** |

## 7. Pérdida o robo del teléfono, revocación y limpieza
Ver `DATA-RETENTION §9`. Principio: **no se promete borrado remoto**; se minimiza lo que hay (T1 acotado), se cifra, se acorta la ventana, se revoca en el servidor y, al reconectar, se **poda y se pone en cuarentena** T2. Debilidades verificadas a cerrar: llave sin biometría, fotos en claro, sin `FLAG_SECURE`, `last_error` en claro.

## 8. Riesgos críticos (ordenados)
1. **Bloqueo de publicación en Play:** la eliminación de cuenta **no ejecuta** (P-05) → P1-D antes de producción.
2. **Pérdida/filtración de datos locales:** `allowBackup="true"` sin exclusiones (S-1, V manifiesto generado) y fotos en claro.
3. **Conservación indefinida en servidor** sin base documentada (G-18, Art. 5(1)(e)) y sin política con clientes financieros.
4. **Datos a terceros sin DPA** (Gmail, FCM, OSM): G-09/G-16.
5. **Evidencia inmutable vs. supresión:** `field_evidences` y `payments` no se pueden borrar (REVOKE) → requiere decisión legal de **anonimizar** vs conservar (D-S6).
6. **Datos personales en archivos de servidor sin cifrar y sin respaldo.**
7. **Categorías especiales potenciales** (visita `SPECIAL`: fallecimiento/enfermedad) sin análisis Art. 9.
8. **Decisiones automatizadas (scoring/IA):** `docs/legal/.../ai-policy` dice que no se envía a LLM; el alcance real de scoring **D**.

## 9. Lo que NO se afirma
No se afirma cumplimiento de GDPR, Play ni MASVS. No se afirma que Bolivia exija nada más allá de lo **vigente** listado (B-01…B-03); el PL 538 es **proyecto** (B-04). Los textos legales actuales son **borradores sin revisión de abogado**.
