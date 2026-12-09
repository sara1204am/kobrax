# F16 · VERIFICATIONS (registro de verificación, plantilla T5)

> Sin salida pegada, la fila no cuenta. Lo que requiere teléfono real figura **NO VERIFICADO** hasta que la usuaria lo ejecute.

## P0-A · Protección de los datos locales — rama `f16/p0a-datos-locales` (2026-11-19)

| Fecha | Fase | Qué se verificó | Comando | Resultado (salida) | PASS/FAIL | Quién |
|---|---|---|---|---|---|---|
| 2026-11-19 | P0-A | **Línea base** antes de tocar nada | `cd apps/mobile && npx tsc --noEmit; npx jest` | `tsc`: sin salida (0 errores). `Test Suites: 89 passed, 89 total · Tests: 1053 passed, 1053 total` | PASS | agente |
| 2026-11-19 | P0-A | **Final**: móvil completo | `cd apps/mobile && npx tsc --noEmit; npx jest` | `tsc`: sin salida (0 errores). `Test Suites: 95 passed, 95 total · Tests: 1099 passed, 1099 total` (tras las correcciones del code review) | PASS | agente |
| 2026-11-19 | P0-A | Regresión web (`packages/shared` no se tocó) | `cd apps/web && npx tsc --noEmit` | sin salida (0 errores) | PASS | agente |
| 2026-11-19 | P0-A | **V-A1** migrar fixture v3 (28 `QueueKind` + fila sellada `enc1:` + tipo desconocido + `idmap:*`) con SQLite real; **V-A4/V-A5-parcial/V-A6** (op_id = idempotency_key, fila sellada intacta) | `npx jest src/db-migrations` | `√ 100 % de filas, mismo id/usuario/tipo/payload/clave/intentos/error/fecha; op_id y seq rellenados; mapas de ids intactos` · `√ es idempotente` · `√ instalación nueva … NO hace respaldo` · `√ un mismo usuario y varios usuarios…` · `√ ALL_QUEUE_KINDS coincide con el QueueKind real` | PASS | agente |
| 2026-11-19 | P0-A | **V-A2** muerte inyectada en **cada** sentencia de la migración (incluye respaldo, diario, ALTER, rellenos, índice, `user_version`) → la base queda como estaba y al reabrir completa sin perder filas ni mapas | `npx jest src/db-migrations` | `√ muerte en CADA sentencia de la transacción: la base queda como estaba (atómico) y al reabrir se completa con cero pérdidas (14330 ms)` · `√ si el respaldo falla…` · `√ si el respaldo no coincide en filas…` · `√ sin espacio…` | PASS | agente |
| 2026-11-19 | P0-A | **V-A3** migración que falla: revierte todo, anota solo el tipo de error, modo seguro, tope de intentos, app nueva reintenta; conteos de cola y `idmap` verificados dentro de la transacción | `npx jest src/db-migrations` | `√ revierte TODO lo que hizo, anota solo el tipo de error…` · `√ tras 2 intentos … NO vuelve a intentar; una app nueva sí` · `√ una migración que pierde una fila…` · `√ …borra un mapa de ids…` | PASS | agente |
| 2026-11-19 | P0-A | **V-A10 (parte agente)** versión futura / marca ilegible: modo seguro **sin una sola escritura**; marca heredada `'3'` se conserva (APK anterior no borra) | `npx jest src/db-migrations` | `√ user_version mayor… SIN escribir una sola sentencia` · `√ marca heredada mayor que 3…` · `√ marca heredada ilegible…` · `√ esquema de desarrollo viejo… SOLO el caché` · `√ un APK anterior… la marca sigue en 3` | PASS (con APK real: **NO VERIFICADO**) | agente |
| 2026-11-19 | P0-A | **V-A9 (parte lógica)** una sola apertura; migración completa antes de cualquier consulta de 5 consumidores concurrentes | `npx jest src/db-open-order` | `√ cinco consumidores a la vez: una sola apertura y la migración completa va antes…` | PASS (concurrencia nativa: **NO VERIFICADO**) | agente |
| 2026-11-19 | P0-A | **Modo seguro** (migración fallida con base v3 intacta: la cola sigue; versión futura: cola bloqueada sin escrituras) | `npx jest src/db-safe-mode` | `√` ×3 | PASS | agente |
| 2026-11-19 | P0-A | **G6 code review** (nivel medio, 10 hallazgos; ver `plans/P0-A` §17.1) | `/code-review medium f16/p0a-datos-locales` | 9 corregidos, 1 aceptado con justificación; correcciones re-verificadas con la suite completa y `prebuild` | PASS (sin hallazgos abiertos sin justificar) | agente |
| 2026-11-19 | P0-A | **V-A5** verificador de fotos faltantes/huérfanas/ilegibles/llave (solo contadores, no borra) | `npx jest src/db-verify` | 5 pruebas `√` (todo en su lugar · faltante+huérfana · ilegibles y sin llave · anidadas y solo números · sin carpeta) | PASS (con fotos reales en teléfono: **NO VERIFICADO**) | agente |
| 2026-11-19 | P0-A | **V-A11** reglas de repo: `SCHEMA_VERSION = LATEST_VERSION`; migraciones contiguas; `DELETE FROM queue/meta`/`DROP TABLE` solo en `dequeue` y `resetForTests`; `resetForTests` solo en jest; el adaptador de pruebas no entra a la app; el migrador solo borra `cache` | `npx jest src/db-rules` | `√` ×7 | PASS | agente |
| 2026-11-19 | P0-A | **V-A12** reglas de respaldo: pruebas unitarias del plugin y `expo prebuild` limpio (sandbox fuera del repo, con el `app.json` y el plugin de la rama) | `npx jest plugins` · `cd <sandbox>/apps/mobile && CI=1 npx expo prebuild --platform android --no-install` | jest: `Test Suites: 2 passed · Tests: 26 passed`. Manifiesto generado: `android:allowBackup="true"`, `android:networkSecurityConfig="@xml/network_security_config"`, **`android:dataExtractionRules="@xml/data_extraction_rules"`**, **`android:fullBackupContent="@xml/full_backup_content"`**; `res/xml/` = `data_extraction_rules.xml`, `full_backup_content.xml`, `network_security_config.xml`; `<cloud-backup>` y `<device-transfer>` excluyen `root, file, database, sharedpref, external` **y** `device_root, device_file, device_database, device_sharedpref` (8 coincidencias `device_` en `data_extraction_rules.xml`, 0 en `full_backup_content.xml`) | PASS (efecto real de las reglas en un teléfono: **NO VERIFICADO**) | agente |
| — | P0-A | **V-A7** actualización real con cola pendiente: sube todo una sola vez; tiempos de migración y de `VACUUM INTO` en Android | APK de desarrollo | — | **NO VERIFICADO** | **usuaria** |
| — | P0-A | **V-A8** dos actualizaciones seguidas, una con la app cerrada a la fuerza durante el primer arranque | APK de desarrollo | — | **NO VERIFICADO** | **usuaria** |
| — | P0-A | **V-A10 (real)** APK anterior sobre base nueva no borra; APK nuevo sobre versión futura → modo seguro | dos APK | — | **NO VERIFICADO** | **usuaria** |
| 2026-12-02 | P0-A | **V-A10 (real, 1.ª mitad)** APK de `dev` (release) instalado encima del de P0-A en Samsung A25 (SM-A256E), Android 16 | `adb install -r kobrax-1.1.0-10100-release-arm64-dev-previo.apk` | `Success`; `firstInstallTime` sin cambios; la usuaria: «me pidió huella y sigue iniciada, funciona normal»; logcat sin errores de la app. No se comprobó con cola pendiente | PASS parcial (apertura y sesión); «versión futura → modo seguro» **NO VERIFICADO** en teléfono | usuaria + agente |

