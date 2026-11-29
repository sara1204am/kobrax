# F16 · ROADMAP v3.1 — orden por dependencias reales

> **v3 · 2026-11-18** (v2 + ajustes de la usuaria: P0-A independiente, D-3 abierta, P0-D partida, DECISIONES.md). Sustituye al borrador del mismo día. Ninguna fase tiene G4. Se planifica just-in-time y se abre solo con orden de la usuaria.
> Base: `PRINCIPIOS.md` (3 principios), `DISCOVERY-G1.md` (hallazgos con certeza), `MATRIZ-WEB-MOVIL.md` (qué va al móvil), `FICHAS-DE-FASE.md` (las 17 secciones de cada fase).

## 1. Qué cambió respecto al borrador
| Antes | Ahora | Por qué |
|---|---|---|
| Rutas era P6, después de clientes, mora y agenda | **Rutas y visitas = P3**, tras los cimientos | Principio 2; la parada solo necesita un «kit de parada» mínimo, no los módulos completos |
| Agenda P5, solo paridad web | **Agenda nativa = P4** | Principio 3 |
| P0 = «subir de SDK» | P0 se parte en **P0-A datos locales**, **P0-B SDK a destino publicable**, **P0-C build/firma/prueba interna**, **P0-D Nueva Arquitectura** | La pérdida de datos (S-1) es independiente del SDK y debe resolverse **antes** de tocar nada; la Nueva Arquitectura arrastra MapLibre/FlashList/Reanimated y condiciona el trabajo de mapa de P3 |
| P2 = «AUTHZ_STALE y permisos» | P2 = **motor de commit D+R, conectividad, sesión y permisos** | Principio 1; es el cimiento de rutas |
| «No se porta» = lista cerrada | Matriz revisable por fase | Pedido de la usuaria |
| Hallazgo D (AUTHZ_STALE como rechazo permanente) | Corregido (Q-7) | Era una lectura incorrecta |

## 2. Orden APROBADO (D-3 = A con ajustes de la usuaria, 2026-11-18; sin G3 ni G4)
```
P0-A  Datos locales + bases de persistencia D+R (migración 4 con columnas del outbox), SDK 51   ──► G7
   │                                  (sin decisiones de Play; D-17 y D-18 = SÍ)
   ▼
P0-B  SDK 51 → 52 → 53 → 54  (una rama apilada por salto; target 36; arquitectura vieja;
   │                          SIN funcionalidades nuevas; verificación completa por versión)
   ├──► P0-C  Build, firma y pista INTERNA (AAB = prueba técnica; NO versión definitiva)   (D-1, D-2, D-4, D-5, D-6)
   ▼
P0-D1 Nueva Arquitectura EN 54: MapLibre v11 · FlashList 2 · Reanimated 4 + worklets y demás nativas
   ▼
   [Revisar Node local, CI y EAS]
   ▼
P0-D2 SDK 54 → 55 → 56 → 57 → 58  (una rama por salto; 58 se REVALIDA al abrir el tramo)
   ▼
P2    Motor D+R, conectividad, sesión y permisos — sobre la base tecnológica FINAL
   ▼
P3    RUTAS Y VISITAS  ◄── eje 1  (kit de parada: cliente/crédito en lectura, cobro, WhatsApp mínimo)
   ▼
P4    AGENDA NATIVA   ◄── eje 2
   ▼
P5 Clientes y créditos ─► P6 Mora y WhatsApp ─► P7 Pagos ─► P8 Notificaciones y push ─► P9 Desempeño + workspace ─► P10 Gestión ─► P11 Cierre y deuda

Seguridad y privacidad (P1) corre aparte: P1-A (abogado) DIFERIDA al cierre del MVP (D-S1) · P1-B repartida en P0-A, P2 y su propia fase ·
P1-C (Play y cuenta) y publicación definitiva, SOLO sobre la base final (tras P0-D2) y con P1-D resuelta · P1-D (servidor) decisión D-S6/D-S7/D-S8; bloquea producción.
```
**Condiciones de D-3 (usuaria, 2026-11-18):**
1. **SDK 54 es una etapa transitoria, sin funcionalidades nuevas.** Un AAB en pista interna sirve como **prueba técnica**, **no** como versión definitiva de publicación.
2. **Revisar Node.js local, CI y EAS antes de llegar a SDK 58** (Node ≥ 22.13 / 24.3 / 26).
3. **Que el SDK declare soporte de 16 KB no garantiza** todas las librerías nativas: se verifica el **AAB completo** (cada `.so` de arm64-v8a y x86_64) en cada hito.
4. **API 37 a partir de agosto de 2027** (dato informado por la usuaria; **verificarlo en Play Console al abrir P0-B**). Debe estar planificado antes de esa fecha: tras SDK 58 (compileSdk 37) se evalúa subir el target.
5. **En cada salto** se repiten: SQLite y migraciones (V-A*), D+R, login, sincronización, MapLibre, GPS, cámara, push y SSL pinning.
6. **58 queda sujeto a revalidación** al abrir el tramo 55→58, por si Expo publica un estable posterior.
7. **No se abren ramas ni se inicia la migración** hasta G4 de cada fase (autorización de la usuaria).

