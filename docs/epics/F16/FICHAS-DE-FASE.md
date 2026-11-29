# F16 · FICHAS DE FASE (17 secciones por fase)

> 2026-11-18. Resumen, no plan: cada fase tiene su `plans/P<N>-*.md` just-in-time (G4). Aquí se fija **qué** debe contener cada plan y las brechas ya verificadas. Referencias `S-n`, `R-n`, `Q-n`, `A-n`, `X-n`, `W-n` = `DISCOVERY-G1.md`. Estado de todas: **sin G4**.
> Las 17 secciones: 1 Objetivo de negocio · 2 Necesidad del cobrador · 3 Web de referencia · 4 Móvil actual · 5 Brechas verificadas · 6 Alcance · 7 Fuera de alcance · 8 Dependencias · 9 Contratos de API · 10 Permisos · 11 Online · 12 Offline · 13 Integraciones nativas · 14 Riesgos · 15 Verificaciones · 16 Criterios de aceptación · 17 Gates.

---

## P0-A · Datos locales: migraciones de SQLite (sobre SDK 51, antes de cualquier salto)
| # | Contenido |
|---|---|
| 1 | Ninguna actualización de la app ni cambio de esquema pierde cobros, visitas, fotos ni ids pendientes. |
| 2 | Llegar a la puerta del deudor, registrar el cobro y que no desaparezca porque se actualizó la app. |
| 3 | — (infraestructura móvil) |
| 4 | `ensureVersion` borra `cache`, `queue` y `meta` sin transacción ni respaldo (`db.ts:199-206`, S-1/S-2); la cola solo sobrevive mientras `SCHEMA_VERSION` no cambie (S-3). Sin migrador de payloads (S-5). |
| 5 | S-1…S-10. Especialmente: tests con mock (S-9); `allowBackup="true"` confirmado en el manifiesto generado (S-8, V). |
| 6 | (a) Reemplazar «versión → borrar» por **migraciones incrementales numeradas**, cada una en **transacción** (`withExclusiveTransactionAsync`), con la versión en `PRAGMA user_version` (patrón oficial de `expo-sqlite`). (b) **Separar** `CACHE_VERSION` (descartable: se vacía y re-hidrata) de la **cola** (nunca se descarta: solo migra). (c) `meta` se parte: claves ligadas a la cola (mapas de ids locales) se **conservan**. (d) **Respaldo previo** de `kobrax.db` (+ `-wal`) antes de migrar y **diario de migración** (`meta.migration_in_progress`); si la migración falla o se interrumpe, se **restaura** y la app arranca en modo «solo lectura de la cola» con aviso, nunca borrando. (e) Migradores de payload por `QueueKind` ligados a `QUEUE_VERSION`. (f) La primera migración real (4) es trivial y aditiva; sirve para probar el camino. (g) Decisión de `allowBackup=false` o exclusión del archivo de base del respaldo automático. (h) Regla de repo: subir `SCHEMA_VERSION` sin migración **rompe un test**. |
| 6b | **Ampliación v3:** se protege **todo dato operativo**, no solo la cola: fotos de `queue-photos/`, mapas de ids de `meta`, llave `kobrax.db.key`, borradores de ruta (SecureStore). Detalle en `plans/P0-A-proteccion-datos-locales.md` e inventario en `DISENO-DR.md §2`. Modo seguro ante migración fallida o base de versión futura. |
| 7 | Cambiar el **comportamiento** de la cola (estados, `commit()`): **P2**. Las **columnas** del outbox entran en la migración 4 de P0-A **solo si D-17 = sí** (aditivas, sin cambio de comportamiento; `DISENO-DR.md §11`). Sin cambios de UI salvo el aviso de modo seguro. |
| 8 | **Ninguna, ni siquiera decisiones de publicación (D-1…D-6) ni D-3.** Solo D-17 y D-18. |
| 9 | Ninguno. |
| 10 | — |
| 11 | Sin diferencia. |
| 12 | **Es la fase de offline**: la cola y las fotos sobreviven a actualización, cierre forzado y reinicio. |
| 13 | — |
| 14 | Corrupción de WAL al copiar (copiar con `-wal`/`-shm` coherentes o `wal_checkpoint` antes); base grande → respaldo lento (límite y espacio libre); fotos pendientes fuera de la DB (S-7) deben incluirse en la verificación; una migración que tarda y es interrumpida por el sistema. |
| 15 | (Lista ampliada V-A1…V-A10 en el plan de P0-A; incluye bajada de versión y actualización doble.) V-A1 prueba de migración sobre **SQLite real** (adaptador en jest sobre `better-sqlite3`/`sqlite3`, o prueba instrumentada) con **fixture** de una base v3 con una fila de **cada** `QueueKind`; V-A2 migración interrumpida (matar a mitad) → arranca y conserva; V-A3 migración fallida → restaura respaldo; V-A4 ids e `idempotency_key` idénticos antes/después; V-A5 con fotos pendientes en `queue-photos/`; V-A6 con cola cifrada y **sin** llave; V-A7 **actualización real en teléfono**: instalar APK actual con cola pendiente → instalar el nuevo → la cola sube (usuaria). |
| 16 | Una base v3 con cola real se abre en la versión nueva, conserva el 100 % de filas/ids/fotos, y sube; ningún camino de código borra `queue` salvo `dequeue`/descartar explícito de la usuaria. |
| 17 | G4 → rama `f16/p0a-datos-locales` → G5 (V-A1…V-A7) → G6 → G7. |

