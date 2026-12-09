> ESTADO: CERRADO con límites (G5–G7, orden de la usuaria 2026-12-08). G4 PASS 2026-12-03

# Plan P0-B · Expo SDK 51 → 54 (target 36)

## 1. Objetivo
Una app que compile con **target API 36** y soporte **16 KB**, equivalente en funciones a la de P0-A, **sin cambiar la arquitectura** (`newArchEnabled:false`). 54 es transición, sin funcionalidades nuevas (D-3 = A).

## 2. Rama
Apiladas, una por salto (`RULES F16-B`), en el worktree `C:\kb-sdk`:

| Rama | Base | Contenido |
|---|---|---|
| `f16/p0b-sdk52` (existe, exploratoria) | se le **mergea** `f16/p0a-datos-locales` (sin rebase) | SDK 52 / RN 0.76 / React 18.3 |
| `f16/p0b-sdk53` (existe, a medias) | `-sdk52` ya validada | Web a Next 15 + SDK 53 + React 19, juntos |
| `f16/p0b-sdk54` (nueva) | `-sdk53` ya validada | SDK 54, target 36, 16 KB |

**Por qué la web sube dentro de la rama de SDK 53:** hay una sola versión de React en todo el monorepo (`package.json` raíz, `pnpm.overrides`; `.npmrc` `node-linker=hoisted`). SDK 52 necesita React 18.3 y Next 15 (App Router) necesita React 19: la web no puede subir antes sin romper el móvil. En `-sdk53` van en commits separados (web primero) y la rama se valida **entera**.

## 3. Estado inicial (releído el 2026-12-03)
| H | Clase | Hecho | Evidencia |
|---|---|---|---|
| H-P0B-01 | V | Móvil en `expo ~51.0.28`, RN 0.74.5, React 18.2.0 | `apps/mobile/package.json:22,41-42` |
| H-P0B-02 | V | Arquitectura vieja | `apps/mobile/app.json:10` |
| H-P0B-03 | V | React forzado a 18.2.0 para todo el monorepo | `package.json:32-34`; `.npmrc:4` |
| H-P0B-04 | V | Web en `next ^14.2.15` (instalado 14.2.35), React 18.2.0 | `apps/web/package.json:16,19` |
| H-P0B-05 | V | `next-intl` 4.13.5 admite Next 15 y React 19 | su `peerDependencies` |
| H-P0B-06 | V | Web: 10 archivos importan `next/headers` (17 llamadas a `cookies()`/`headers()`); `params` aparece en 19 `page/layout` y 70 `route.ts` | grep en `apps/web/src` |
| H-P0B-07 | V | La web usa `experimental.staleTimes` y `resolve.symlinks=false` en webpack | `apps/web/next.config.mjs:42,71` |
| H-P0B-08 | V | `expo-file-system` (API antigua) en **5 archivos**, no solo `queue-photos`: `db-backup.ts:13`, `db-verify.ts:9`, `image-cache.ts:12`, `photo.ts:8`, `queue-photos.ts:14` | grep en `apps/mobile/src` |
| H-P0B-09 | V | Manejadores de notificaciones con `shouldShowAlert` | `agenda-notifications.ts:25`, `push.service.ts:107,109` |
| H-P0B-10 | V | La rama `-sdk52` no tiene las correcciones de lectura/envío del 2026-12-03 | `git log f16/p0b-sdk52..f16/p0a-datos-locales` |
| H-P0B-11 | V (en rama) | SDK 52 compiló APK; `jest`/`tsc` no se repitieron tras `8128acc`; sin prueba en teléfono | `execution/NOCHE-2026-12-02.md §2` |
| H-P0B-12 | V (en rama) | SDK 53 con React 19 rompe `tsc` y `build` de la web; 1 prueba móvil falla | ídem §3 |
| H-P0B-13 | V | Hay `pnpm-lock.yaml` viejos dentro de `apps/mobile` y `apps/web`; el que usan CI y producción es el raíz | `ci.yml`, `deploy.sh:48` |
| H-P0B-14 | V | CI usa Node 20; la PC, Node 22.23.2; SDK 54 exige ≥ 20.19.4 | `ci.yml:39`; `node -v`; `COMPARATIVA-SDK §2` |
| H-P0B-15 | V | La web se construye en el servidor con `pnpm install --frozen-lockfile` + `pnpm build` | `infra/production/deploy.sh:48-54` |
| H-P0B-16 | D | MapLibre 10.2.1 con RN 0.81; versión exacta de Node del servidor | — se comprueban en la tarea que los toca |

## 4. Alcance / fuera de alcance
**Dentro:** saltos 52, 53, 54; web a Next 15 + React 19 (solo lo necesario para que se comporte igual); adaptaciones de librerías y plugins; target 36 y 16 KB medidos.
**Fuera:** Nueva Arquitectura, MapLibre v11, FlashList 2, Reanimated 4 (P0-D1); SDK 55+ (P0-D2); Next 16; rediseños o funciones nuevas en web o móvil; firma y Play (P0-C); descarga offline incompleta; PR del hotfix (va aparte).