**Notas de orden (justificadas):**
1. **P0-A primero y sobre SDK 51.** El migrador se prueba contra la base real del SDK actual antes de que el SDK cambie. P0-A, P0-B y P0-C son planes separados; **P0-B no se abre hasta que P0-A esté en G7.**
2. **P2 va DESPUÉS de P0-D2 (cambio frente a v3 anterior):** se completa sobre la base tecnológica final y antes de P3. Durante los saltos la cola conserva su comportamiento actual; las **bases de persistencia D+R** ya existen desde P0-A (columnas del outbox).
3. **P0-D1 antes de P3** porque MapLibre v11 cambia toda la API del mapa (`Map`, `GeoJSONSource`, `ViewAnnotation`, packs con `id`); el mapa de rutas se construye **una vez** sobre la arquitectura definitiva. Con **D-7 sin decidir**, P3a/P3b/P3d/P3e/P3g no dependen del mapa; solo P3c espera la prueba de mapas.
4. **Pagos (P7) no precede a Rutas:** el cobro en parada ya existe (`resultado.tsx`, R-11); P3 lo reutiliza.
5. **Clientes (P5) y Mora (P6) no se completan antes de P3:** P3 define el kit de parada y esas piezas se extienden en P5/P6.
6. **Riesgo asumido:** P2 queda más lejos (7 saltos de SDK primero). Mitigación: P0-A deja el esquema y las garantías de persistencia listos, y cada salto repite las pruebas de D+R/cola.

## 3. Dependencias entre módulos (evita duplicar)
| Necesita | Qué toma de otro módulo | Dónde se construye una sola vez |
|---|---|---|
| Rutas (P3) | ficha de cliente y créditos en lectura | `cliente/[id].tsx` y `mora/[creditId].tsx` **existen**; P3 los enlaza |
| Rutas (P3) | cobro en parada | `pay-sheet.tsx`, `payment-submit.ts` **existen**; P7 no los reescribe |
| Rutas (P3) | WhatsApp con plantilla | componente `whatsapp-template-sheet` creado en **P3**, reutilizado por P6 y P4 |
| Rutas (P3) / Agenda (P4) | deep links y notificaciones | `push-target.ts` + registro único de destinos, ampliado en P4 |
| P3, P4, P7 | motor `commit()` y estados de sync | **P2** |
| P3 | proveedor de tiles (D-7) | decisión previa; infraestructura (R2) fuera del móvil |
| P4 | `commit()` + notificaciones locales | P2 + `notifications.ts` existente |

## 4. Reglas de entrada y salida de cada fase
- **Entrada:** G1 de módulo (releer web y móvil, confirmar ramas en `dev`, clasificar brechas V/I/D) → decisiones → plan → **G4** → rama.
- **Salida:** G5 (V-* con evidencia) → prueba en teléfono real **por la usuaria** → G6 (`/code-review`) → G7 (docs). Cada gate lo abre la usuaria.