### Lo que estas pruebas NO prueban (límites honestos)
- `node:sqlite` es SQLite 3.51.3 de escritorio; el teléfono usa 3.45.3 compilado por `expo-sqlite`. Se valida la **lógica** (atomicidad, conteos, reanudación), no el binario.
- `db-backup.ts` (`VACUUM INTO` sobre una ruta `file://`, `getFreeDiskStorageAsync`, abrir el respaldo con `openDatabaseAsync`) **no se ejecutó en ningún teléfono**: es **D** hasta V-A7.
- La concurrencia real entre la conexión principal y la de `withExclusiveTransactionAsync` de `expo-sqlite` (deadlock de `db.ts:276-283`) solo se prueba en teléfono.
- El manifiesto fusionado del AAB (permisos añadidos por librerías) no se inspeccionó; el de `prebuild` sí.

### Hallazgos durante las pruebas en teléfono (2026-12-02)
- **Offline, APK de `dev` (pre-P0-A), reportado por la usuaria:** (1) el dashboard se queda cargando; (2) al registrar en agenda no aparecen los clientes. Las pantallas (`app/(tabs)/index.tsx`, `app/agenda/crear.tsx`) no cambian en P0-A, así que no es una regresión de la fase. Causa **sin investigar**; contradice `PRINCIPIOS §1` → candidato a P2/P4.
- **Build release con P0-A:** `:app:lintVitalRelease` falla (8 errores `FullBackupContent`, dominios `device_*` en `data_extraction_rules.xml`, generado por `plugins/with-backup-rules.js`). Los APK de prueba se compilan con `-x lintVital*`. Sin determinar si el error es de las reglas o de la herramienta. **Abierto.**
- **V-A7 · 2026-12-02 · FALLA / EN INVESTIGACIÓN:** APK `dev-previo` offline con «1 pendiente» → `adb install -r` del APK P0-A, sin red. La fila sigue en la cola (`queueRows: 1`) pero es ilegible (`unreadable: 1`, `keyPresent: true`) y en Pendientes aparece como «Pago cobrado · No soportado». No se envió ni se descartó. Causa **sin determinar**: no se comprobó si ya era ilegible antes de actualizar. P0-A **no** puede cerrarse con esto abierto.
- **Offline, arranque en frío (previo a P0-A, según la usuaria):** la app queda en «Trabaja sin conexión» con «Reintentar» y «Cerrar sesión», sin botón para seguir trabajando (`app/(app)/offline.tsx`).
- **Causa raíz de V-A7 · 2026-12-02 (previa a P0-A):** `at-rest.ts` descifra con `bytesToUtf8` de `@noble/ciphers`, que usa `TextDecoder`; el Hermes del APK no lo define (`libhermes.so`: `TextEncoder` 6 apariciones, `TextDecoder` 0; sin polyfill). Se cifra bien y no se puede descifrar: `open()` devuelve `null`. Reproducido en Node borrando `globalThis.TextDecoder` (`TextDecoder is not defined`). Las pruebas pasan porque Node sí lo tiene. Presente desde `8864766` (2026-10-10), también en `dev` y `main`. Afecta a la cola (nada guardado offline se puede enviar) y al caché cifrado. Las filas no descartadas son recuperables (texto cifrado intacto y llave presente). Sin corregir.
- **Corrección · 2026-12-02 (sin commit):** `at-rest.ts` decodifica UTF-8 sin `TextDecoder`; prueba nueva en `at-rest.test.ts` (falla antes, pasa después). `npx jest`: 95 suites / 1100 pruebas; `tsc` móvil limpio. APK `…f16-p0a-fix1.apk` instalado encima (offline) en el SM-A256E: al arrancar ya no sale «datos locales: revisar». La fila de prueba figuraba «Rechazado» y la usuaria la descartó: **envío al servidor aún NO VERIFICADO**.
- **Envío con la corrección · 2026-12-02:** pago registrado offline en el APK `fix1` → «Pago cobrado · En espera», legible tras cerrar y reabrir la app (sin aviso en logcat) → con red, la usuaria: «se subió». Que figure **una sola vez** en el servidor: pendiente de su confirmación.
- **Llegada al servidor · 2026-12-02:** la usuaria confirma que el pago (4070) aparece en el sistema y responde «sí» a que hay uno solo. Verificado por ella, no por el agente. **PASS** del envío offline → una sola vez con `fix1`. Falta: pendiente guardado por `dev-previo` que sobreviva a la actualización (V-A7) y V-A8.
- **V-A7 con fila escrita por `dev-previo` · 2026-12-02:** actualizada a `fix1` sin red, la fila se conserva pero queda «Rechazado» (la versión con el fallo la marcó como no soportada, `attempts=99`); el envío automático la salta. Según la usuaria, un registro nuevo «sube bien».
- **Corrección 2 (sin commit):** `drain` envía solo lo marcado rechazado por «no se podía leer» cuando ya se lee (`sync.service.ts`, `rejection.ts`); 2 pruebas nuevas (una falló antes del cambio). 95 suites / 1102 pruebas, `tsc` móvil limpio. APK `…fix2`: **recuperación automática NO VERIFICADA en teléfono**.
- **Recuperación automática en teléfono · 2026-12-02 — PASS (según la usuaria):** `dev-previo` offline con pendiente «No soportado» → `adb install -r` de `fix2` sin red → con red, sin tocar «Reintentar», el pendiente desapareció y figura una sola vez («sí»). Queda cubierto V-A7 en lo que respecta a conservar y entregar la cola; no se midieron tiempos de migración/respaldo (la base ya estaba migrada). **V-A8 sigue NO VERIFICADO.**
- **Lint de release · 2026-12-02 — RESUELTO:** la documentación de Android Developers (autobackup) admite `device_*` en `data-extraction-rules`; el `FullBackupContent` del lint no. Se silencia solo esa comprobación en ese XML (`tools:ignore`), sin quitar exclusiones. `assembleRelease` con lint activado: exit 0; `jest plugins` 27/27. El manifiesto fusionado del AAB y el respaldo real siguen **NO VERIFICADOS**.
- **Lectura sin conexión con `fix2` · 2026-12-03 (según la usuaria, SM-A256E):** el dashboard carga; agenda → elegir cliente de demo funciona con y sin red tras la descarga de las 10:22. El fallo previo («Sin conexión — no se pudo cargar el cliente») con otro intento: **no reproducido**, causa sin determinar. Observado en el código: la descarga baja todo cada vez y corta en 150 clientes (`sync/hydrate.ts`, `MAX_FICHAS`).
- **V-A8 · 2026-12-03 · PASS con límite (SM-A256E):** app desinstalada → `dev-previo` (hash verificado) → login → pago de Bs 11 sin red, «No soportado» (visto por el agente) → `install -r` de `fix1` sin red, 8 aperturas con `am force-stop` entre 0,3 y 2,8 s → `install -r` de `fix2` y arranque. logcat sin `FATAL EXCEPTION` ni errores de `ReactNativeJS`; la fila quedó «En espera» (visto por el agente). Con red, según la usuaria: «aparece una sola vez» en la web. **Límite:** no se pudo comprobar que algún cierre cayera dentro de la migración. No se midieron tiempos.
- **Descarga sin conexión incompleta · 2026-12-03 (observado, sin causa confirmada):** «Mesa Verde» no se podía elegir en agenda sin red; en el teléfono había 28 créditos en cartera y 21 fichas de mora. En el código, `sync/hydrate.ts` salta sin avisar un cliente que responde con error y marca el paso como correcto. No es de P0-A; **abierto**.
- **Revisión de código de las correcciones (`8c7eb85~1..35fc041`) · 2026-12-03:** dos fallos confirmados: una fila recuperada con un fallo pasajero no volvía a reintentarse, y seguía mostrando «Rechazado»/«Descartar» hasta enviarse. Corregido al leer la fila (`pendingActions` + `db.clearFailure`); 95 suites / 1104, `tsc` móvil. **Sin probar en teléfono.** Riesgo de duplicado si el pago se recargó a mano: aceptado por la usuaria (solo hay pruebas suyas).
- **Cierre de P0-A · 2026-12-03:** `fix3` instalado encima en el SM-A256E (hash igual al archivo, logcat sin errores; la usuaria: «abre bien»). Sobre `f5ef47d`: `npx jest` 95 suites / 1104; `db-migrations|db-open-order|db-safe-mode|db-verify|db-rules|plugins|at-rest` 8 / 75; `tsc --noEmit` móvil y web sin salida. Las filas «NO VERIFICADO» de arriba para V-A7 y V-A8 quedan superadas por las entradas del 2026-12-02/03. **P0-A cerrada** (`plans/P0-A` §19).

