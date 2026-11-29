# F16 · Método: cómo se avanza módulo por módulo (v2)

> v2 · 2026-11-18. Aplica a todas las fases de `ROADMAP.md` (P0-A … P11). Hereda `RULES.md` y las de F13/F14/F15. Principios de producto: `PRINCIPIOS.md` (prevalecen).
> Cambios respecto a v1: (1) discovery con certeza V/I/D y `archivo:línea`; (2) análisis de producto y de arquitectura **antes** del plan; (3) la regla «todo a la cola primero» se sustituye por el modelo D+R; (4) matriz de verificación ampliada; (5) las fases P3 y P4 se entregan por pantalla/capa.

## 1. Reglas del método
1. **Un módulo abierto a la vez.** No se empieza el siguiente sin cierre (G7) y orden de la usuaria.
2. **La web es referencia, no molde.** Se copian contratos, reglas y palabras; no pantallas. Cada función pasa por `MATRIZ-WEB-MOVIL.md` (que se **revisa** en cada G1 de módulo; nada es «por diseño» sin justificación).
3. **Una pantalla primero** dentro de cada módulo; la usuaria la valida y recién entonces se replica el patrón.
4. **Online y offline son de primer nivel** (`PRINCIPIOS §1`). Toda acción que muta pasa por `commit()` (diario previo → envío directo si la API es alcanzable → cola de respaldo). **Nunca se bloquea al cobrador esperando la red** y **nunca se pierde lo que hizo**. *(Sustituye a «toda acción se guarda primero en la cola y se espera al drenaje».)*
5. **La API manda.** El móvil no autoriza: lee lo que la API resuelve y explica 403/404/409/422 en lenguaje claro.
6. **Lo que exige un teléfono real se declara «no verificado»** hasta que la usuaria lo prueba. Esta sesión no corre el móvil.
7. **Cada gate lo abre la usuaria.** Terminar una tarea no abre la siguiente.
8. **Toda afirmación sobre el código lleva certeza:** **V**ERIFICADA (se leyó; `archivo:línea`), **I**NFERIDA (deducida; no se usa como hecho en un plan), **D**ESCONOCIDA (se anota cómo y quién la averigua). Una brecha **I/D** no entra al alcance sin pasar a **V**.
9. **Integraciones nativas con ficha** (`PRINCIPIOS §4`): sin ficha no hay permiso nuevo.

## 2. Ciclo de cada módulo
| Paso | Qué se hace | Salida | Gate |
|---|---|---|---|
| **1. Discovery real (G1 de módulo)** | Inventario de: pantallas web **y** móvil, servicios, endpoints, DTO y contratos, `@Permissions`, reglas de negocio, integraciones, persistencia local, cola (`QueueKind`), estados de UI, capacidades nativas disponibles. Confirmar con `git rev-list --count dev..<rama>` que las ramas previas están en `dev`. Releer las filas del módulo en `MATRIZ-WEB-MOVIL.md`. | `DISCOVERY` del módulo: tabla de brechas **V/I/D** con `archivo:línea`; las **I/D** con plan de verificación | G1 |
| **2. Análisis de producto** | ¿Qué necesita hacer el cobrador? ¿Qué problema resuelve? ¿Cómo se adapta al teléfono (una mano, sol, poca señal)? ¿Qué NO debe hacer? Sin «¿qué pantalla copiamos?». | 1 página: jornada del cobrador con y sin señal; clasificación existente/mejora/nueva/decisión | — |
| **3. Análisis de arquitectura** | ¿Hace falta: cambio móvil · `packages/shared` · contrato o cambio de API · módulo nativo/permiso · persistencia local o migración · nuevos tipos de cola/eventos de sync? **No se asume que todo es frontend.** | Lista de cambios por capa + migraciones locales previstas | G2 |
| **4. Decisiones** | Preguntar a la usuaria solo lo que cambia el resultado (IDs `D-*`/`R-*`), con recomendación. | Decisiones anotadas | — |
| **5. Plan** | `plans/P<N>-<módulo>.md` con las **17 secciones** de `FICHAS-DE-FASE.md` + plantilla §7. | Plan escrito | **G4** (validado, `/epic-fase validar`) |
| **6. Rama** | `f16/p<N>-<nombre>` desde `dev` (SDK: una por salto, apiladas). Commits locales. | Rama | orden de la usuaria |
| **7. Implementación progresiva** | **Una pantalla (o capa) a la vez.** La usuaria valida antes de extender el patrón. `packages/shared` solo aditivo. | Código | — |
| **8. Verificación** | Matriz §6. Salida pegada en `execution/VERIFICATIONS.md`. | V-* con evidencia | **G5** |
| **9. Prueba en teléfono** | La usuaria, con y sin señal, con cola pendiente y tras actualizar. | Resultado anotado | parte de G5 |
| **10. Revisión** | `/code-review` sobre la rama. | Informe | **G6** |
| **11. Cierre** | Actualizar `STATUS`, `HANDOFF`, `hub/HUB.md` y `MATRIZ-WEB-MOVIL.md`. | Docs al día | **G7** |
| **12. Entrega** | Push y PR a `dev` **solo si la usuaria lo pide**. | PR | orden de la usuaria |