## 5. Resumen de fases (detalle de las 17 secciones: `FICHAS-DE-FASE.md`)
| Fase | Objetivo de negocio | Depende de | Prioridad |
|---|---|---|---|
| **P0-A** Datos locales | Que ninguna actualización pierda cobros, visitas, fotos ni ids (**todos** los datos operativos) | — (solo D-17, D-18) | **Crítica / bloqueante** |
| **P0-B** SDK 51→54 (transición, sin funcionalidades nuevas) | Compilar con target 36 | P0-A en G7; D-3 = A | Crítica |
| **P0-C** Build, firma, pista interna | Primer `.aab` en Play **interna como prueba técnica** (no versión definitiva) | P0-B, D-1, D-2, D-4, D-5 | Crítica |
| **P0-D1** Nueva Arq. en 54 | Salir de la arquitectura legada (MapLibre v11, FlashList 2, Reanimated 4) | P0-B (P0-C en paralelo o antes) | Alta |
| **P0-D2** SDK 55→58 (58 se revalida) | Base con soporte vigente; Node/CI/EAS revisados | P0-D1 | Alta |
| **P1** Seguridad, privacidad, cumplimiento y ciclo de vida de datos (**P1-A** gobierno · **P1-B** controles móviles · **P1-C** Play y cuenta · **P1-D** contratos de servidor) | Ficha de Play aprobada **y** política de datos defendible ante clientes financieros; la eliminación debe eliminar | P1-A: nada (ya); P1-B: P0-A, P2; P1-C: P0-D2 (publicación definitiva) + P1-D; P1-D: orden de la usuaria | **Alta; P1-D bloquea producción** |
| **P2** Commit, conectividad, sesión, permisos | «Online y offline de primer nivel» sobre la base final | P0-A, **P0-D2** | **Alta (cimiento)** |
| **P3** Rutas y visitas | Jornada de campo completa y navegable | P2, P0-D1 y P0-D2, D-7 (solo P3c) | **Eje 1** |
| **P4** Agenda nativa | Agenda conectada al teléfono | P2, P3 (deep links) | **Eje 2** |
| P5 Clientes y créditos | F14·F8 verificado, `fileId`, PII | P2 | Media |
| P6 Mora y WhatsApp | Plantillas y gestión pendiente completas | P3 (componente), P2 | Media-alta |
| P7 Pagos | Solicitudes y comprobantes | P2, R-4 | Media |
| P8 Notificaciones y push | FCM de punta a punta | P4 | Media |
| P9 Mi desempeño + workspace | KPIs personales; respetar workspace | P2 | Media |
| P10 Gestión en móvil | Clasificación revisable de lo congelado | MATRIZ | Baja |
| P11 Cierre y deuda | Lint, tests de pantallas, docs | todas | Baja |

## 6. Decisiones
**La lista viva y ordenada por fase está en `DECISIONES.md`** (cerradas el 2026-11-18, pendientes y recomendaciones). Aquí solo el resumen:
- **Cerradas:** D-8 (concepto D+R), D-11 (sin tracking continuo), D-12 (3 capas; orden A→B→C-1), D-16 (hash autoritativo en servidor), P0-A antes de todo salto de SDK, separación P0-A/B/C.
- **Para abrir P0-A:** D-17 (columnas del outbox en la migración 4) y D-18 (`allowBackup`). **Nada de Play.**
- **Para P0-B:** D-3 (destino de SDK; `COMPARATIVA-SDK.md`; **no aprobada**).
- **Para P0-C:** D-1, D-2, D-4, D-5, D-6.
- **Para P2:** G2 (arquitectura D+R), R-4, D-21 (retención de idempotencia).
- **Para P3:** D-19 (prueba de mapas con ruta real), D-7 (tiles; **no aprobada**, `COMPARATIVA-MAPAS.md`), D-14 (`rev`), D-9 (pausa), D-10 (firma).
- **Para P4:** D-13 (nombre en avisos), D-12b (calendario propio).
- **Más adelante:** R-1…R-3, R-5, R-6, D-15.

**Decisiones de seguridad/privacidad (D-S1…D-S9) y D-18 ampliada:** ver `DECISIONES.md`.

## 7. Qué NO entra (hasta decisión)
iOS, rediseño visual, tracking continuo, contactos del teléfono, alarmas exactas, ubicación en segundo plano, cualquier cambio de API **no listado** en una ficha de fase.