## P0-B · SDK 51 → 54 (target 36)
| # | Contenido |
|---|---|
| 1 | Poder publicar en Play: desde 2026-08-31 hace falta target 36 (prórroga vencida el 2026-11-01). |
| 2 | Que la app instalada siga funcionando igual (login, GPS, foto, mapa, push, offline). |
| 3 | — |
| 4 | SDK 51 / RN 0.74.5 / `newArchEnabled:false` (X-7). |
| 5 | Target de SDK 53/54 **no verificado** (**D**); librerías sin tabla de compatibilidad confirmada con 52/53/54 (**D**); `expo-sqlite/legacy` quitado en 52; edge-to-edge obligatorio desde 54; 16 KB exige expo ≥ 53.0.14. |
| 6 | Saltos **51→52→53→54, uno por rama apilada** (`RULES F16-B`), con puntos de control: `expo-doctor`, `tsc` móvil **y** web, `jest`, `prebuild --clean` + APK de desarrollo que la usuaria prueba. Resolver cada librería nativa que rompa. Verificar target 36 **en el manifiesto/bundle generado** (`aapt`/`bundletool`), no en el changelog. Ajustes Android 16: predictive back, edge-to-edge, orientación. |
| 7 | Nueva Arquitectura (P0-D), reemplazo de librerías sin necesidad, funcionalidades. |
| 8 | **P0-A en G7** (regla de la usuaria). **D-3 = A aprobada (2026-11-18)**; 54 es transición **sin funcionalidades nuevas**; verificación completa por versión (SQLite/D+R, login, sync, MapLibre, GPS, cámara, push, pinning) y **AAB completo para 16 KB**; verificar API 37 (ago. 2027) en Play Console. **No** depende de D-1…D-6 (eso es P0-C). |
| 9 | Ninguno. |
| 10 | Revisar permisos heredados por plugins en el manifiesto generado (X-3). Ver también riesgo: `expo-file-system` pasa a `/legacy` en 54 → `queue-photos.ts` (**V-B7**: las fotos pendientes se siguen resolviendo tras el salto). |
| 11-12 | Sin cambio de comportamiento; la regresión offline es parte de V-B. |
| 13 | Cámara, GPS, notificaciones, biometría: regresión. |
| 14 | MapLibre 10.2.1 (bug `easeTo` sin reproducir), `expo-notifications`, `expo-sqlite`, plugin `with-ssl-pinning` y R8 (SDK 58), `with-gradle-plugin-dedupe` con pnpm; SDK 54 sin soporte futuro (**D**). |
| 15 | V-B1 `expo-doctor` limpio por salto; V-B2 `tsc` y `jest`; V-B3 `aapt`: `targetSdkVersion=36`; V-B4 prueba de 16 KB (`check_elf_alignment`/alineación); V-B5 SSL pinning rechaza un certificado ajeno; V-B6 teléfono real: login, mapa, foto, GPS, push (usuaria); **V-B7** tras el salto a 54 las fotos de `queue-photos/` creadas en SDK 51 siguen resolviéndose (`expo-file-system/legacy`); **V-B8** actualizar con cola pendiente desde el APK de P0-A. |
| 16 | Un APK de release con target 36 y 16 KB que pasa la regresión en teléfono real. |
| 17 | G4 → ramas `f16/p0b-sdk52`, `-sdk53`, `-sdk54` (apiladas) → G5 por salto → G6 → G7. |

## P0-C · Build, firma y pista interna
| # | Contenido |
|---|---|
| 1 | Un `.aab` firmado en la pista **interna** de Play. |
| 2 | Recibir la app por Play (actualización automática) en lugar de APK a mano. |
| 4 | Sin `eas.json`, sin `android/` (X-7); `applicationId` `demo.kobrax.mobile`. |
| 5 | D-1, D-2, D-4, D-5, D-6 sin responder. |
| 6 | `applicationId` y nombre definitivos (D-2); `eas.json` o build local (D-4); Play App Signing y custodia de llaves (D-5); `google-services.json` fuera del repo; versionado (`versionCode`). |
| 7 | Producción; ficha completa (P1). |
| 8 | P0-B, D-1/2/4/5. |
| 14 | `applicationId` es permanente; perder la llave de subida; 12 testers × 14 días si la cuenta es personal (D-1). |
| 15 | V-C1 `.aab` con target 36; V-C2 instalación desde la pista interna (usuaria); V-C3 **actualizar de una versión interna a la siguiente conserva la cola** (usuaria). |
| 16 | La usuaria instala desde Play interna y completa la jornada de prueba. |
| 17 | G4 → rama `f16/p0c-build-play` → G5 → G6 → G7. |
(Secciones 3, 9-13 no aplican.)

## P0-D · Nueva Arquitectura (en 54) y SDK 55 → 58 (decisión D-3; `COMPARATIVA-SDK.md`)
> **v3:** se parte en **P0-D1** (activar Nueva Arq. **en SDK 54**: MapLibre v11 —exige `expo>=54`—, FlashList 2, Reanimated 4 + worklets; ramas apiladas) y **P0-D2** (saltos 55→56→57→58, uno por rama, antes de P3 según D-3 A). 54 es transición, no destino. Revalidar el SDK final al abrir P0-D2.

| # | Contenido |
|---|---|
| 1 | Salir de la arquitectura legada antes de construir el mapa de rutas (evita rehacerlo). |
| 4 | v10.2.1 de MapLibre, FlashList 1.6.4, Reanimated 3.10 sobre arquitectura vieja. |
| 5 | SDK ≥ 55 obliga a Nueva Arq. (V, oficial); MapLibre v11 (rewrite de API), FlashList v2, Reanimated 4 + worklets; R8 por defecto en SDK 58 vs plugin de pinning (**I**). |
| 6 | Saltos 54→55→…→último, uno por rama; migrar `MapCanvas` a MapLibre v11; FlashList v2; Reanimated 4; revisar plugin de SSL pinning bajo R8; confirmar que el estilo y los packs (`id` UUID) siguen. |
| 7 | Nuevas funciones de mapa (P3). |
| 8 | P0-B (y P0-C en paralelo o antes: prueba técnica interna). D-3 = A. **Revisar Node local, CI y EAS antes de P0-D2.** |
| 14 | Es la fase con más riesgo técnico; mapas de 30+ paradas; regresión de gestos y rendimiento en gama baja. |
| 15 | V-D1 `expo-doctor`/`tsc`/`jest` por salto; V-D2 mapa con 40 paradas fluido en gama baja (usuaria); V-D3 pinning bajo R8; V-D4 regresión offline completa. |
| 16 | App en el último SDK estable, mapa funcional, cero regresiones de la matriz V-D. |
| 17 | Igual que P0-B. |
(Secciones 2, 3, 9-13 no aplican.)

---