## 3. Qué entra a un módulo y qué no
**Entra:** lo del cobrador en campo; lo que el móvil debe respetar aunque no lo muestre (permisos, oficina, privacidad, workspace); mejoras nativas con ficha.
**No entra sin decisión escrita:** gestión/configuración/análisis (según la matriz, revisable); cambios de API o BD **no listados** en el plan (se frena y se pregunta); rediseño visual; permisos de Android no justificados.

## 4. Orden y dependencias
Ver `ROADMAP.md §2-§3`. El «kit de parada» de P3 se **extiende**, no se duplica, en P5/P6/P7.

## 5. Tipos de cambio y sus costos de coordinación
| Si el módulo toca… | Hay que… |
|---|---|
| `packages/shared` | aditivo; `tsc` del móvil **y** de la web |
| API (endpoint/DTO) | plan de API aparte, con la usuaria; aditivo; sin romper la web |
| SQLite (esquema/cola) | **migración numerada con prueba** (P0-A); nunca descartar la cola |
| Permiso de Android | ficha de integración + declaración Play + texto de privacidad |
| Plugin de config / nativo | `prebuild --clean` + prueba en teléfono |

## 6. Matriz de verificación (obligatoria; cada fase marca cuáles aplican)
| # | Escenario | Qué debe demostrarse |
|---|---|---|
| 1 | **Online normal** | La acción responde al instante, queda **Confirmada**, sin pasar por la espera del drenaje; el servidor la ve igual que la web |
| 2 | **Offline total** | La acción se guarda, la UI la refleja ya (estado «Guardado en el teléfono») y sube al reconectar; **fotos, GPS y firma** intactos |
| 3 | **Wi-Fi sin salida / API caída** | NetInfo dice «sí» pero no hay API: no se espera 15 s; pasa a pendiente |
| 4 | **Cambio de conectividad a mitad de operación** | Cortar la señal **durante** el envío y restaurarla: sin duplicado, sin pérdida |
| 5 | **App muerta a mitad de operación** | Matar el proceso tras el diario y antes de la respuesta: al abrir, se reenvía una vez |
| 6 | **Idempotencia** | Repetir el mismo `id`/`Idempotency-Key` no crea un segundo registro |
| 7 | **Orden por entidad** | Una acción nueva no se adelanta a otra pendiente de la misma entidad |
| 8 | **Sesión** | Sesión vencida o `AUTHZ_STALE` con acciones pendientes: se conservan, se pide entrar, suben después; ventana offline por rol |
| 9 | **Errores de negocio** | 403/404/409/422 con mensaje que dice qué hacer, sin reintento en bucle; 404 de un `DELETE` = éxito |
| 10 | **Permisos de la API** | Sin el permiso la acción no se ofrece; con el permiso pero rechazada, se explica; `SCOPE_RLS_MODE=enforce` + cliente reasignado |
| 11 | **Permisos de Android** | Denegado y «no volver a preguntar»: hay alternativa y la app no se rompe; no hay permisos de más en el manifiesto generado |
| 12 | **Concurrencia web** | Cambio del supervisor durante la acción (ruta cancelada, parada hecha, cliente movido): se detecta y se explica |
| 13 | **Actualización con cola pendiente** | Instalar la versión nueva sobre la anterior con cola, fotos y claves: todo conservado |
| 14 | **Privacidad** | Nada sensible en notificaciones, calendario, portapapeles ni logs; datos locales borrados al cerrar/eliminar cuenta |
| 15 | **Campo** | Contraste ≥ 4,5:1 bajo el sol, botón ≥ 52 px, sin animación sin función; textos iguales a la web |

## 7. Plantilla mínima del plan de una fase
```
# F16 · P<N> — <módulo>
Fase y entrega: ... · Certeza de cada brecha: V/I/D
1-17. Las 17 secciones de FICHAS-DE-FASE.md (objetivo … gates)
18. Brechas: tabla con archivo:línea y certeza
19. Cambios por capa (móvil / shared / API / nativo / SQLite / cola)
20. Clasificación de cada propuesta: existente · mejora · nueva · decisión
21. Decisiones (D-*/R-*), quién y cuándo
22. Archivos a tocar · migraciones locales · permisos Android
23. Verificación: matriz §6 con las filas que aplican + V-* propias
24. Pruebas en teléfono (usuaria)
```

## 8. Seguridad y privacidad en cada módulo (v2.1)
En el paso de **análisis de producto** de cada módulo se completa la **ficha de privacidad** (datos · motivo · quién · dónde (T1/T2/T3) · cuánto · terceros · eliminación) y se enumeran los `V-SEC-*` aplicables; en la **matriz de verificación §6** se añade una fila «privacidad y ciclo de vida»: datos locales tras logout, cambio de usuario, pérdida de asignación y actualización, **con acciones pendientes presentes**. Fuentes: `SECURITY-PRIVACY.md §3`, `DATA-RETENTION.md`.
