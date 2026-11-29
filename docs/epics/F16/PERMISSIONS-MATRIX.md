# F16 · PERMISSIONS-MATRIX — permisos Android, finalidad y alternativa

> 2026-11-18 · **No existe `android/` en el repo** (se genera con `expo prebuild`). **Se generó el manifiesto de `prebuild` en una carpeta temporal fuera del repo (V)** y se listaron sus permisos (§B). Aún **no** se inspeccionó el manifiesto **fusionado** del APK/AAB (librerías que añaden permisos en Gradle: p. ej. `CAMERA`, `READ_MEDIA_*`, `RECEIVE_BOOT_COMPLETED`, que **no** aparecen en el de `prebuild`). Regla: un permiso se acepta solo con ficha (`PRINCIPIOS §4`) y divulgación destacada previa (`REQUISITOS P-02`). **Verificación obligatoria (V-SEC-P1):** generar el manifiesto en una carpeta temporal fuera del repo y listar `uses-permission` con `aapt dump permissions` sobre el `.aab`/APK final; esta matriz se corrige con ese resultado. Nunca se declara «permisos auditados» sin eso.

## A. Declarados en `app.json` (V)
| Permiso | Uso real | Pantalla | Justificación | Riesgo | Alternativa / control |
|---|---|---|---|---|---|
| `ACCESS_FINE_LOCATION` | GPS de la visita/cobro (evidencia), distancia a paradas, «ir en mapa» | resultado de visita, `rutas/*`, `mapa` | Evidencia de visita exigida por el negocio | Dato sensible (ubicación precisa); Play pide divulgación destacada | Solo **primer plano** (`app.json:45`, V); precisión visible; no tracking continuo (D-11); si se deniega: `gpsFallback` existente |
| `ACCESS_COARSE_LOCATION` | acompaña a la anterior (Android 12+ permite elegir aproximada) | ídem | Requerido junto con FINE | bajo | Aceptar «aproximada»: la visita debe marcarse «sin GPS preciso» |
| `POST_NOTIFICATIONS` | avisos de agenda locales y push | agenda, notificaciones | Recordatorios | contenido en pantalla de bloqueo (V: hoy lleva nombre) | Contenido sin PII por defecto; canal con visibilidad privada |
## B. Añadidos por plugins/plantilla de Expo (V en el manifiesto de `prebuild`; el fusionado del AAB sigue **D**)
> **Presentes en el manifiesto generado (V):** `RECORD_AUDIO`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, `VIBRATE`, `INTERNET` (más los 3 de `app.json`). **Ausentes de ese manifiesto:** `CAMERA`, `READ_MEDIA_IMAGES`, `RECEIVE_BOOT_COMPLETED`, `ACCESS_NETWORK_STATE`. **Los cuatro sin uso** (`RECORD_AUDIO`, `READ/WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW`) **hay que bloquearlos** (`android.blockedPermissions`) en P0-B/P1-B.
| Permiso | Origen probable | Uso real | Riesgo | Acción |
|---|---|---|---|---|
| `CAMERA` | `expo-image-picker` | foto de visita/comprobante | Play: justificar | Mantener; usar cámara por intent si evita el permiso |
| `RECORD_AUDIO` | `expo-image-picker` (por defecto en algunas versiones) | **ninguno** | Permiso no usado → rechazo/observación de Play | **Quitar** con la opción del plugin (`microphonePermission: false`) — verificar |
| `READ_MEDIA_IMAGES` / `READ_EXTERNAL_STORAGE` | picker de galería / plantilla Expo | elegir foto de galería | Permisos de medios amplios | Preferir **Photo Picker** del sistema (sin permiso) donde exista |
| `USE_BIOMETRIC`, `USE_FINGERPRINT` | `expo-local-authentication` | desbloqueo | bajo | Mantener |
| `INTERNET`, `ACCESS_NETWORK_STATE` | núcleo / NetInfo / MapLibre | red | normal | — |
| `VIBRATE`, `RECEIVE_BOOT_COMPLETED` | `expo-notifications` | avisos | `RECEIVE_BOOT_COMPLETED` solo para reprogramar | revisar necesidad |
| `WRITE_EXTERNAL_STORAGE`, `SYSTEM_ALERT_WINDOW` | plantillas antiguas de Expo | **ninguno** | permisos de alto riesgo | **verificar y eliminar si aparecen** |
## C. Permisos candidatos de F16 (ninguno se agrega sin decisión)
| Permiso | Para qué | Estado | Alternativa preferida |
|---|---|---|---|
| `READ_CALENDAR` / `WRITE_CALENDAR` | capa C-2 de agenda | **no** (D-12b) | C-1: formulario del sistema, **sin permiso** |
| `READ_CONTACTS` | guardar/leer contactos | **no** | `tel:`/`wa.me` sin permiso; «Añadir contacto» por intent |
| `ACCESS_BACKGROUND_LOCATION` | tracking | **no** (D-11) | — |
| `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` | alarmas exactas | **no** | recordatorio con entrega aproximada |
| `FOREGROUND_SERVICE_*` | sync en segundo plano | **no** | drenaje con la app abierta |
| `QUERY_ALL_PACKAGES` | detectar apps | **no** | `<queries>` mínimas (Maps/Waze/WhatsApp) |
| `USE_FULL_SCREEN_INTENT`, `REQUEST_INSTALL_PACKAGES`, SMS, llamadas | — | **no** | — |

## D. Controles de plataforma que acompañan a los permisos
| Control | Estado hoy | Requisito |
|---|---|---|
| Divulgación destacada previa (ubicación, cámara, notificaciones) | **No existe** (la app pide el permiso directamente) | `REQUISITOS P-02` → P1-C |
| `FLAG_SECURE` / protección de capturas y «recientes» | **No existe** (grep 0, V) | S-2: decisión D-S4 |
| `allowBackup`/`dataExtractionRules`/`fullBackupContent` | **no declarados en `app.json`**; **el manifiesto generado trae `allowBackup="true"`** y ninguno de los otros dos (V, `expo prebuild` 2026-11-18) → Auto Backup activo | P0-A + D-18 ampliada (`REQUISITOS A-01…A-06`) |
| Seguridad de red (`network_security_config`) | pinning de **un** dominio, 3 pines, vence 2027-09-30 (V) | MASVS-NETWORK |
| `usesCleartextTraffic` | sin declarar; por defecto bloquea HTTP (I) | verificar; **prohibir** fallback `http://127.0.0.1` en builds de producción (V `api.ts:5`) |