## P1 · SEGURIDAD, PRIVACIDAD, CUMPLIMIENTO Y CICLO DE VIDA DE DATOS (amplía «Cumplimiento Play y legal»)
> **v3 (2026-11-18).** Documento rector: `SECURITY-PRIVACY.md`. Requisitos con fuente y clase: `REQUISITOS-NORMATIVOS.md`. Datos: `DATA-INVENTORY.md`. Retención: `DATA-RETENTION.md`. Permisos: `PERMISSIONS-MATRIX.md`. Pruebas: `SECURITY-VERIFICATIONS.md` (todas **NO EJECUTADAS**). Se parte en **P1-A, P1-B, P1-C, P1-D**; los controles de P1-B se reparten en P0-A y P2 (tabla en `SECURITY-PRIVACY §3`). No se renumera ninguna otra fase. G2/G3/G4 sin autorizar.

| # | Contenido (común a P1) |
|---|---|
| 1 | Que Kobrax Mobile maneje con seguridad **solo** los datos que el cobrador necesita, por el tiempo que los necesita, sin perder operaciones; poder publicar en Play y vender a entidades financieras con evidencia, no con declaraciones. |
| 2 | Confianza: saber qué se guarda en el teléfono, poder cerrar sesión sin miedo, poder irse (eliminar cuenta), y que un teléfono perdido exponga lo mínimo. |
| 3 | Web: `/privacidad`, `/terminos`, `/dpa`, `/eliminar-cuenta`, `/reportar`, `settings/perfil/privacidad`, `LegalReacceptGate`; API: `/legal/*`, `/privacy/*`, `/auth/sessions` (auditado en `SECURITY-PRIVACY §4`). |
| 4 | Móvil: aceptación en registro/invitación (`legal-consents.tsx`); caché y cola cifrados; tokens en SecureStore; pinning de un dominio; sin analytics ni crash SDK. No tiene: eliminación, re-aceptación, privacidad, sesiones, almacenamiento, `FLAG_SECURE`, divulgaciones previas. |
| 5 | `DISCOVERY-G1 §10` (S-15…S-30): eliminación que no ejecuta · sin exportación · sin purga/retención · archivos sin cifrar y sin S3/R2 · backups sin cifrar y mismo disco · Auto Backup móvil no excluido · fotos en claro · purga solo tras hidratar · fichas de clientes desasignados persisten · avisos con nombre · sin `FLAG_SECURE` · llave de BD sin biometría y nunca se borra · fallback `http://127.0.0.1` · `SCOPE_RLS_MODE`/`PII_MOBILE_MASK` en `off` por defecto · terceros sin DPA. |
| 7 | **Fuera de alcance:** asesoría legal (la validan abogados); afirmar cumplimiento GDPR/Play/MASVS; borrado remoto garantizado; tracking; iOS. |
| 9 | Ver P1-D. Existentes reutilizables: `/legal/me`, `/legal/acceptances`, `/legal/consents/:purpose`, `/privacy/requests(/mine)`, `/auth/sessions`. |
| 14 | Riesgos críticos: `SECURITY-PRIVACY §8` (eliminación que no ejecuta bloquea producción; evidencia inmutable vs supresión; categorías especiales; datos a terceros sin DPA). |
| 17 | Cada sub-fase: G1 de módulo → plan → **G4** → rama (si hay código) → G5 (`V-SEC-*`) → G6 → G7. |

### P1-A · Gobierno de datos (documental y legal; **sin código**; **DIFERIDA al cierre del MVP por decisión de la usuaria, D-S1**; mientras tanto textos y políticas en borrador)
| # | Contenido |
|---|---|
| 6 | Validar con abogado: escenario GDPR y roles (G-01/G-09); inventario y bases legales; **DPIA** (G-13); registro de actividades (G-10); **plantilla DPA y lista de subencargados** (Gmail, FCM, OSM, hosting: G-09/G-16); **runbook de brechas** con 72 h (G-12); criterio de Financial Declaration (P-06/P-07); análisis Art. 9 sobre `SPECIAL` y notas libres; política de retención contra los **contratos y normas sectoriales de las entidades financieras** (nada definitivo antes); revisión de los 6 textos 0.1.0 y datos de la sociedad (NIT, domicilio). Releer fuentes pendientes (`REQUISITOS §F`). |
| 8 | Ninguna técnica. Necesita abogado y acceso a contratos de clientes. |
| 15 | V-SEC-30…V-SEC-38, V-SEC-42. |
| 16 | Documentos firmados/aprobados por la usuaria y revisados por abogado; ningún texto con `[PENDIENTE DE CONFIRMACIÓN LEGAL]` en Play. |

### P1-B · Controles técnicos del móvil (código; repartidos)
| # | Contenido |
|---|---|
| 6 | **S-1 (en P0-A):** exclusión de backups. **S-2:** `FLAG_SECURE`/privacidad en recientes (D-S4). **S-3:** fotos pendientes cifradas o fuera de backup + pantalla «Almacenamiento». **S-4 (P2):** purga al abrir, poda por pertenencia, `removeOne` ante 404/403, limpieza por cambio de oficina. **S-5:** avisos sin PII y canal privado. **S-6 (P2):** logout/cambio de usuario con pendientes y cuarentena por revocación. **S-7:** quitar permisos sin uso (`RECORD_AUDIO` y similares, a verificar), guardia HTTPS en producción, limpiar portapapeles TOTP. **S-8:** protección de la llave de BD (decisión). |
| 8 | P0-A (framework), P2 (motor D+R, sesión), `PERMISSIONS-MATRIX`. |
| 12 | Es la fase que garantiza que ninguna limpieza pierde T2 (`DATA-RETENTION §2`). |
| 15 | V-SEC-01…V-SEC-08, V-SEC-11…V-SEC-16, V-SEC-18, V-SEC-19, V-SEC-22…V-SEC-25. |
| 16 | La matriz de retención se cumple en teléfono real; 0 pérdida de T2 en todos los disparadores. |