## 5. Dependencias
- P0-A en G7: **cumplida** (2026-12-03, con límites).
- D-3 = A (2026-11-18): **aprobada**.
- D-22 · React 19: **aprobada 2026-12-03** («Subir la web»).
- G4 de este plan: **PASS 2026-12-03**.
- No depende de D-1, D-2, D-4, D-5, D-6.
- Rollback y límites de P0-A: `f5ef47d` no se repitió en teléfono → se repite en la prueba de SDK 52.

## 6. Archivos afectados
| Archivo | HUB | Salto |
|---|---|---|
| `apps/mobile/package.json`, `package.json` raíz, `pnpm-lock.yaml` | H16-030, H16-038 | todos |
| `apps/mobile/app.json`, `babel.config.js`, `metro.config.js` | H16-024, H16-036 | todos |
| `plugins/with-gradle-plugin-dedupe.js` (específico de RN 0.74: se verifica si aún hace falta), `with-ssl-pinning.js`, `with-backup-rules.js` | H16-024, H16-036 | todos |
| `db.ts`, `db-migrations.ts` (`withExclusiveTransactionAsync`), `db-backup.ts`, `db-verify.ts` | H16-006, H16-026 | 52, 53, 54 |
| `queue-photos.ts`, `image-cache.ts`, `photo.ts` (+ los dos anteriores: `/legacy`) | H16-028 | 54 |
| `agenda-notifications.ts`, `push.service.ts`, `app/_layout.tsx` | H16-018 | 53–54 |
| `src/maps/*` | H16-012 | todos |
| Pantallas con `SafeAreaView` o pie fijo (`ui.tsx`, `agenda`, `cobranza`, `agenda/*`) y el resto por edge-to-edge | — | 54 |
| `apps/web/package.json`, `next.config.mjs`, `src/i18n/request.ts`, `src/lib/{bff,platform-bff,auth-flow}.ts`, `src/app/**` (`params`, `searchParams`, `cookies`) | H16-038 | 53 |
| `.github/workflows/ci.yml` (versión de Node si hace falta) | H16-038 | 54 |

Entrada nueva **H16-038**: versión única de React compartida web ↔ móvil.

## 7. Invariantes
`F16-A`: online/offline de primer nivel; `shared` solo aditivo y `tsc` de móvil y web. `F16-B`: rama por salto; `SCHEMA_VERSION` no cambia; sin llaves ni `.env` en git; lo no probado en teléfono se declara. `F16-C`: ninguna actualización borra datos pendientes (T2). `F13`: B3, B4, B6, B9, B11, B13, C1–C5, D2. **D1 (alineación móvil↔web, leído 2026-12-03):** `F10/plans/alineacion-web` sigue «en ejecución, ronda 3/4», con push y pinning sin verificar en teléfono y mapas offline bloqueados. P0-B no construye nada de esa alineación; sus pruebas de push y pinning (V-B5, V-B6) pueden servir de evidencia allí. Sus ramas `f10/alineacion-*` no se mezclan en estas.

**Ficha de privacidad y seguridad:** no se recogen datos nuevos ni cambian quién, dónde, cuánto tiempo o a quién. Riesgo: permisos que añadan los plugins nuevos → se compara el manifiesto generado antes y después de cada salto; todo permiso nuevo se bloquea o se justifica con ficha. Se mantienen reglas de respaldo y SSL pinning (V-B5).

## 8. Perfiles de tenant
Afecta a los cuatro por igual (es plataforma, no hay ramificación por plan). **Gratuito individual:** sin configuración ni pantallas nuevas. Regresión en cada salto con una cuenta de un usuario: login → lista → ficha → gestión con foto sin conexión → recuperar red → envío sin duplicados → agenda → mapa. En la web (salto 53): login, panel, cartera, registrar pago y volver (dato fresco).

## 9. Riesgos
| Riesgo | Mitigación |
|---|---|
| La web cambia de comportamiento (caché de Next 15, APIs asíncronas) | codemod oficial + revisión; pruebas web, `next build` y recorrido en pantalla |
| Vulnerabilidades conocidas en versiones de React 19 / Next 15 | fijar versiones corregidas; comparar `pnpm audit --prod` contra `dev` (en CI es solo informativo, `continue-on-error`) |
| Se pierde la cola o las fotos pendientes al actualizar | V-B7 y V-B8 en cada salto, con cola real |
| MapLibre 10.2.1 no compila en RN 0.81 | se prueba en 54; si falla, **parar** y decidir (no subir a v11 sin orden) |
| La PC se queda sin memoria al compilar (ya pasó en 53) | un build a la vez, sin servidores de desarrollo abiertos |
| Producción construye la web con otra versión de Node | comprobar en el servidor antes del merge a `dev` |

