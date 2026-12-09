# F16 · HANDOFF

## Sesión 2026-12-08 — P0-B cerrada
- **Dónde quedó:** P0-B **cerrada por la usuaria** (G5–G7 con límites, `plans/P0-B` §14). Ramas apiladas `f16/p0b-sdk52 → sdk53 → sdk54` (worktree `C:\kb-sdk`) **con push, sin PR ni merge**. Web (Next 15.5, React 19.1) y teléfono (SM-A256E) verificados por la usuaria. APK final: `C:\Startup Kobraxpk\…-f16-p0b-sdk54.apk`.
- **Abierto:** V-B5 push (falta `google-services.json`), V-B6, V-B7, D-20 (API 37), margen superior, Node del servidor antes del merge a `dev`. P0-A (`f16/p0a-datos-locales`) y el hotfix de lectura sin conexión: ver sus estados; P0-B se apila sobre P0-A.
- **Para llevarlo a `dev`:** PR de sdk54 (incluye 52, 53 y la web con Next 15); comprobar Node del servidor; el deploy usa `pnpm install --frozen-lockfile` + `pnpm build`.
- **Siguiente paso autorizado:** ninguno. P0-C o P0-D1 solo con orden.

## Sesión 2026-12-07/08 — P0-B saltos 53 y 54
- **Dónde quedó:** T7 cerrado (APK 53 y web en pantalla, «funciona» según la usuaria). Rama `f16/p0b-sdk54` (local, sin push, en `C:\kb-sdk`, desde `-sdk53`): SDK 54.0.38, RN 0.81.5, React 19.1.0 en web y móvil, `expo-file-system/legacy`, FlashList v2, edge-to-edge explícito, Reanimated 3.19.5 (desviación: Reanimated 4 exige Nueva Arq.). APK: `C:\Startup Kobraxpk\…-f16-p0b-sdk54.apk`. Evidencia: `execution/VERIFICATIONS.md` (2026-12-07).
- **Actualización 2026-12-08:** `/code-review` hecho y corregido; APK final probado por la usuaria («funciona bien»). Trampas nuevas: compilar con `EXPO_PUBLIC_API_URL=https://api.kobrax.ikigaisystems.lat/api`, borrar `app/build/generated/assets/createBundleReleaseJsAndAssets` y comprobar la URL en el bundle antes de instalar; Reanimated 4 y FlashList 2 exigen Nueva Arq.
- **Falta (lo anterior, parcialmente superado):** prueba en teléfono (V-B5 push y pinning, V-B6, V-B7 fotos de 51, V-B8 cola pendiente, edge-to-edge) · D-20 (API 37 en Play Console) · G5–G7 de P0-B (`/code-review` por rama) · antes del merge a `dev`, versión de Node del servidor.
- **Siguiente paso autorizado:** ninguno más sin tu resultado de teléfono; G6/G7 solo con tu orden. Sin push ni PR.
- **Trampas:** en `C:\kb-sdk` hay que copiar `.env` y construir `packages/database` y `shared` antes de la API; Gradle necesita `EXPO_NO_METRO_WORKSPACE_ROOT=1`, `ANDROID_HOME=C:/Android/Sdk`; un build tarda 12–35 min.

## Sesión 2026-12-03 (noche) — salto 52 compilado
- **Dónde quedó:** T1 y T2 hechas en `f16/p0b-sdk52` (commits locales, sin push). Falta **T3: prueba en teléfono (usuaria)** con `kobrax-1.1.0-10100-release-arm64-f16-p0b-sdk52.apk`.
- PR #52 mergeado a `dev` (`c28c1f6`); falta APK desde `dev`. Producción sin cambios.
- Abierto: `expo-doctor` 17/18 (Metro).
- **Siguiente paso autorizado:** ninguno para el agente hasta el resultado de T3.

## Sesión 2026-12-03 (tarde) — plan de P0-B
- **Dónde quedó:** `plans/P0-B-sdk-51-a-54.md` v2 reescrito contra el código de hoy; **G4 PASS (usuaria)**. PR #52 (hotfix → `dev`) abierto, sin mergear.
- **Decisión aprobada:** D-22 · React 19 → subir la web a Next 15 (va dentro de la rama de SDK 53: una sola versión de React).
- **Falta:** merge de #52 (usuaria) y APK desde `dev`; salto 52.
- **Siguiente paso autorizado:** T1 y T2 del plan; luego T3 (usuaria, teléfono).