### P1-C · Cumplimiento Play y cuenta en la app (código móvil + textos)
| # | Contenido |
|---|---|
| 6 | Pantalla «Mi privacidad» (reutiliza `/legal/me`, `/legal/consents`, `/privacy/requests`); **iniciar eliminación desde la app** + URL web declarada; re-aceptación de términos (`LEGAL_VERSION_STALE`); enlaces a política y términos **dentro de la app**; **divulgación destacada** previa a ubicación, cámara y notificaciones; «Dispositivos» (sesiones); Data safety y Financial Features Declaration completados **con el inventario real**; justificación de cada permiso; sin ubicación en segundo plano declarada. |
| 8 | P0-B (target 36), **P1-D (la eliminación debe eliminar)**, P1-A (textos y criterios). |
| 10 | Android: ningún permiso nuevo. |
| 11-12 | Todo contra la API; sin red: aviso «necesitas conexión»; **eliminar con pendientes**: advertir y ofrecer enviar primero. |
| 14 | Rechazo de Play por eliminación incompleta; **la pista interna está exenta de Data safety, la cerrada/abierta/producción no** (`REQUISITOS P-04`). |
| 15 | V-SEC-10, V-SEC-20, V-SEC-21, V-SEC-26, V-SEC-37, V-SEC-38. |
| 16 | Una cuenta se elimina desde la app (y la web) con efecto real sobre sus datos; los términos nuevos se aceptan desde el móvil; Data safety coherente con `DATA-INVENTORY §3`. |

### P1-D · Contratos y ejecución en servidor (cambios en `apps/api`/`apps/web`; solo con orden)
| # | Contenido |
|---|---|
| 6 | (a) **Ejecutar** `ERASURE`/`ACCOUNT_DELETION` con reglas de retención y anonimización (decisión D-S6: `field_evidences`/`payments` son inmutables); (b) exportación de datos personales (ACCESS/PORTABILITY); (c) `due_at` y recordatorios (1 mes); (d) barrera de re-aceptación en API; (e) revocaciones/tombstones para sincronizar eliminaciones (D-S5); (f) jobs de retención (sesiones, tokens, notificaciones, auditoría, IP); (g) archivos a almacenamiento de objetos con cifrado y respaldo (D-S8); (h) backups cifrados, fuera del servidor, con prueba de restauración; (i) `redactPII` con email/nombres; `MailService` sin cuerpo en log; (j) verificar `SCOPE_RLS_MODE`/`PII_MOBILE_MASK` en producción; (k) rotación/versionado de la llave de aplicación. |
| 9 | Todo **aditivo**; ninguno se hace sin tu orden. |
| 15 | V-SEC-09, V-SEC-10, V-SEC-14, V-SEC-27, V-SEC-28, V-SEC-39, V-SEC-40. |
| 16 | Una solicitud de eliminación cambia el estado real de los datos según la política aprobada; una exportación entrega los datos del titular; un dispositivo antiguo no rehidrata lo eliminado. |

## P2 · Motor de commit D+R, conectividad, sesión y permisos
| # | Contenido |
|---|---|
| 1 | La app se siente rápida con red y confiable sin ella (Principio 1). |
| 2 | Saber siempre si lo que hizo está guardado, enviándose o confirmado. |
| 3 | Reglas de permisos F14; `AUTHZ_STALE`; `SCOPE_RLS_MODE`. |
| 4 | `apiMutate` + `queue.ts` + `sync.service.ts`; flujo «directo y encola si offline» (Q-1). |
| 5 | H-1…H-9 de `PRINCIPIOS §1.2`; Q-2…Q-13; `tabs.ts:32-38` y `session.ts:56` con strings; R-19. |
| 6a | **Diseño técnico completo en `DISENO-DR.md`** (esquema del outbox, 7 estados, recuperación tras cierre forzado, resultado desconocido, idempotencia por endpoint, sesión/conectividad, concurrencia SQLite, V-DR1…V-DR12). Aprobado el modelo conceptual; G2 sin autorizar. |
| 6 | (a) `commit(accion)` único (diario previo → envío directo → cola) usado por **todas** las pantallas, con `durability` por tipo; (b) regla de orden por entidad (H-6); (c) **estado de alcanzabilidad** (NetInfo + sondeo `GET /health/live`); (d) estados visibles (Guardado/Enviando/Pendiente/Confirmado/Rechazado/Requiere atención) y recibo «confirmado»; (e) `unauthenticated` **siempre** se conserva (H-2) y reanuda tras login; (f) backoff con jitter y tope en vez de 3 intentos fijos; (g) taxonomía 401/403/404/409/422/5xx con mensajes y salida clara (sin bucles); (h) permisos por **acción** con `Permission.*`, sin strings; (i) oficina activa; (j) ventana offline por rol revisada; (k) qué ve el cobrador con `SCOPE_RLS_MODE=enforce`; **(l) política T2 de logout/cambio de usuario/revocación (D-S3), purga al abrir y poda por pertenencia (S-4), sesión «revocada» ≠ «vencida» (D-S5), sin PII en estados y mensajes (`SECURITY-PRIVACY §3`).** |
| 7 | Cambios visuales fuera de los estados de sync; endpoints nuevos. |
| 8 | P0-A (columnas del outbox vía el framework de migraciones, D-17) **y P0-D2** (se construye sobre la base tecnológica final, D-3). |
| 9 | `GET /health/live` (existe). Sin cambios. Pedir (aditivo, no bloqueante): `id` en `POST /payment-requests` (R-4) — se lista en P7. |
| 10 | Revisar contra `permissions.ts:91-120`; sin permisos Android nuevos. |
| 11 | Envío directo con presupuesto de espera (propuesta 6–8 s, **calibrar**); errores del servidor visibles al instante. |
| 12 | Diario previo → nada se pierde; entrega en orden al recuperar la API. |
| 13 | NetInfo. |
| 14 | Doble envío por carrera diario/directo (mitigado por ids); migración de columnas de la cola; regresiones en ~28 tipos de acción (migrar por oleadas con tests por `QueueKind`). |
| 15 | Matriz `METODO §6`. Específicas: V-2.1 matar la app entre el diario y la respuesta → se reenvía sin duplicar; V-2.2 sesión vencida con acción en curso → se conserva y sube tras login; V-2.3 API caída con Wi-Fi activo → se encola sin esperar 15 s; V-2.4 orden por entidad; V-2.5 `AUTHZ_STALE`; V-2.6 enforce + cliente reasignado. |
| 16 | Todas las pantallas que mutan pasan por `commit()`; ninguna pierde datos en V-2.1…V-2.6; el estado «Confirmado» es visible. |
| 17 | G4 → `f16/p2-commit-sesion` → G5 → G6 → G7. |

