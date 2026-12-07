# F16 · INCIDENTS

## 2026-12-07 · HANDOFF/STATUS desfasados respecto al árbol (retomar)
- **Qué:** `HANDOFF` (2026-12-03 tarde) solo cubre el salto 52 (T1–T3). El árbol real (`C:\kb-sdk`, `f16/p0b-sdk53`, 13 commits sin push) ya tiene el salto 53: web a Next 15.5.29 + React 19 (`9d1082f`), SDK 53 con Metro por defecto (`6fedc3a`, `8bcf2dc`) y verificaciones (`5e26957`). `STATUS` («salto 52») igual.
- **Impacto:** ninguno en producto; solo documentación atrasada. D-22 ya estaba aprobada, así que el cambio de web está autorizado.
- **Acción:** HANDOFF/STATUS se actualizan al cerrar la sesión. T7 (teléfono) reportado «funciona» por la usuaria el 2026-12-07.
- **Abierto del salto 52:** `expo-doctor` 17/18 (Metro) pasó a 18/18 en el 53.
- **Pendiente de P0-B:** web en pantalla con sesión (T7) · push remoto y pinning con certificado ajeno (V-B5/V-B6) · salto 54 (T8–T10: `/legacy`, edge-to-edge, `targetSdk 36`, 16 KB, fecha API 37) · V-B7/V-B8 con cola real · G5–G7.
