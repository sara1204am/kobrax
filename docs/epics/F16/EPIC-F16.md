# EPIC-F16 · Móvil al día

**Estado:** 🚧 Arnés revisado (v2, 2026-11-18). Sin código. Ninguna fase abierta.
**Owner:** agente móvil · **Depende de:** F10 (app base), F13/F14/F15 (ya en `dev`).

## 1. Objetivo de negocio
Que el cobrador en campo use una app **publicada en Google Play** que sea **la herramienta principal para ejecutar su jornada** (rutas, visitas, cobros, agenda conectada al teléfono), con calidad de primer nivel **con y sin conexión**, alineada con la plataforma web (oficinas, roles, workspace, WhatsApp) sin ser una copia de ella.

## 2. Principios (detalle en `PRINCIPIOS.md`; prevalecen)
1. Online y offline de primer nivel (modelo D+R: diario previo → envío directo → cola de respaldo).
2. Rutas es un eje principal: la web planifica y supervisa; el móvil ejecuta.
3. Agenda aprovecha el teléfono (acciones, avisos, calendario) con permisos mínimos y sin datos sensibles en superficies externas.
4. Integraciones nativas con ficha. 5. La API es la autoridad.

## 3. Alcance
**Incluye:** P0-A…P0-D cimientos · P1 Play · P2 commit/sesión/permisos · **P3 Rutas y visitas** · **P4 Agenda nativa** · P5–P9 módulos · P10 revisión de la matriz · P11 cierre. Orden y dependencias: `ROADMAP.md`. Contenido de cada fase: `FICHAS-DE-FASE.md`. Qué va al móvil: `MATRIZ-WEB-MOVIL.md`.
**No incluye (por ahora):** iOS, rediseño visual, tracking GPS continuo, contactos del teléfono, ubicación en segundo plano, alarmas exactas, cambios de API no listados.

## 4. Línea base de P0 (VERIFICADA 2026-11-18)
| Dato | Valor | Fuente |
|---|---|---|
| Expo SDK / RN | 51 / 0.74.5 | `apps/mobile/package.json` |
| Nueva Arquitectura | apagada | `app.json` |
| `applicationId` / versión | `demo.kobrax.mobile` / 1.1.0 (`versionCode` 10100) | `app.json` |
| `android/`, `eas.json` | no existen | `ls` |
| Plugins propios | `with-ssl-pinning` (vence **2027-09-30**), `with-gradle-plugin-dedupe` | `plugins/` |
| Permisos declarados | ubicación fina y gruesa, `POST_NOTIFICATIONS` | `app.json:23` |
| Librerías de riesgo | MapLibre 10.2.1, `expo-sqlite` 14, `expo-notifications` 0.28, FlashList 1.6.4, Reanimated 3.10 | `package.json` |
| Pérdida de datos | `ensureVersion` borra caché, cola y meta al cambiar `SCHEMA_VERSION` | `db.ts:199-206` |

**Requisitos externos (oficiales, 2026-11-18):** Play exige **target 36** desde 2026-08-31 (prórroga vencida el 2026-11-01); **16 KB** obligatorio desde **2027-02-01**; cuentas personales: **12 testers × 14 días**; Expo SDK **55+** fuerza la Nueva Arquitectura; último SDK **58**. Fuentes y dudas residuales: `DISCOVERY-G1.md §7`.

## 5. Decisiones abiertas (todas de la usuaria)
| ID | Pregunta | Recomendación | Fase |
|---|---|---|---|
| D-1 | Cuenta Play personal u organización | Averiguar cuál existe; si es personal, reclutar testers desde el primer build | P0-C |
| D-2 | `applicationId` definitivo (hoy `demo.kobrax.mobile`; **permanente**) | Cambiarlo antes de publicar | P0-C |
| D-3 | Destino de SDK: **RESUELTA A con ajustes (2026-11-18)**: P0-A → 51→54 (transición, sin funcionalidades) → Nueva Arq. en 54 → 54→58 (58 se revalida) → P2 → P3 | **A** | P0-B/D |
| D-4 | EAS o build local | EAS si se quiere CI y firma gestionada | P0-C |
| D-5 | Firma y custodia | Play App Signing + llave de subida fuera del repo | P0-C |
| D-6 | Privacidad y «Seguridad de los datos» | Usar `/privacidad`; declarar sin ubicación en segundo plano | P1 |
| D-7…D-21 | Lista viva con estado (cerradas / pendientes) en **`DECISIONES.md`** | Ver `DECISIONES.md` | P0-A…P10 |
Decisiones R-1…R-6: `ROADMAP.md §6`.