---

## P3 · RUTAS Y VISITAS (eje 1) — ficha ampliada
**Objetivo:** que el móvil sea la herramienta principal para **ejecutar** la jornada: ver, navegar, visitar, cobrar, evidenciar y continuar, con y sin red.

| # | Contenido |
|---|---|
| 1 | Más visitas y cobros completados por jornada, con evidencia confiable y sin duplicados; reducir tiempo muerto entre paradas. |
| 2 | Saber qué sigue, llegar, resolver la parada con una mano y pasar a la siguiente; no perder la jornada si se corta la señal o cambia el plan. |
| 3 | `rutas`, `rutas/[id]`, `record-visit-dialog.tsx`, pedidos de cambio. La web **planifica y supervisa**; no se copia su mapa. |
| 4 | Ver ruta de hoy, progreso, siguiente parada, visita con 6 resultados + GPS + foto, cobro, promesa, iniciar/cerrar/cancelar, pedido `CANCEL`, otra dirección, historial, intent `geo:`, `tel:`, `wa.me` (R-1…R-22). |
| 5 | **R-1** solo hoy; **R-2** sin pausa; **R-5** navegación solo `geo:`; **R-6** WhatsApp sin plantilla; **R-7** el móvil no ofrece `NOT_FOUND` aunque la API lo tiene (solo pantalla); **R-9** hash en servidor sobre foto comprimida (decisión: así se queda); **R-10** sin firma; **R-13/R-14** sin paquetes offline y tiles por defecto prohibidos; **R-15** `PointAnnotation` ~30 paradas; **R-16** sin reacción a cambios web; **R-17** sin `rev`; **R-19** bug de `preview.tsx`; **R-20** sin tests de pantalla. |
| 6 | Se separa en **entregas** (cada una validada con la usuaria antes de la siguiente — «una pantalla primero»). **Clasificación: E existente · M mejora · N nueva · D decisión.** |
| | **P3a · Pantalla de parada («kit de parada»)** — *primera pantalla*: tarjeta de la siguiente parada con distancia/ETA, deuda y mora (lectura), acciones en un toque (Navegar, Llamar, WhatsApp con plantilla, Resultado), «Cliente no encontrado» explícito (**M**: hoy `WRONG_ADDRESS`), siguiente parada tras guardar. Reusa `cliente/[id]`, `mora/[creditId]`, `pay-sheet`. **N**: componente `whatsapp-template-sheet`. |
| | **P3b · Navegación nativa (M)**: `google.navigation:`/`geo:`/Waze con `<queries>` mínimas y `try/catch` con URL web; manejo de **GPS denegado/apagado/impreciso** (ya hay `gpsFallback`). |
| | **P3c · Mapa y paquetes offline (N)**: tras D-7, `downloadRegionPack` con UI (Rutas › «Preparar mapa de hoy») con presupuesto, avance, borrado y aviso de espacio; tiles propios; migración a v11 ya hecha en P0-D. |
| | **P3d · Versionado y cambios desde la web durante una ruta activa (M/N)** — ver «Diseño de versionado» abajo. |
| | **P3e · Evidencia (M)** — ver «Estrategia de evidencias» abajo. Hash autoritativo = **servidor** (D-16 cerrada); el móvil no lo calcula. Firma solo si D-10. |
| | **P3f · Progreso y rendimiento (N)**: indicadores del día (cobrado, visitas, promesas, km/ETA estimados) con datos locales; lo demás va a P9. |
| | **P3g · Pausa de ruta (N, D-9)** — ver abajo. **Cliente no encontrado (M)**: ver abajo. **Tracking GPS continuo: NO** (D-11 cerrada; no se construye). |

### P3 · Cliente no encontrado (V, sin cambio de API)
`VisitOutcome.NOT_FOUND` **ya existe** en API y `packages/shared` («fue al domicilio y no lo encontró»), distinto de `NO_CONTACT` y de `WRONG_ADDRESS`. El móvil solo ofrece 6 variantes (`VISIT_VARIANT_KEYS`: PAID, PROMISE, NO_ANSWER, NO_CONTACT_VISIT, WRONG_ADDRESS, SPECIAL) y **no mapea ninguna a `NOT_FOUND`** (`visit-result.ts:15-25`). Trabajo: añadir la variante `NOT_FOUND` (texto «No lo encontré»), con motivos opcionales (vecino informa, se mudó, local cerrado — `details`), foto y GPS como cualquier visita, y que `route-day.ts` ya la agrupa en «inubicables». **No toca la API.** Actualiza **R-7** (ya no es brecha de API, solo de pantalla).

### P3 · Diseño de versionado y cambios de la web durante una ruta activa
**Hoy (V):** sin `rev`; `PATCH /routes/:id` usa compare-and-swap por estado → 409 `ROUTE_STATE_CHANGED` (`routes.service.ts:839`); el móvil solo se entera por refetch al enfocar (R-16/R-17).
**Propuesta (aditiva, D-14):** `rev` (entero que sube con cada cambio de ruta o parada) en `GET /routes/:id` y en la lista; las mutaciones de ruta/parada mandan `expectedRev`; 409 `ROUTE_REV_STALE` devuelve la ruta actual. Mientras no exista: se detecta por 409/404/422 y por **comparación de snapshots** (el móvil guarda la última ruta vista).
**Cuándo se revisa:** al enfocar la pantalla, al volver a primer plano, al recuperar la API, tras cualquier 409/404/422, y (P8) por notificación push. Nunca con sondeo agresivo.
| Cambio de la web | Qué hace el móvil (regla) |
|---|---|
| Parada **añadida** | se agrega al final; aviso «Se agregó una parada» (la visita actual no se interrumpe) |
| Parada **retirada** (no visitada) | se marca «Retirada por la oficina»; no se pierde nada ya registrado |
| Parada **retirada** con visita/cobro encolado o hecho | se conserva y se envía/confirma; el servidor decide (409/422 explicado) |
| Ruta **reordenada** | se propone «Aplicar nuevo orden» al terminar la parada actual; no cambia solo |
| Ruta **cancelada o reasignada** | se bloquean acciones nuevas sobre ella; lo ya encolado se intenta y, si se rechaza, queda `REJECTED` con explicación; evidencia local **se conserva** |
| Cambio **mientras** hay una visita abierta | nunca interrumpe: se aplica al cerrar la parada |
| Ruta modificada y la acción local ya no cabe | `REJECTED`/`BLOCKED` con texto y acción («Reintentar sobre la ruta nueva» / «Descartar») |
Verificación: V-3.3 (cancelar/reordenar con ruta activa), V-3.9 (parada añadida/retirada), V-3.10 (cambio con visita abierta).

