# F16 · SECURITY-VERIFICATIONS — pruebas y evidencia de seguridad, privacidad y ciclo de vida

> 2026-11-18. **Ninguna prueba se ha ejecutado**: todas están en estado **NO EJECUTADA**. Un requisito no pasa a PASS por estar documentado (`RULES`). Estados: NO EJECUTADA · EN CURSO · PASS · FAIL · BLOQUEADA · NO APLICA. «Obtenido» se rellena con evidencia (captura, salida de comando, ruta de archivo). Las pruebas en teléfono las hace la usuaria; las de código/estáticas, el agente.
> Origen: `REQ` = fila de `REQUISITOS-NORMATIVOS.md` · `DR` = `DATA-RETENTION.md` · `MASVS` = grupo. Responsable: **A** agente · **U** usuaria · **L** abogado · **O** operaciones.

## A. Datos locales y ciclo de vida (móvil)
| ID | Requisito | Origen | Componente | Evidencia de código (hoy) | Escenario | Resultado esperado | Obtenido | Estado | Resp. |
|---|---|---|---|---|---|---|---|---|---|
| V-SEC-01 | El SQLite no expone PII legible | MASVS-STORAGE/CRYPTO | `db.ts`, `at-rest.ts` | `enc1:` en `cache.json`/`queue.payload` | Extraer `kobrax.db` de un APK de depuración/con `run-as` y buscar nombres, teléfonos, montos en texto | Nada legible en `json`/`payload`; documentar qué queda en claro (`kind`, `scope`, `user_id`, `last_error`, `meta`) | — | NO EJECUTADA | A+U |
| V-SEC-02 | Sin llave, no se escribe PII en claro | MASVS-CRYPTO | `db.ts:217-220,295` | cola se guarda **en claro** sin llave | Borrar `kobrax.db.key` y encolar un pago | La cola **no** se escribe en claro (falla segura) o se avisa | — | NO EJECUTADA | A |
| V-SEC-03 | Fotos pendientes protegidas | MASVS-STORAGE; DR §6 | `queue-photos.ts`, `image-cache.ts` | en claro (V) | Listar `documentDirectory` tras encolar una foto | Archivos cifrados o fuera de backup y de otras apps | — | NO EJECUTADA | A |
| V-SEC-04 | Backups excluyen datos sensibles | REQ A-01…A-06; MASVS-STORAGE | manifiesto generado | no declarado (S-8) | `adb shell bmgr`/`adb backup` de prueba y transferencia dispositivo-a-dispositivo | `kobrax.db`, `-wal`, `-shm`, `queue-photos/`, `image-cache/`, SecureStore **ausentes** del respaldo | — | NO EJECUTADA | A+U |
| V-SEC-05 | Logs y cachés sin PII | MASVS-CODE/STORAGE | móvil/API | 0 `console.*` (V); API `no-pii-in-logger.spec.ts`; `MailService` sin SMTP | `adb logcat` durante una jornada; revisar logs del servidor; `MailService` sin SMTP | Sin nombres, teléfonos, montos ni enlaces; sin cuerpos de correo en log de prod | — | NO EJECUTADA | A |
| V-SEC-06 | Caché expira por TTL y se poda al abrir | DR §3, §8 | `db.ts:246-269`, `hydrate.ts:277` | purga solo tras hidratar | Dejar 8 días el teléfono sin hidratar; abrir | Filas vencidas eliminadas al abrir; T2 intacta | — | NO EJECUTADA | A+U |
| V-SEC-07 | Poda por pertenencia | DR §3 | `cached.ts:62-74` | `putOne` no borra; 404 no borra | Reasignar un cliente en la web; hidratar; abrir offline | Ficha ya no disponible; su operación pendiente sigue | — | NO EJECUTADA | A+U |
| V-SEC-08 | Cambio de usuario/cuenta/oficina limpia T1 | DR §8 | `auth-service.ts:225-232` | cambio de oficina **no** limpia (I) | Entrar con otro usuario; cambiar de oficina | T1 del anterior ausente; T2 del anterior no visible para el nuevo | — | NO EJECUTADA | A+U |
| V-SEC-09 | Revocación de cobrador | DR §9; MASVS-AUTH | `api-client.ts`, sesión | no se distingue revocada/vencida (D) | Revocar sesión en web con el móvil offline; reconectar | 401 → pantalla de acceso; T1 podada; T2 en cuarentena y recuperable | — | NO EJECUTADA | A+U |
| V-SEC-10 | Eliminación de cuenta | REQ P-05, G-06; DR §8 | web+API+móvil | **no ejecuta** (V) | Solicitar eliminación desde la app con y sin pendientes | Advierte pendientes; elimina o anonimiza datos asociados según política; no queda base/fotos/llave local | — | **BLOQUEADA** (falta P1-D) | A+L |
| V-SEC-11 | Pérdida de dispositivo | DR §9 | todo | sin borrado remoto | Reportar robo; revocar todas las sesiones | Sin acceso con tokens; datos locales cifrados; ventana ≤ 8 h/2 h | — | NO EJECUTADA | A+U |
| V-SEC-12 | Operaciones D+R pendientes sobreviven a limpiezas | Principio C; DR §5 | `queue` | sin TTL de borrado | Ejecutar cada disparador de limpieza (§8 DR) con 5 acciones pendientes y 3 fotos | 100 % de filas, ids y fotos | — | NO EJECUTADA | A+U |
| V-SEC-13 | Cierre forzado durante sincronización | DISENO-DR | `queue.ts` | — | `V-DR1`…`V-DR3` | sin pérdida ni duplicados | — | NO EJECUTADA | A+U |
| V-SEC-14 | Datos eliminados no se rehidratan | DR §9 | API + móvil | sin tombstones (V) | Marcar eliminación en servidor; reconectar un teléfono antiguo | No reaparece la ficha | — | **BLOQUEADA** (falta D-S5) | A |
| V-SEC-15 | Evidencia pendiente | DR §6 | foto + visita | `photo.lost` | Cortar red tras captura; matar app; reabrir; subir | La foto sube asociada; copia local borrada tras confirmar; fallo explícito si no | — | NO EJECUTADA | A+U |
| V-SEC-16 | Operación antigua no se pierde en silencio | DR §5 | alertas | no existen | Dejar una acción 25 h / 80 h | Alertas por umbral; nunca borrado | — | NO EJECUTADA | A+U |
| V-SEC-17 | Actualización conserva todo | P0-A | migraciones | `V-A1…V-A10` | ver P0-A | ver P0-A | 2026-12-03: V-A en pruebas y en teléfono; V-A10 real a medias (`execution/VERIFICATIONS.md`) | PARCIAL | A+U |
| V-SEC-18 | Gestión de almacenamiento no toca T2 | DR §10 | pantalla futura | no existe | «Liberar» con pendientes | Solo T1/T3 | — | BLOQUEADA (no construida) | A+U |
## B. Plataforma, notificaciones, red
| ID | Requisito | Origen | Componente | Evidencia (hoy) | Escenario | Esperado | Obtenido | Estado | Resp. |
|---|---|---|---|---|---|---|---|---|---|
| V-SEC-19 | Permisos del manifiesto real | REQ P-09; PERMISSIONS | manifiesto/AAB | no inspeccionado | `aapt dump permissions` del artefacto final | Solo los de `PERMISSIONS-MATRIX §A` + justificados; sin `RECORD_AUDIO`, `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` | — | NO EJECUTADA | A |
| V-SEC-20 | Rechazo de permisos | REQ P-02 | ubicación, cámara, notificaciones | `gpsFallback` existe | Denegar cada permiso | La app funciona; mensaje claro; sin bucles | — | NO EJECUTADA | A+U |
| V-SEC-21 | Divulgación destacada previa | REQ P-02 | pantallas previas | no existe | Primer uso de ubicación/cámara | Pantalla propia con aceptación afirmativa **antes** del permiso | — | BLOQUEADA (P1-C) | A+U |
| V-SEC-22 | Notificaciones en pantalla bloqueada | DR §7 | `agenda-reminders.ts:84-88` | nombre del cliente (V) | Programar aviso; bloquear teléfono | Sin nombre/monto/dirección | — | NO EJECUTADA | A+U |
| V-SEC-23 | Capturas/«recientes» | MASVS-STORAGE/PRIVACY | app | sin `FLAG_SECURE` (V) | Pantalla de apps recientes y captura | Contenido oculto/borroso (según D-S4) | — | NO EJECUTADA | A+U |
| V-SEC-24 | Pinning y TLS | MASVS-NETWORK | `with-ssl-pinning.js` | 1 dominio, 3 pines | Proxy con certificado ajeno | Conexión rechazada; sin HTTP; fallback localhost impedido en prod | — | NO EJECUTADA | A+U |
| V-SEC-25 | Deep links | MASVS-PLATFORM | expo-router, `push-target.ts` | sin allowlist propia | `adb am start kobrax://…` con rutas y ids arbitrarios; sin sesión | Sin acceso a datos sin sesión; ids inválidos rechazados | — | NO EJECUTADA | A |
| V-SEC-26 | Dependencias y SDK | REQ P-11; MASVS-CODE | `package.json`, AAB | sin escaneo | `npm audit`/SBOM; lista de SDK y datos que envían | Sin vulnerabilidades críticas; Data safety coincide | — | NO EJECUTADA | A |
## C. Multi-tenant, permisos y servidor
| ID | Requisito | Origen | Componente | Evidencia (hoy) | Escenario | Esperado | Obtenido | Estado | Resp. |
|---|---|---|---|---|---|---|---|---|---|
| V-SEC-27 | Acceso cruzado entre tenants | RLS | API | rls/*.sql + `verify_*.sql` | Pedir ids de otro tenant con token válido | 404/403; nada devuelto | — | NO EJECUTADA (ejecutar `verify_*`) | A |
| V-SEC-28 | Acceso cruzado entre oficinas | alcance | API | `SCOPE_RLS_MODE=off` por defecto | Cobrador de oficina A pide cliente de B, con modo `enforce` | Denegado | — | **BLOQUEADA** (valor de prod D) | A+O |
| V-SEC-29 | `visible = plan ∧ permiso ∧ workspace` | Principio 5 | móvil/API | `tabs.ts`, `session.ts` usan strings | Cambiar rol y plan; reconectar | El móvil refleja lo que resuelve la API | — | NO EJECUTADA | A+U |
## D. Cumplimiento (no técnicas)
| ID | Requisito | Origen | Estado | Resp. |
|---|---|---|---|---|
| V-SEC-30 | Escenario GDPR y roles (responsable/encargado) documentados y validados | REQ G-01, G-09 | NO EJECUTADA | L |
| V-SEC-31 | DPIA realizada (geolocalización + finanzas + scoring) | REQ G-13 | NO EJECUTADA | L |
| V-SEC-32 | Registro de actividades de encargado | REQ G-10 | NO EJECUTADA | L+O |
| V-SEC-33 | Runbook de brechas con cadena de aviso ≤ 72 h | REQ G-12 | NO EJECUTADA | O |
| V-SEC-34 | DPA y lista de subencargados; transferencias | REQ G-09, G-16 | NO EJECUTADA | L |
| V-SEC-35 | Política de retención aprobada contra contratos de clientes financieros | G-18; `DATA-RETENTION` | NO EJECUTADA | L+U |
| V-SEC-36 | Criterio de Financial Declaration documentado | REQ P-06/P-07 | NO EJECUTADA | L+U |
| V-SEC-37 | Data safety completada con inventario real (SDK incluidos) | REQ P-04 | NO EJECUTADA | A+U |
| V-SEC-38 | Política de privacidad pública, accesible, no PDF, con retención y eliminación; enlace dentro de la app | REQ P-01 | NO EJECUTADA | L+A |
| V-SEC-39 | SLA de solicitudes de derechos (acuse + ≤ 1 mes) implementado | REQ G-08 | BLOQUEADA (sin `due_at`) | A |
| V-SEC-40 | Exportación de datos personales funciona | REQ G-06 | BLOQUEADA (no existe) | A |
| V-SEC-41 | Checklist MASVS/MASTG por control, con resultado y evidencia | MASVS | NO EJECUTADA | A |
| V-SEC-42 | Categorías especiales (Art. 9): análisis de campos `SPECIAL`/notas libres | REQ G-04 | NO EJECUTADA | L |
