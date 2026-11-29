# F16 · P0-C — Build, firma y pista interna de Google Play

> **BORRADOR v1 — no validado (G4 pendiente).** Solo se abre con P0-B en G7 **y** las decisiones **D-1, D-2, D-4, D-5, D-6** respondidas (`../DECISIONES.md`). Estas decisiones **no bloquean P0-A ni P0-B**.

## 1. Objetivo
Un `.aab` firmado, con target 36, instalable desde la pista **interna** de Play, y comprobado que **actualizar de una versión interna a la siguiente conserva la cola** (V-C3).

## 2. Pasos (propuesta)
1. D-2: `applicationId` (**permanente**), nombre, ícono, `versionCode` (hoy 10100).
2. D-4: `eas.json` (EAS Build) o build local; D-5: Play App Signing y custodia de la llave de subida (fuera del repo); `google-services.json` fuera del repo.
3. `.aab` → pista interna. Ficha mínima de Play (se completa en P1). D-1: si la cuenta es personal, reclutar 12 testers desde el primer build (14 días).
4. V-C1 `.aab` con target 36 · V-C2 instalación desde Play (usuaria) · V-C3 actualización con cola pendiente conserva todo (usuaria).

## 3. Fuera de alcance
Producción, ficha completa y cumplimiento legal (P1), cambios de código de funcionalidad.

## 4. Gates
G4 → rama `f16/p0c-build-play` → G5 → G6 → G7.

## 5. Alcance tras D-3 (2026-11-18)
El AAB de la pista interna es una **prueba técnica sobre SDK 54**, no la versión definitiva; la publicación definitiva (cerrada/producción) se hace sobre la base final tras P0-D2 y con P1-C/P1-D resueltas.