### P3 · Pausa de ruta (D-9)
No existe en la API (`RouteStatus` = PLANNED/IN_PROGRESS/COMPLETED/CANCELLED, V). Opciones: **(a)** pausa **solo local** (marca en el teléfono, reanudable, sin estado servidor; el supervisor no la ve); **(b)** campo/evento aditivo `pausedAt` en la API. Recomendación: **(a) al inicio**; (b) solo si el supervisor la necesita. Comportamiento: pausar no cierra ni cancela, no pierde progreso, muestra «En pausa desde…», bloquea nada de lo ya encolado, y al reanudar restituye la parada actual; sobrevive al cierre de la app. Pausa y D+R: es una preferencia local, no una acción del outbox (en (a)).

### P3 · Estrategia de evidencias (con D+R)
1. **Captura:** foto + GPS (precisión visible) + marca de tiempo del teléfono; compresión ≤ 800 KB (hoy `expo-image-manipulator`; **no** `expo-camera`, `apps/mobile/CLAUDE.md` estaba desactualizado).
2. **Durabilidad:** la foto se **copia a `queue-photos/` antes del diario** (ya existe); la visita y su foto son una unidad lógica con subida dependiente.
3. **Subida:** online → inmediata con progreso; offline → outbox; foto ausente al drenar → fallo explícito (`photo.lost`), nunca silencioso; la visita sin foto se puede conservar si el cobrador lo confirma.
4. **Integridad:** el **servidor** calcula SHA-256 sobre el archivo recibido (`uploads.service.ts:3-4,41`); el móvil no calcula hash. Se documenta que el hash autoritativo corresponde a la **foto comprimida**.
5. **Privacidad:** EXIF/GPS: se guarda la ubicación en el registro de visita, no se promete EXIF; borrar la copia local tras `CONFIRMED`; borrar todo al eliminar cuenta (P1).
6. **Límites:** fotos por visita, espacio libre (aviso), reintento ante 413/5xx.
7. **Firma:** solo D-10.

**Resto de la ficha P3 (secciones 7–17)**

| # | Contenido |
|---|---|
| 7 | Planificar/asignar rutas de otros; PDF; tracking continuo; edición de oficina; metas (no existen); acciones masivas. |
| 8 | P2 (commit), **P0-D1 y P0-D2** (D-3 A), D-7 (solo P3c; **precedida por la prueba de mapas, D-19**). |
| 9 | Existentes: `/routes*`, `/visits*`, `/uploads`, `/payments`, `/mora*`. **A pedir (aditivo, solo con tu orden):** `rev` en ruta/parada (D-14); opcional `pausedAt` (D-9b). «No encontrado» **no** requiere cambio. Sin cambios no listados. |
| 10 | route:read, route:execute, payment:write, client:contact:read, collection:read/write, catalog:read; Android: ubicación en primer plano (ya); `<queries>` para mapas/Waze/WhatsApp. **Sin** segundo plano. |
| 11 | Ruta y detalle frescos; preview y optimización (OSRM); la visita se envía en el acto con confirmación; subida de foto con progreso. |
| 12 | Ruta del día y paradas hidratadas **antes** de salir (incluye PLANNED); visita, cobro y foto en diario local; mapa con paquete descargado; **foto y GPS nunca se pierden** (`queue-photos`, `photo.lost`); continuar la jornada con señal intermitente. |
| 13 | GPS, cámara, `geo:`/`google.navigation:`/Waze, `tel:`, WhatsApp, notificación (cambio de ruta), deep link `/rutas/...`. |
| 14 | Nueva Arq. (P0-D); proveedor de tiles (D-7); paquetes pesados; ~40 paradas en gama baja (R-15 → `ViewAnnotation`/capas); cambios web simultáneos sin `rev` (409 imprevistos); cobro duplicado por reintento (mitigado por `Idempotency-Key`); **no probar sin teléfono real**. |
| 15 | Matriz `METODO §6` sobre: iniciar, visitar, cobrar, evidencia, cerrar. Específicas: V-3.1 jornada completa **sin señal** y sube todo al reconectar sin duplicar; V-3.2 corte de señal **durante** el cobro; V-3.3 supervisor cancela/reordena con ruta activa; V-3.4 GPS denegado; V-3.5 foto perdida → aviso; V-3.6 `unauthenticated` en cada paso; V-3.7 paquete offline: mapa visible en modo avión; V-3.8 rendimiento con 40 paradas; V-3.9 parada añadida/retirada por la web; V-3.10 cambio de la web con visita abierta; V-3.11 pausa y reanudación con cierre forzado; V-3.12 «No lo encontré» con y sin red; V-3.13 evidencia: corte tras la foto, foto ausente, doble envío. |
| 16 | Un cobrador completa una ruta de 20 paradas en modo avión y todo sube sin pérdidas ni duplicados; ve el mapa sin red; navega con un toque; los cambios del supervisor se muestran o explican; los indicadores del día son correctos. |
| 17 | G4 por entrega (P3a…P3f) → `f16/p3a-…` etc. → G5 → G6 → G7; cada entrega la valida la usuaria antes de abrir la siguiente. |