## 10. Pruebas
Existentes: `jest` móvil (último registro: 95 suites / 1103 en `-sdk52`), `vitest` web (161 archivos / 1663), `tsc` de ambos, `next build`. Nuevas: solo las que cubran un cambio de código (p. ej. forma del manejador de notificaciones, rutas de `/legacy`). `jest` y `vitest` las recogen por patrón; no se toca la API (B12 no aplica).
Por salto: `expo-doctor` (V-B1) · `tsc` y pruebas (V-B2) · `prebuild --clean` + APK a `C:\Startup Kobrax\apk\` con versión en el nombre · teléfono: login, mapa, foto, GPS, push, offline, pinning, actualizar con cola pendiente (V-B5, V-B6, V-B8). En 54 además V-B3 (`targetSdkVersion=36` con `aapt`), V-B4 (16 KB de cada `.so`), V-B7 (fotos creadas en 51).

## 11. Rollback
Cada salto es una rama: se vuelve a la anterior. Sin migraciones de base (ni servidor ni teléfono). En el teléfono se conserva el APK anterior; antes de reinstalar uno viejo se vacía la cola (envío), porque no se asume que la base escrita por `expo-sqlite` nuevo se lea igual (D). La web solo llega a producción con la rama de SDK 53 mergeada; se deshace con revert del merge y nuevo deploy.

## 12. Tareas (orden: datos → API → web → móvil; sin cambios de datos ni de API)
**Salto 52**
1. T1 · Mergear P0-A en `-sdk52`; resolver el lockfile regenerándolo.
2. T2 · `expo-doctor`, `tsc` móvil y web, `jest`, `vitest`, `next build`, `prebuild`, APK.
3. T3 · Prueba en teléfono (usuaria). Sin PASS no se sigue.

**Salto 53**
4. T4 · Web: Next 15 + React 19 + override a la versión exacta que pide SDK 53.
5. T5 · Web: APIs asíncronas, caché, tipos; verde `tsc`, `vitest`, `build`, `audit`.
6. T6 · Móvil: rehacer `-sdk53` sobre la 52 validada (se aprovecha lo útil del commit `wip`); arreglar la prueba que falla.
7. T7 · Verificación del salto, web en pantalla y teléfono (usuaria).

**Salto 54**
8. T8 · Dependencias SDK 54; `expo-file-system/legacy` en los 5 archivos.
9. T9 · Edge-to-edge, predictive back, orientación; plugins y manifiesto.
10. T10 · V-B1…V-B8; confirmar en Play Console la fecha de API 37 (D-20).

## 13. Criterios de cierre
- **G5:** salidas pegadas en `execution/VERIFICATIONS.md`; regresión del gratuito individual; V-B3 y V-B4 medidas sobre el artefacto.
- **G6:** `/code-review` por rama y recorrido de las entradas HUB tocadas.
- **G7:** HUB, STATUS, HANDOFF y docs afectados al día. Push, PR y merge solo si la usuaria lo pide.

## 14. CIERRE (2026-12-08) — G5, G6, G7
**G5 — PASS con límites.** Salidas en `execution/VERIFICATIONS.md` (2026-12-03 y 2026-12-07/08): `tsc` móvil y web, `jest` móvil 97 suites / 1109, `vitest` web 161 archivos / 1663, `expo-doctor` 18/18, `next build`, APK arm64 release; V-B3 (`targetSdk 36`, `compileSdk 36`, `minSdk 24`), V-B4 (17 `.so` con `p_align` 0x4000, `zipalign -P 16`), permisos idénticos al APK 53. Teléfono SM-A256E y web en pantalla probados por la usuaria («funciona»), sin detalle por paso.
**G6 — PASS.** `/code-review` medio de `sdk52..sdk54`: 7 hallazgos, todos atendidos (FlashList 1.8.3, `react-test-renderer` 19.1.0, `displayBehavior`, `file-size.ts`, `cookies()` único, pruebas con `params` Promise, `metro.config.js`). Los insets de edge-to-edge se corrigieron tras verlos en teléfono (`9586212`).
**G7 — hecho:** HUB, STATUS, HANDOFF y este plan al día.
**Límites (no verificados):** V-B5 push remoto (falta `google-services.json`) · V-B6 certificado ajeno · V-B7 fotos creadas en 51 · D-20 fecha de API 37 en Play Console · margen superior (barra de estado) solo visto en las pantallas que la usuaria recorrió · versión de Node del servidor antes del merge a `dev` · la regresión del gratuito individual completa no se registró por paso.
**Desviaciones:** Reanimated 3.19.5 (4.x exige Nueva Arq.) y FlashList 1.8.3 (2.x exige Nueva Arq.) hasta P0-D1; `expo-file-system/legacy` hasta el salto 55.
**Trampas:** compilar con `EXPO_PUBLIC_API_URL`, `EXPO_NO_METRO_WORKSPACE_ROOT=1` y `ANDROID_HOME=C:/Android/Sdk`; Gradle no invalida el bundle por variables de entorno (borrar `createBundleReleaseJsAndAssets` y comprobar la URL en el bundle antes de instalar).