## 2026-12-03 · P0-B salto 52 (T1, T2) · `f16/p0b-sdk52` con P0-A mergeada

| Qué | Resultado | Estado |
|---|---|---|
| `tsc --noEmit` móvil y web | exit 0 | PASS |
| `jest` móvil | `Test Suites: 95 passed, 95 total` · `Tests: 1104 passed, 1104 total` | PASS |
| `vitest run` web | `Test Files 161 passed (161)` · `Tests 1663 passed (1663)` | PASS |
| `pnpm build` web | termina y lista las rutas | PASS |
| `expo-doctor` | `17/18 checks passed`; falla Metro (`watchFolders`, `disableHierarchicalLookup`) | **FAIL** (abierto) |
| `prebuild --clean` + `assembleRelease` arm64 | `BUILD SUCCESSFUL in 35m 32s` | PASS |
| `aapt` | `minSdk 24`, `targetSdk 34`, `compileSdk 35` (36 llega en el salto 54) | informativo |
| Permisos y reglas de respaldo/pinning vs APK `fix3` | idénticos | PASS |
| Teléfono (T3) · push remoto (sin `google-services.json`) | sin probar | pendiente |

**T3 (2026-12-03, usuaria, Samsung SM-A256E):** instalado encima de `fix3` (`adb install -r`, datos conservados) y reporta «ya probé, todo funciona». Sin detalle por paso. Push remoto y rechazo de certificado ajeno **no probados**.

