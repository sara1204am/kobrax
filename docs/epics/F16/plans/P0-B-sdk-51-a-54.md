# F16 · P0-B — SDK 51 → 54 (target 36), un salto por rama

> **BORRADOR v1 — no validado (G4 pendiente).** Se abre **solo** con P0-A en G7 y D-3 aprobada. No depende de decisiones de publicación (D-1, D-2, D-4, D-5, D-6: eso es P0-C). Datos oficiales y comparativa: `../COMPARATIVA-SDK.md`. Ficha: `../FICHAS-DE-FASE.md §P0-B`.

## 1. Objetivo
Una app que compile con **target API 36** y soporte **16 KB**, equivalente en funciones a la de P0-A, **sin tocar la arquitectura** (sigue la vieja; la Nueva Arq. es P0-D1).

## 2. Pasos (propuesta)
Ramas apiladas, **una por salto** (`RULES F16-B`): `f16/p0b-sdk52` → `…-sdk53` → `…-sdk54`, commits atómicos dentro.
Por salto: `npx expo install expo@^N` · `npx expo install --fix` · `expo-doctor` · `tsc` móvil **y** web · `jest` · `expo prebuild --clean` · APK de desarrollo → **la usuaria prueba** (login, mapa, foto, GPS, push, offline, **actualizar con cola pendiente**).
Puntos concretos a vigilar (de la comparativa): `expo-file-system` → `/legacy` en 54 (`queue-photos.ts`, V-B7); `expo-notifications` 0.28→0.32; `expo-sqlite` 14→16 (API de transacciones); MapLibre 10.2.1 vs RN 0.81 (**D**); edge-to-edge obligatorio en 54 (revisar márgenes de todas las pantallas); `with-gradle-plugin-dedupe` (específico de RN 0.74: probablemente deja de ser necesario; revisar, no asumir); plugin `with-ssl-pinning`.
Último salto: `targetSdkVersion=36` **medido con `aapt`/`bundletool`**; 16 KB con `check_elf_alignment` sobre el artefacto (revisar `.so` de terceros); permisos heredados (X-3).

## 3. Verificación
V-B1…V-B8 (`FICHAS P0-B`), más la matriz `METODO §6` (filas 2, 4, 5, 8, 13, 14). Pruebas en teléfono: la usuaria.

## 4. Fuera de alcance
Nueva Arquitectura, MapLibre v11, FlashList 2, Reanimated 4 (**P0-D1**); SDK 55+ (**P0-D2**); firma/Play (**P0-C**); funcionalidades.

## 5. Gates
G4 → ramas → G5 por salto → G6 → G7. Cada gate lo abre la usuaria.

## 6. Condiciones de la usuaria (D-3 = A, 2026-11-18)
- SDK 54 es **transitorio y sin funcionalidades nuevas**; un AAB interno es prueba técnica, no versión definitiva.
- **Cada salto** (52, 53, 54) repite: SQLite y migraciones (V-A*), D+R/cola, login, sincronización, MapLibre, GPS, cámara, push y SSL pinning, **más** actualizar con cola pendiente.
- **16 KB:** no se asume por el SDK; se verifica el **AAB completo** (cada `.so` arm64-v8a/x86_64).
- Al abrir esta fase: confirmar en Play Console el requisito **API 37 (ago. 2027)** y anotarlo.
- **No se abren ramas hasta G4** de esta fase (y P0-A en G7).