## 6. Fases
| Fase | Qué | Estado |
|---|---|---|
| P0-A | Datos locales: migraciones SQLite | Borrador en `plans/P0` |
| P0-B | SDK 51→54 (target 36) | Borrador |
| P0-C | Build, firma, pista interna | Borrador |
| P0-D | Nueva Arquitectura, SDK 55→último, MapLibre v11 | Borrador |
| P1 | Cumplimiento Play | Sin plan |
| P2 | Commit D+R, conectividad, sesión, permisos | Sin plan |
| **P3** | **Rutas y visitas (eje 1)** | Sin plan |
| **P4** | **Agenda nativa (eje 2)** | Sin plan |
| P5–P9 | Clientes · Mora y WhatsApp · Pagos · Notificaciones · Desempeño y workspace | Sin plan |
| P10–P11 | Revisión de la matriz · Cierre y deuda | Sin plan |

## 7. Riesgos
| Riesgo | Mitigación |
|---|---|
| Pérdida de la cola al cambiar el esquema local | P0-A primero, con migraciones, respaldo y prueba de actualización real |
| La Nueva Arquitectura obligatoria rehace el mapa | Hacer P0-D1/P0-D2 **antes** de P3 (D-3 A, `COMPARATIVA-SDK.md`) |
| El SDK 54 deja de tener soporte | Decidir la fecha de P0-D; fecha de fin de soporte **D** |
| `applicationId` equivocado queda para siempre | Decidir D-2 antes de cualquier subida |
| Prueba cerrada de 14 días retrasa el lanzamiento | Decidir D-1 ya |
| Tiles públicos de OSM no se pueden usar offline ni en producción | D-7 antes de P3c |
| Permisos de calendario/alarmas rechazados por Play | Empezar sin permisos (formulario del sistema); declarar solo si D-12 lo aprueba |
| Cambios de la web sin versión de ruta | Refetch + mensajes de 409; `rev` aditivo (D-14) |
| Cobros duplicados por reintentos | `Idempotency-Key`/ids de cliente + orden por entidad |
| Plugin de SSL pinning vs R8 / Nueva Arq. | Probar en P0-B y P0-D (V-B5, V-D3); pines vencen 2027-09-30 |

## 8. Seguridad y cumplimiento (checklist de P0/P1)
- [ ] Firma y llaves fuera del repositorio; `google-services.json` fuera del repositorio.
- [ ] SSL pinning sigue funcionando y se rota antes de 2027-09-30.
- [ ] Permisos de Android justificados en Play; sin permisos de más en el manifiesto generado (X-3).
- [ ] Sin ubicación en segundo plano declarada.
- [ ] «Seguridad de los datos», política de privacidad enlazada, eliminación de cuenta in-app.
- [ ] `allowBackup` decidido (S-8).
- [ ] Cola, fotos e ids sobreviven a la actualización (V-A7, V-C3).

## 9. DoD de P0
Un `.aab` firmado, target 36, 16 KB, desde la pista **interna** en un teléfono real, con login, sync offline, foto, GPS y push funcionando, **y la cola pendiente intacta tras actualizar**. Evidencia: comandos + salida + captura. **La prueba en teléfono la hace la usuaria.**

## Seguridad, privacidad y ciclo de vida (añadido 2026-11-18)
Fase formal **P1 (A–D)** dentro de F16; documento rector `SECURITY-PRIVACY.md`. Riesgo crítico: la eliminación de cuenta **no ejecuta** (bloquea producción en Play). Decisiones D-S1…D-S9 en `DECISIONES.md`.