## 2026-12-03 · P0-B salto 53 (T4–T6) · `f16/p0b-sdk53`

| Qué | Resultado | Estado |
|---|---|---|
| Web `tsc` · `vitest` · `build` (Next 15.5.29, React 19.0.0) | exit 0 · 161 archivos / 1663 · 126 páginas | PASS |
| Web `next start` sin API | públicas 200; panel sin sesión 307 a login | PASS (sin sesión iniciada) |
| `pnpm audit --prod` | 65 high / 2 critical (en `dev`: 97 / 7); ninguno por `web`, `next` o `react` | informativo |
| Móvil `tsc` · `jest` | exit 0 · 95 suites / 1104 | PASS |
| `expo-doctor` | 18/18 | PASS |
| APK, 1.er intento | FALLÓ: Metro no resolvía `@kobrax/shared` con `EXPO_NO_METRO_WORKSPACE_ROOT=1`; corregido | corregido |
| APK arm64 release | compilado; `targetSdk 35`, arquitectura vieja | PASS |
| Permisos y reglas vs APK 52 | mismas reglas de respaldo/pinning; 2 permisos menos (`ACTIVITY_RECOGNITION`, `READ_GSERVICES`) | PASS |
| Web en pantalla con sesión · teléfono (T7) | sin probar | pendiente |