## P4 · AGENDA NATIVA (eje 2) — ficha ampliada
| # | Contenido |
|---|---|
| 1 | Menos visitas y llamadas olvidadas; que la agenda viva donde el cobrador ya mira (calendario, notificaciones). |
| 2 | Recordatorio fiable aunque Kobrax esté cerrada; llamar, escribir o navegar desde la gestión sin copiar datos. |
| 3 | `agenda/*`, `new-task-modal.tsx`. |
| 4 | Agenda completa, recordatorios locales (`agenda-reminders.ts`), deep link a `/agenda/<id>`, `tel:`/`wa.me`/`geo:` (A-1…A-8). |
| 5 | **A-3** nombre del cliente en pantalla de bloqueo; **A-5** sin calendario nativo; **A-6** zona horaria; sin acciones en la notificación; sin permiso de alarma exacta (entrega aproximada por Doze); recordatorios solo se reprograman al abrir/hidratar (sin tareas de fondo). |
| 6 | **Orden de prioridad (v3):** 1.º **Capa A** (acciones directas desde la actividad: llamar, WhatsApp con plantilla, navegar, compartir) · 2.º **Capa B** (avisos sin información sensible) · 3.º **Capa C-1** (exportación **voluntaria**). **Capa A** **M**. **Capa B** (aviso local): contenido sin PII por defecto + preferencia (D-13); acciones en la notificación (Llamar/Navegar) **N**; deep links a cliente/crédito/ruta/visita **M**; revisar zona horaria. **Capa C** (calendario): **C-1** «Añadir al calendario» **por acción del usuario** con el formulario del sistema (API de `expo-calendar` que abre el editor del calendario, **sin permiso**; nombre exacto de la función a verificar en el G1 de P4), título genérico y deep link en la descripción **N**. **Limitación que se documenta en la UI y en el manual: C-1 es una exportación de una sola vez, NO una sincronización.** No hay sincronización bidireccional garantizada: Kobrax no recibe aviso de cambios hechos en el calendario, normalmente no conserva el `eventId` (en Android el formulario no lo devuelve de forma fiable — **D**: verificar), por lo que editar o cancelar la gestión en Kobrax **no** actualiza ni borra el evento ya exportado, y exportar dos veces crea dos eventos. Mitigaciones: botón «Añadir» solo si no se exportó antes (marca local), texto «Si cambias la fecha, edítala también en tu calendario». **C-2 (solo si D-12b lo aprueba tras uso real; sentido único Kobrax→calendario, no bidireccional)**: calendario propio «Kobrax» con `READ/WRITE_CALENDAR`, sentido único Kobrax→calendario, tabla local `agenda_item_id ↔ event_id`, reconciliación al abrir, cancelar en Kobrax borra el evento, evento borrado fuera → «ya no está en tu calendario» (no se recrea), ediciones externas ignoradas, sin duplicados (clave de dedupe por `agenda_item_id`), consentimiento explícito. |
| 7 | Sincronización **bidireccional**, lectura de eventos ajenos, `READ_CONTACTS`, `SCHEDULE_EXACT_ALARM` (decisión aparte: 15 min con entrega aproximada es aceptable para visitas), asignar a otros, contactos. |
| 8 | P2; P3 (rutas y deep links). |
| 9 | Existentes (`/agenda*`). Sin cambios de API. |
| 10 | Android: `POST_NOTIFICATIONS` (ya); **C-1: ninguno**; **C-2: `READ_CALENDAR`+`WRITE_CALENDAR`** con declaración y texto de privacidad; `<queries>` para mapas/WhatsApp. API: agenda:read/write. |
| 11 | La agenda se actualiza; creación inmediata; calendario con el cambio. |
| 12 | Todo local: agenda cacheada; avisos programados; eventos escritos al calendario sin red; cola de acciones; al reconectar solo sincroniza el servidor. |
| 13 | Notificaciones locales con acciones, deep links, calendario nativo, `tel:`, `wa.me`, mapas, compartir. |
| 14 | Privacidad del calendario (lo leen otras apps); duplicados si se reinstala (mitigar: borrar eventos propios al cerrar sesión/eliminar cuenta, o reconciliar por `agenda_item_id` en `extendedProperties`/descripción — **D**: verificar en `expo-calendar`); desfase de hora; Play puede pedir justificación por `READ_CALENDAR` (**D**: política no verificada); batería/Doze. |
| 15 | V-4.1 permiso denegado → capa B sigue; V-4.2 sin red; V-4.3 evento borrado fuera; V-4.4 editar la gestión → se actualiza el evento; V-4.5 no se duplica al reabrir/reinstalar; V-4.6 notificación en pantalla de bloqueo **sin** nombre; V-4.7 deep link desde calendario; V-4.8 reinicio del teléfono. |
| 16 | Una gestión creada sin señal avisa a la hora con la app cerrada, se añade al calendario, abre la pantalla correcta y no muestra datos del cliente en pantalla de bloqueo. |
| 17 | G4 por capa (A, B, C-1, C-2) → rama → G5 → G6 → G7. |

