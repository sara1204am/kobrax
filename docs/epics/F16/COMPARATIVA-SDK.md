# F16 · COMPARATIVA SDK 54 vs SDK 58 (D-3, **sin aprobar**)

> 2026-11-18. Datos de fuentes oficiales (changelogs de Expo, `bundledNativeModules.json` de cada rama, registro npm de MapLibre). Certeza: **V** verificada · **I** inferida · **D** desconocida. Nada se decide aquí: la usuaria **no ha aprobado D-3** y **SDK 54 no se convierte automáticamente en destino definitivo**.
> Fuentes: [Expo SDK 54](https://expo.dev/changelog/sdk-54) · [Expo SDK 58](https://expo.dev/changelog/sdk-58) · [bundledNativeModules 54](https://raw.githubusercontent.com/expo/expo/sdk-54/packages/expo/bundledNativeModules.json) · [58](https://raw.githubusercontent.com/expo/expo/sdk-58/packages/expo/bundledNativeModules.json) · [MapLibre v11](https://maplibre.org/maplibre-react-native/docs/setup/migrations/v11) · [Expo FYI 16 KB](https://github.com/expo/fyi/blob/main/android-16kb-page-sizes.md) · [política de SDK](https://github.com/expo/fyi/blob/main/outdated-sdk-versions.md).

## 0. DECISIÓN (2026-11-18): opción A con ajustes — resuelta por la usuaria
Orden: P0-A → 51→52→53→54 → Nueva Arq. en 54 → 54→55→56→57→58 → **P2** → P3. 54 = transición sin funcionalidades; AAB interno = prueba técnica. Condiciones: Node local/CI/EAS antes de 58; verificar el **AAB completo** para 16 KB; **API 37 desde agosto de 2027** (dato de la usuaria, a verificar); repetir en cada salto SQLite, D+R, login, sync, MapLibre, GPS, cámara, push y pinning; 58 se revalida. Detalle en `ROADMAP §2`. **Sin ramas abiertas; G3/G4 pendientes.**

## 1. Lo que cambia la comparación (hallazgos nuevos)
1. **SDK 54 ya salió de la ventana de soporte de Expo (I).** La política dice que cada SDK recibe correcciones críticas «hasta el siguiente SDK» y vive ~1 año; SDK 58 salió el **2026-10-15** (V). Hoy es 2026-11-18. No hay fecha dura publicada (V), pero **54 es un punto de paso, no un destino**.
2. **La Nueva Arquitectura se puede activar en 54** (último SDK que permite elegir). Es decir, el hito «Nueva Arq. + MapLibre v11 + FlashList 2 + Reanimated 4» **no depende** de subir a 58: se puede hacer en 54 y subir a 55→58 **después**, con un cambio de arquitectura menos por salto. MapLibre v11 exige `expo >= 54`, `react-native >= 0.80`, `react >= 19.1` (V, `peerDependencies` del paquete `latest` 11.5.1, publicado 2026-10-29).
3. **Ambos satisfacen target 36 de Play (V):** 54 = RN 0.81 que apunta a Android 16 (API 36); 58 = `targetSdkVersion 36`, `compileSdkVersion 37`. **D:** desde cuándo exigirá Play el **API 37** (no verificado; si sigue el ciclo anual sería ~agosto 2027) → verificar en la ayuda de Play Console antes de fijar el destino.
4. **16 KB (V):** RN ≥ 0.77 lo soporta; Expo lista SDK 53 (≥ 53.0.14), 54 y 55 como listos; 58 incluye RN 0.88. Las **librerías nativas de terceros** se comprueban con `check_elf_alignment` (la guía de Expo cita `react-native-gesture-handler` como caso a vigilar) — **D** por librería hasta medir el `.aab`.
5. **Hallazgo de riesgo concreto en 54:** `expo-file-system` mueve la API antigua a `expo-file-system/legacy` (V, changelog 54). `src/queue-photos.ts` usa `FileSystem.documentDirectory` de la API antigua → **la ruta de las fotos pendientes debe seguir resolviéndose** tras el salto (se prueba en P0-B, V-B7).

## 2. Comparación
| Criterio | SDK 54 (transición) | SDK 58 (más nuevo estable) |
|---|---|---|
| React Native / React | 0.81 / 19.1 (V) | 0.88 / 19.3 (V; 19.3 por el listado de referencia de la búsqueda previa) |
| Arquitectura | **Vieja o Nueva** (último que permite elegir) (V) | **Solo Nueva** (obligatoria desde 55) (V) |
| Android target | 36 (V) | 36; compileSdk 37 (V) |
| Soporte de Expo | fuera de la ventana de correcciones (I) | vigente (V) |
| Node mínimo | 20.19.4 (V) | 22.13+ / 24.3+ / 26 (V) — **revisar el Node de CI/Windows de la usuaria** |
| **MapLibre** | v10.2.1 en arq. vieja (compatibilidad con RN 0.81 **D**); v11.x con Nueva Arq. (V: requiere `expo>=54`) | v11.x (V). La API de mapa y de paquetes offline **no cambia entre 54 y 58** (D: no hay registro de cambios entre ambos; se prueba) |
| **FlashList** | 1.x en arq. vieja; 2.0.2 empaquetada (V) | 2.3.2 (V) |
| **Reanimated** | 3.x en arq. vieja; 4.1.1 + worklets 0.5.1 con Nueva Arq. (V) | 4.7.1 + worklets 0.13.0 (V) |
| **expo-sqlite** | ~16.0.10 (V) | ~58.0.18 (V); quita libSQL (no lo usamos: `db.ts` solo usa `openDatabaseAsync/execAsync/runAsync`, V); **D**: `withExclusiveTransactionAsync` en 14.0.6 |
| **expo-notifications** | ~0.32.17 (V) | ~58.1.9 (V); cambia el **comportamiento por defecto en primer plano** (rompiente) y añade `delivery:'alarmClock'` (**no usar**: exige alarmas exactas, ver Principio 4) |
| **SSL pinning** (plugin propio `with-ssl-pinning`: `network_security_config` + `NSPinnedDomains`) | plugin sin cambios previsibles (I) | **D/I:** AGP/Gradle nuevos y R8; se vuelve a probar (V-D3). Pines vencen 2027-09-30 (H16-024) |
| **expo-file-system** | API antigua pasa a `/legacy` (V) → afecta `queue-photos.ts` | `/legacy` sigue (D: confirmar que no se eliminó) |
| **@react-native-community/netinfo** | 11.4.1 (V) | 12.0.1 (V, cambio mayor) |
| **expo-calendar** (P4) | ~15.0.8 (V) | ~58.0.8 (V) |
| **UI Android** | edge-to-edge obligatorio y no desactivable (V) | igual; predictive back opt-in (V 54) |
| Cambios que rompen (resumen oficial) | JSC fuera, Reanimated 4 solo Nueva Arq., Metro 0.83, `expo-av` removido en 55 | RN: se quitan `InteractionManager`, `Touchable`, `NativeMethods`, props de `Modal`/`StatusBar`; TypeScript estricto por defecto; scene lifecycle iOS (no aplica, solo Android) |
| Esfuerzo desde 51 | 3 saltos (52, 53, 54) | 7 saltos (52…58) |
| Riesgo de regresión de jornada de campo | medio | alto si se hace de una vez |

## 3. Opciones para D-3 (la usuaria decide)
| Opción | Recorrido | A favor | En contra |
|---|---|---|---|
| **A (recomendada)** | 51→52→53→54 (arq. vieja) → publicar interna (P0-C) → **Nueva Arq. en 54** (P0-D1) → P2 → **55→56→57→58** (P0-D2, **antes** de P3) | publicable pronto; cada hito cambia **una** cosa gorda; el mapa de P3 se construye **una vez** sobre la base final; sin quedarse en un SDK sin soporte | más hitos antes de rutas; P3 se retrasa un ciclo |
| B | igual que A pero P0-D2 **después** de P3a | rutas antes | probar P3 en un teléfono y luego **repetir la regresión de campo** tras cambiar la base nativa; 54 sin soporte durante P3 |
| C | 51→58 con puntos de control (sin publicar en 54) | menos ciclos de build | primer `.aab` mucho más tarde; salto de 7 versiones, falla difícil de aislar; incumple «evolución gradual» |
| D | 54 definitivo | mínimo esfuerzo | **no recomendada:** sin soporte de Expo, bloquea parches de seguridad |
**Por qué A:** coherente con tu criterio («54 transición, no destino»), separa el cambio de **arquitectura** (el riesgoso) del cambio de **versión** (rutinario una vez en Nueva Arq.), y evita validar rutas en campo sobre una base que luego cambiaría. **Revalidar el destino (¿58 o el siguiente?) cuando se abra P0-D2**: Expo saca ~3 SDK al año.

## 4. Criterios de «listo» por hito (resumen; detalle en `FICHAS P0-B/P0-D`)
`expo-doctor` limpio · `tsc` móvil **y** web · `jest` · `prebuild --clean` + APK de desarrollo · `aapt`: `targetSdkVersion=36` · prueba de 16 KB sobre el artefacto · SSL pinning rechaza un certificado ajeno · login, mapa, foto, GPS, push, offline y **actualización con cola pendiente** (usuaria, teléfono real).

## 5. DESCONOCIDOS (no se asumen)
Compatibilidad de MapLibre v10.2.1 con RN 0.81 en arq. vieja · target exacto de 52/53 · fecha en que Play exigirá API 37 · si SDK 54 recibe aún parches de seguridad · cambios de MapLibre entre 54 y 58 · alineación 16 KB de cada `.so` de terceros · Node/herramientas de la máquina de build.