**T7 teléfono, salto 53 (2026-12-07, usuaria):** probó el APK y reporta «funciona». Sin detalle por paso; push remoto y rechazo de certificado ajeno **no probados**. Falta la web en pantalla con sesión (login, panel, cartera, registrar pago).

**T7 web en pantalla, salto 53 (2026-12-07, usuaria):** con la web (Next 15.5.29, React 19) y la API levantadas desde `f16/p0b-sdk53` sobre la base de desarrollo, la usuaria reporta «todo funciona». Sin detalle por paso. **T7 cerrado** (teléfono y web). Nota de entorno: en el worktree hay que copiar `.env` y construir `packages/database` (`db:generate` + `build`) y `packages/shared` antes de arrancar la API.

## 2026-12-07 · P0-B salto 54 (T8–T10) · `f16/p0b-sdk54`

| Qué | Resultado | Estado |
|---|---|---|
| Móvil `tsc --noEmit` · web `tsc --noEmit` | exit 0 · exit 0 | PASS |
| `jest` móvil | 95 suites / 1104 pruebas | PASS |
| `expo-doctor` | 18/18 (con `react-native-reanimated` en `expo.install.exclude`) | PASS |
| APK arm64 release | `BUILD SUCCESSFUL`; 1.º intento falló: Reanimated 4 exige Nueva Arq.; 2.º: faltó `EXPO_NO_METRO_WORKSPACE_ROOT=1` en Gradle | PASS (3.er intento) |
| V-B3 `aapt` | `targetSdkVersion=36`, `compileSdk=36`, `minSdk=24` | PASS |
| V-B4 16 KB | 17 `.so` arm64: `p_align` = 0x4000 en todos; `zipalign -c -P 16` verificado | PASS |
| Permisos vs APK 53 | 35 permisos, idénticos | PASS |
| Web `vitest` / `build` con React 19.1.0 | sin repetir | pendiente |
| Teléfono: V-B5, V-B6, V-B7, V-B8, edge-to-edge | sin probar | pendiente (usuaria) |