## Sesión 2026-12-03 — P0-A cerrada
- **Dónde quedó:** P0-A **cerrada por la usuaria** (G5–G7 PASS con límites: modo seguro ante versión futura solo en pruebas automáticas · tiempos de migración y respaldo sin medir · reglas de respaldo sin probar con un respaldo real · la corrección posterior a la revisión (`f5ef47d`) sin repetir en teléfono ni re-revisar). Rama `f16/p0a-datos-locales` con push, **sin PR ni merge**. En el teléfono de la usuaria: APK `…-f16-p0a-fix3.apk`.
- **Urgente:** PR de `hotfix/mobile-lectura-offline` → `dev` (lo guardado sin conexión no se puede enviar en `dev` ni en producción); después, APK nuevo desde `dev`.
- **Abierto, fuera de P0-A:** la descarga sin conexión queda incompleta sin avisar («Mesa Verde»; `sync/hydrate.ts` salta errores y marca «Listo»), baja todo cada vez y corta en 150 clientes. Falta decidir si se anota como fase propia. «Trabaja sin conexión» no tiene botón para seguir.
- **SDK:** `f16/p0b-sdk52` compila pero **no tiene las correcciones del 2026-12-03** ni se probó en teléfono; `f16/p0b-sdk53` a medias (web rota).
- **Siguiente paso autorizado:** ninguno. La usuaria retoma por la tarde. Pendiente de ella: PR urgente, probar SDK 52, decidir React 19 (recomendado: subir la web).

## Sesión 2026-11-19 — P0-A ejecutada en rama (código móvil)
- **Dónde quedó:** G3 y G4 (solo P0-A) en PASS por la usuaria; rama `f16/p0a-datos-locales` (desde `dev`, commits locales, sin push). Código y pruebas de P0-A terminados; **pruebas en teléfono pendientes**. El code review (G6, nivel medio) encontró 10 puntos; ver `plans/P0-A` §17 para lo corregido.
- **Terminado:** motor de migraciones (`db-migrations.ts`) con respaldo validado, diario, modo seguro y migración 4 aditiva; `db.ts` sin borrado por versión; plugin de reglas de respaldo (`allowBackup` sigue `true`, pero las reglas excluyen todo); verificador de fotos/llave; reglas de repo. Evidencia: `execution/VERIFICATIONS.md`; desviaciones: `plans/P0-A` §17.
- **Falta (la usuaria):** APK de desarrollo de esta rama sobre uno con cola real → V-A7, V-A8, V-A10 real. Luego G5 completo → G7. **P0-B no se abre antes.**
- **No verificado:** `db-backup.ts` en un teléfono (`VACUUM INTO` sobre `file://`, espacio libre, apertura del respaldo); concurrencia nativa; manifiesto fusionado del AAB.
- **Siguiente paso autorizado:** ninguno más para el agente en esta fase; esperar los resultados de teléfono de la usuaria. Sin push ni PR (solo si ella lo pide).

## Sesión 2026-11-18 (4) — fase formal de seguridad, privacidad y ciclo de vida (solo documentos)
- **Sin código, ramas ni commits.** Se inspeccionó código en solo lectura (tres auditorías) y se verificaron fuentes oficiales (EUR-Lex, Play Console Help, Android Developers; OWASP/Bolivia con lectura secundaria).
- **Nuevo:** `SECURITY-PRIVACY.md` (rector; auditoría de lo existente en web/API; MASVS; mobile-first) · `REQUISITOS-NORMATIVOS.md` (42 requisitos G-/P-/A-/B- con clase OLA/PLAY/AND/REC/ARQ/PVL/PINV, fuente y lectura L/R/C) · `DATA-INVENTORY.md` · `DATA-RETENTION.md` (relojes R1–R8, T1/T2/T3, matriz, alertas, limpieza, pérdida de dispositivo) · `PERMISSIONS-MATRIX.md` · `SECURITY-VERIFICATIONS.md` (42 pruebas, **ninguna ejecutada**).
- **Actualizado:** `ROADMAP` (P1 ampliada en P1-A…D), `FICHAS-DE-FASE §P1`, `DECISIONES` (D-S1…D-S9, D-18 ampliada), `PRINCIPIOS` (Principio 6), `RULES F16-C`, `METODO §8`, `DISCOVERY-G1 §10`, `DISENO-DR §13b`, `plans/P0-A`, `EPIC`, `README`, `HUB`, `STATUS`.
- **Hallazgos críticos (V):** (1) la eliminación de cuenta y las solicitudes de derechos **no ejecutan nada** → bloquea producción en Play (P1-D); (2) **no hay exportación** de datos personales; (3) **sin purga ni retención** en servidor, retención de fotos solo simulada; (4) archivos en **disco local de la API**, sin S3/R2, sin cifrar, sin respaldo (corrige mi error previo sobre R2); backups de BD sin cifrar en el mismo disco; (5) móvil: fotos en claro, sin `FLAG_SECURE`, **`allowBackup="true"` sin exclusiones (V: manifiesto generado con `prebuild`)**; además `allowBackup=false` solo no bastaría para transferencia entre dispositivos, purga solo tras hidratar, fichas desasignadas persisten, avisos con nombre; (6) terceros sin DPA (Gmail SMTP, FCM, OSM); (7) `SCOPE_RLS_MODE` y `PII_MOBILE_MASK` en `off` por defecto.
- **Lo que NO se afirma:** ningún cumplimiento (GDPR/Play/MASVS). Textos legales 0.1.0 sin abogado. Bolivia: PL 538 es **proyecto**. Los plazos de retención son **PPA**; no se fija ninguno sin los contratos de las entidades financieras.
- **D-S1 resuelta:** P1-A (abogado) al final; textos en borrador para el MVP. **D-17 = SÍ.** **D-18 = SÍ. D-3 = A con ajustes (P2 pasa a DESPUÉS de P0-D2; ver ROADMAP §2).** **Siguiente paso:** G1 de módulo y G4 de P0-A (orden de la usuaria). No se abren ramas, y revise `DATA-RETENTION.md §4–§5` (D-S2). **D-S6/D-S7/D-S8** deciden si P1-D puede abrirse (cambia `apps/api`).
- **Trampas:** el manifiesto real no se ha generado; `PERMISSIONS-MATRIX §B` es **I**; GDPR Art. 9, 13–15, 25, 28(3), 32, 34, 35, 44–49 no se releyeron hoy (marcados **C**).