## P5 · Clientes y créditos
| # | Contenido |
|---|---|
| 1 | Datos de cliente y crédito correctos y seguros en campo. |
| 2 | Ficha confiable; alta con oficina sin 422; evidencias del legajo. |
| 3 | `cartera/*`, `client-form.tsx`, `credit-terms-fields.tsx`. |
| 4 | Alta/edición con ids, legajo, `otherCredits`, duplicados enmascarados, oficina (`office-choice.ts`). |
| 5 | F14·F8 **sin probar en teléfono**; `PII_MOBILE_MASK` apagado (`env.validation.ts:25`); sin `fileId` (W-5); hidratación > 150 fichas. |
| 6 | Verificación en teléfono real de F14·F8; `fileId` y enlaces firmados para comprobantes (MQ); preparar `PII_MOBILE_MASK` con versión mínima (R-6). |
| 7 | Importación (se congela, #39); edición de garantes en cola. |
| 8 | P2. |
| 9 | `/clients/*`, `/credits`, `/files/:id/link`. Sin cambios de API. |
| 10 | client:read/write/create, credit:read/create, client:pii:read/client:contact:read. |
| 11 | Búsqueda en línea con duplicados. |
| 12 | Búsqueda local, alta con ids, cola. |
| 13 | Cámara, compartir. |
| 14 | Enmascarar PII en caché local; versiones viejas incompatibles. |
| 15 | Matriz + V-5.1 alta con oficina (1 y varias) · V-5.2 máscara de PII · V-5.3 enlace firmado vence. |
| 16 | F14·F8 aprobado en teléfono; ver comprobantes por enlace firmado. |
| 17 | G4 → `f16/p5-clientes` → G5 → G6 → G7. |

## P6 · Mora y WhatsApp
| # | Contenido |
|---|---|
| 1 | Más contacto efectivo y gestiones registradas. |
| 2 | Escribir por WhatsApp con el mensaje correcto y que quede registrado, aun sin señal. |
| 3 | `send-whatsapp-dialog.tsx`, `mora/[creditId]/ficha-gestion.tsx`. |
| 4 | Ficha de mora completa; `wa.me` sin mensaje en 3 pantallas (R-6); componente mínimo de P3. |
| 5 | Plantillas solo en web; R-2 (rastro vs gestión pendiente) sin decidir. |
| 6 | Ampliar `whatsapp-template-sheet` a ficha de mora, cliente y mapa; gestión `WHATSAPP` pendiente creada sin señal; reglas de bloqueo (variable sin resolver, número 8–15 dígitos); promesas y notas alineadas. |
| 7 | Categorías de mora (EW); acciones masivas. |
| 8 | P3 (componente), P2. |
| 9 | `GET /catalogs/WHATSAPP_TEMPLATE`, `POST /mora/:id/activities` (`templateCode`, `id`). Sin cambios. |
| 10 | catalog:read, collection:write. |
| 11 | Plantilla fresca. |
| 12 | Plantillas en caché; gestión pendiente en cola. |
| 13 | WhatsApp (`wa.me`), `<queries>`. |
| 14 | WhatsApp no instalado; numeración local. |
| 15 | V-6.1 sin señal crea gestión; V-6.2 sin WhatsApp instalado; V-6.3 variable sin resolver bloquea. |
| 16 | Mensaje con plantilla enviado y gestión registrada, con y sin señal. |
| 17 | G4 → `f16/p6-mora-whatsapp` → G5 → G6 → G7. |

## P7 · Pagos
| # | Contenido |
|---|---|
| 1 | Cobrar y dar constancia. |
| 2 | Comprobante al deudor; QR de cobro. |
| 3 | `pagos/*`, `payment-actions.tsx`, `pagos/solicitudes/nueva`. |
| 4 | Registro idempotente, comprobante, N° de recibo, QR manual. |
| 5 | Solicitudes de pago **sin** `id` idempotente (W-6); no hay endpoint de comprobante (**D**). |
| 6 | Decidir y, si se aprueba, solicitudes de pago desde móvil (**requiere API aditiva con `id`**, R-4); compartir comprobante (D, #20). |
| 7 | Confirmar/rechazar (EW). |
| 8 | P2, R-4. |
| 9 | `POST /payment-requests` (+`id`, a pedir), `GET /payments`. |
| 10 | payment:write; no payment:approve. |
| 11-12 | Cobro directo con `Idempotency-Key`; solicitud solo online hasta tener `id`. |
| 13 | Compartir (share sheet), WhatsApp. |
| 14 | Duplicar cobros; fugas de datos al compartir. |
| 15 | V-7.1 cobro duplicado imposible tras corte; V-7.2 solicitud con `id` repetida. |
| 16 | Decisiones R-4/#20 cerradas y cumplidas. |
| 17 | G4 → `f16/p7-pagos` → G5 → G6 → G7. |

## P8 · Notificaciones y push
| # | Contenido |
|---|---|
| 1 | Enterarse de lo que cambia (ruta, promesa, vencidas). |
| 2 | Aviso fiable. |
| 3 | Campana web. |
| 4 | Campana, push FCM opcional, avisos locales. |
| 5 | Push sin `google-services.json` no existe; foreground no refresca (R-16). |
| 6 | FCM de punta a punta; canales Android 13+; push que dispara refetch (apoya P3d); enlace a ajustes del sistema. |
| 7 | Preferencias propias. |
| 8 | P4. |
| 9 | `/notifications/devices`. |
| 10 | POST_NOTIFICATIONS. |
| 11-12 | Online recibe; offline se muestra al volver. |
| 13 | FCM, canales. |
| 14 | `google-services.json` fuera del repo; Doze. |
| 15 | V-8.1 push con app cerrada; V-8.2 deep link. |
| 16 | Push llega y navega. |
| 17 | G4 → `f16/p8-push` → G5 → G6 → G7. |

## P9 · Mi desempeño y workspace
| # | Contenido |
|---|---|
| 1 | Control y motivación del cobrador. |
| 2 | Ver su día y su semana. |
| 3 | `/analytics/*`, F15 workspace. |
| 4 | `summarizeDay`; sin `/analytics`; sin `workspace`. |
| 5 | W-3, W-8. |
| 6 | KPIs personales con `/analytics/summary`, `/collection-trend`, `/agenda-summary` (**I**: acotación «mis créditos» por confirmar); respetar `workspace` solo donde hay regla; cuidado con Rutas (O-1). |
| 7 | Metas (no existen), comparativos, onboarding/guías. |
| 8 | P2. |
| 9 | `/analytics/*`, `/auth/me.account.workspace`. |
| 10 | report:read. |
| 11-12 | Caché con fecha («al 14:20»). |
| 13 | — |
| 14 | Datos de otros cobradores si la API no acota (verificar). |
| 15 | V-9.1 la API acota; V-9.2 workspace nunca autoriza. |
| 16 | KPIs correctos y acotados. |
| 17 | G4 → `f16/p9-desempeno` → G5 → G6 → G7. |

## P10 · Gestión en el móvil: revisión de la matriz
Objetivo: **no ampliar**, pero revisar las filas PD de `MATRIZ-WEB-MOVIL.md` (#5, #8, #13, #18, #20, #29, #39, #41) con datos de uso. Entregable: matriz actualizada y, solo si hay orden, planes puntuales. Contratos/permisos/offline/riesgos: se evalúan por fila. Sin API ni código por defecto. Gates: G7 de documentación.

## P11 · Cierre y deuda
Objetivo: dejar el móvil mantenible. Alcance: lint real; tests de pantallas (`app/**`) y de rutas (R-20); corregir `apps/mobile/CLAUDE.md` (T-DOC-1); `BUILD-PLAN §5` y `ui-screen-map §1`; reproducir `easeTo`; documentar cómo publicar una actualización (firma, versionado, pistas); rotación de pines SSL antes de **2027-09-30** (X-4). Verificación: `tsc`, `jest`, `expo-doctor`. Gates G4–G7 normales.