**Desviación:** SDK 54 trae Reanimated 4, que exige Nueva Arquitectura; se fija Reanimated 3.19.5 (nadie lo importa en `src`/`app`; solo el plugin de Babel). La Nueva Arq. sigue en P0-D1. APK: `kobrax-1.1.0-10100-release-arm64-f16-p0b-sdk54.apk`.

## 2026-12-08 · P0-B salto 54 · revisión (G6) y prueba en teléfono (SM-A256E)

| Qué | Resultado | Estado |
|---|---|---|
| `/code-review` medio de `f16/p0b-sdk52..f16/p0b-sdk54` | 3 importantes + 4 menores; todos atendidos salvo la prueba de insets, que se corrigió tras verla en teléfono | PASS |
| FlashList 2.0.2 exige Nueva Arq. (`newArchEnabled=false`) | vuelto a 1.8.3 (`f155f91`); `react-test-renderer` 19.1.0 | corregido |
| Menores: `displayBehavior` sin `shouldShowAlert` (con prueba) · `file-size.ts` (aviso si falta `size`) · `cookies()` una vez en `bff.ts` · pruebas web con `params` como `Promise` · `metro.config.js` con `nodeModulesPaths` | `jest` móvil 97 suites / 1109 · `vitest` zonas tocadas 49 archivos / 631 · `tsc` limpio | PASS |
| APK compilado sin `EXPO_PUBLIC_API_URL` (apuntaba a `127.0.0.1`, «sin conexión») | Gradle no invalida el bundle por una variable de entorno: hay que borrar `createBundleReleaseJsAndAssets` y comprobar la URL dentro del bundle antes de instalar | corregido; trampa registrada |
| Edge-to-edge: hojas, modales y pantallas con pie quedaban bajo la barra de navegación | `BottomSheet` con `SafeAreaProvider`, margen inferior y `KeyboardAvoidingView`; pila de pantallas con `paddingBottom` de los insets; teclado `padding` en Android (`9586212`) | corregido |
| Teléfono (usuaria, 2026-12-08, APK final): nueva gestión → agregar dirección, crear ruta, invitar | «funciona bien ahora» | PASS (según la usuaria) |
| V-B5 push remoto · V-B6 certificado ajeno · V-B7 fotos de 51 · D-20 (API 37) | sin probar / sin confirmar | pendiente |

**Web en pantalla con React 19.1.0 · 2026-12-08 (usuaria):** `pnpm build` (exit 0) y `next start` con la API local sobre la base de desarrollo; la usuaria recorrió login, módulos, cartera, pago y vuelta, y reporta «todo verificado». Sin detalle por paso. Web y API apagadas después.