## Sesión 2026-11-18 (3) — ajustes de la usuaria sobre el arnés v2 (solo documentos)
- **Sin código, sin ramas, sin commits.** G2, G3, G4 sin autorizar.
- **Nuevo:** `DISENO-DR.md` (diario + outbox; 7 estados; recuperación tras cierre forzado; idempotencia por endpoint; sesión y conectividad; concurrencia SQLite; V-DR1…V-DR12; evaluación de integrarlo en P0-A) · `plans/P0-A-proteccion-datos-locales.md` (independiente de Play y de D-3) · `plans/P0-B-…`, `plans/P0-C-…` (`P0-migracion-android.md` quedó como índice) · `COMPARATIVA-SDK.md` · `COMPARATIVA-MAPAS.md` (con protocolo de prueba con ruta real) · `DECISIONES.md`.
- **Actualizado:** `ROADMAP` v3, `FICHAS-DE-FASE` (P0-A, P0-B, P0-D partida en D1/D2, P2, P3 con versionado/cambios de la web/pausa/evidencias/«no encontrado», P4 con prioridad y límite de la exportación), `PRINCIPIOS`, `DISCOVERY-G1 §9`, `RULES`, `EPIC`, `README`, `HUB`, `STATUS`, `apps/mobile/CLAUDE.md` y `CLAUDE.md` raíz (T-DOC-1).
- **Hallazgos nuevos que cambian el plan:**
  1. **Datos operativos fuera de SQLite** (fotos de `queue-photos/`, borradores de ruta, llave `kobrax.db.key`) y un **segundo camino de borrado** (`resetForTests`). P0-A los cubre.
  2. **SDK 54 ya salió de la ventana de soporte de Expo** (SDK 58 salió 2026-10-15) y la **Nueva Arq. se puede activar en 54** → P0-D se parte en D1 (arquitectura en 54) y D2 (55→58).
  3. En 54, `expo-file-system` mueve su API vieja a `/legacy` y `queue-photos.ts` la usa → V-B7.
  4. **«Cliente no encontrado» ya existe en la API** (`VisitOutcome.NOT_FOUND`); el móvil solo no lo ofrece. No requiere cambio de API.
  5. Mapas: Mapbox exige su propio SDK (descartado con MapLibre); MapTiler/Stadia: cláusula offline **desconocida** → hace falta la prueba D-19; mientras tanto, modo «sin teselas» siempre disponible.
  6. La retención de la `Idempotency-Key` en el servidor es **D**: decide si un reenvío tras días de offline es seguro (D-21).
- **Siguiente paso:** que la usuaria responda **D-17 y D-18** (abre P0-A) y revise `DISENO-DR.md`; luego `/epic-fase plan P0-A` → G4. **D-3** se responde antes de P0-B.
- **Trampas:** los números de «propuesta» (presupuesto 6–8 s, backoff, 80 MB por paquete) no están calibrados; los precios de mapas vienen de comparativas secundarias; la prueba de mapas necesita una ruta real de la usuaria y su orden; las pruebas en teléfono las hace ella; `applicationId` es permanente.

## Sesión 2026-11-18 (2) — revisión integral del arnés (v2)
Tres principios; `PRINCIPIOS`, `DISCOVERY-G1`, `MATRIZ-WEB-MOVIL`, `FICHAS-DE-FASE`, `ROADMAP` v2, `METODO` v2. Superada por (3) en lo que contradiga.

## Sesión 2026-11-18 (1)
Arnés mínimo (G0) y borrador de roadmap. Superado.

## Sesión 2026-12-03 (noche, 2) — salto 53 compilado
- `f16/p0b-sdk53` (commits locales, sin push): web a Next 15 + React 19 y móvil SDK 53. APK `kobrax-1.1.0-10100-release-arm64-f16-p0b-sdk53.apk`.
- Falta T7: web con sesión y teléfono (usuaria). Comprobar Node del servidor antes de llevar la web a `dev`.
- Propuesto a la usuaria, **sin su «dale» aún**: SDK 54 sin esperar T7, recorrido web, APK desde `dev`, comparación de colores.
- Aprobado: D-23 (alinear colores web y app, aparte).
