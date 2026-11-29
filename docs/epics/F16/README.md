# F16 · Móvil al día (Android + Play Store; rutas y agenda como ejes)

Poner la app del cobrador (`apps/mobile`) al nivel de la web y la API, **publicable en Google Play**, y convertirla en la herramienta de **ejecución en campo** (rutas, visitas, cobros, agenda conectada al teléfono) con calidad de primer nivel **con y sin conexión**. La web planifica y supervisa; el móvil ejecuta.

| Archivo | Para qué | Léelo… |
|---|---|---|
| `PRINCIPIOS.md` | Los tres principios de producto + reglas de integraciones nativas. **Prevalece** sobre el resto | primero |
| `DISCOVERY-G1.md` | Hallazgos verificados (`archivo:línea`, V/I/D), requisitos de Play/Expo, contradicciones del arnés | para saber qué es cierto |
| `DECISIONES.md` | Lo que realmente necesita tu aprobación, por fase (y lo ya cerrado) | **para responder** |
| `DISENO-DR.md` | Diseño técnico del diario local y outbox (D+R) | para P0-A y P2 |
| `COMPARATIVA-SDK.md` · `COMPARATIVA-MAPAS.md` | SDK 54 vs 58 · mapas autoalojados vs comerciales (con prueba de ruta real) | para D-3 y D-7 |
| `SECURITY-PRIVACY.md` | **Fase formal P1**: seguridad, privacidad, cumplimiento y ciclo de vida de datos; auditoría de lo existente en web/API | para la fase P1 |
| `REQUISITOS-NORMATIVOS.md` · `DATA-INVENTORY.md` · `DATA-RETENTION.md` · `PERMISSIONS-MATRIX.md` · `SECURITY-VERIFICATIONS.md` | Requisitos con fuente y clase · inventario de datos y terceros · retención local (T1/T2/T3) · permisos Android · pruebas `V-SEC-*` | para P1 y para toda ficha de privacidad |
| `ROADMAP.md` | Orden de fases por dependencias | para el orden |
| `FICHAS-DE-FASE.md` | Las 17 secciones de cada fase | para planificar una fase |
| `MATRIZ-WEB-MOVIL.md` | Qué funcionalidad web va al móvil y cómo (revisable) | para decidir alcance |
| `METODO-POR-MODULO.md` | Ciclo de trabajo y matriz de verificación | para ejecutar |
| `EPIC-F16.md` | Alcance, línea base, decisiones, riesgos | resumen |
| `STATUS.md` · `RULES.md` · `HANDOFF.md` | Gates · reglas · dónde quedó la sesión | siempre |
| `hub/HUB.md` | Puntos de integración móvil ↔ API/web | al planificar |
| `plans/` | Un plan por fase (P0-A, P0-B, P0-C separados), just-in-time | tras G4 |

Orden de trabajo: arnés (G0) → **P0-A datos locales** → P0-B SDK 54 → P0-C build → P1 Play → **P2 motor D+R** → P0-D1 Nueva Arq. (en 54) → P0-D2 SDK 55→58 → **P3 Rutas** → **P4 Agenda nativa** → P5…P11.

Numeración «F16» provisional. Reemplaza la regla «el móvil no se toca» de `F14` (`mobile-refactor-pendiente-f14`).
