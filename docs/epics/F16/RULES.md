# F16 · RULES

Heredan íntegras `../F13/RULES.md` (proceso, guardrails de producto, gratuito individual, coordinación móvil), `../F14/RULES.md` y `../F15/RULES.md`. Este archivo solo añade lo propio de F16. Los principios de producto están en `PRINCIPIOS.md` y **prevalecen**.

## F16-A · Reglas de producto
- **Online y offline de primer nivel** (`PRINCIPIOS §1`): offline-first sigue siendo obligatorio, pero **no** significa comportarse como desconectado con red. Toda mutación pasa por el modelo D+R (diario previo → envío directo → cola). Ninguna fase deja una acción del cobrador esperando a la red ni la pierde.
- **Rutas y agenda** son ejes prioritarios (`PRINCIPIOS §2-§3`).
- **Cada integración nativa lleva ficha** (valor, permiso mínimo, consentimiento, alternativa, offline, privacidad, declaración Play). Sin ficha no se agrega un permiso de Android.
- **Nada sensible en superficies externas** (notificaciones, calendario, portapapeles, logs): por defecto sin nombre completo, teléfono, monto ni dirección.
- Los tokens de diseño no se tocan; se cambia el layout.
- Cambios en `packages/shared`: aditivos; el cierre de cada fase corre `tsc` del móvil **y** de la web.
- El móvil nunca decide permisos: lee lo que la API resuelve (`visible = plan ∧ permiso ∧ workspace`). Permisos con `Permission.*`, no con strings.
- **La clasificación web↔móvil es revisable**: `MATRIZ-WEB-MOVIL.md` se reabre en cada G1 de módulo; nada queda «exclusivo web» sin justificación escrita.

## F16-B · Reglas de trabajo
- Rama por fase: `f16/p<N>-<nombre>`, desde `dev`. Commits locales; push/PR solo si la usuaria lo pide.
- Sin PASS de G4 (plan validado) no se modifica código móvil.
- **SDK de Expo — regla única (resuelve la contradicción C-1):** **una rama por salto de SDK**, apiladas (`f16/p0b-sdk52` desde `dev` o desde la rama previa ya validada; `…-sdk53` desde `…-sdk52`; etc.). Dentro de cada rama, **commits atómicos** (dependencias · config · código · pruebas). Entre saltos: `expo-doctor`, `tsc` (móvil y web), `jest`, `prebuild --clean` y un APK de desarrollo probado por la usuaria. No se saltan versiones sin decisión escrita (D-3). *Por qué:* cada salto se puede revertir y bisecar sin arrastrar los demás.
- **Datos locales:** ningún cambio de esquema se mergea sin migración numerada y su prueba (P0-A). **Prohibido** subir `SCHEMA_VERSION` esperando que se descarte la cola.
- **Evidencia:** el hash SHA-256 autoritativo lo calcula el **servidor**; el móvil no calcula hash (D-16 cerrada, 2026-11-18).
- **P0-A es independiente de P0-B/P0-C:** no espera decisiones de publicación (D-1…D-6) y **precede a todo salto de SDK**; P0-B no se abre hasta que P0-A esté en G7.
- **Antes de que una fase use una librería nueva o un salto de SDK**, la compatibilidad se verifica con documentación oficial y se registra con fuente (`COMPARATIVA-SDK.md`).
- **Toda afirmación sobre el código** lleva certeza V/I/D; las I/D no entran al alcance sin pasar a V.
- No se commitean llaves de firma, `google-services.json`, `.jks`, ni `.env`.
- `docs/epics/` no se commitea con `git add docs`: rutas explícitas.
- Lo que requiere un teléfono real se dice como **no verificado** hasta que la usuaria lo pruebe.
- Los números de «propuesta» (p. ej. presupuesto de 6–8 s) se **calibran** en teléfono antes de fijarse.

## F16-C · Reglas de seguridad y privacidad (2026-11-18)
- **Ficha de privacidad y seguridad obligatoria** en todo plan de fase (qué datos, por qué, quién, dónde, cuánto, a quién, cuándo se eliminan). Sin ella el plan no pasa G4.
- **Ninguna limpieza, TTL, logout, cambio de usuario/oficina o actualización elimina datos operativos pendientes (T2).** Todo código que borre datos locales se prueba con T2 presente.
- **No se declara PASS** de GDPR, Play ni OWASP por haber escrito una política o elegido un estándar: solo con evidencia en `SECURITY-VERIFICATIONS.md`.
- **Clasificar cada requisito** (OLA/PLAY/AND/REC/ARQ/PVL/PINV); no presentar buenas prácticas como obligaciones legales ni un proyecto de ley como vigente.
- **Sin PII** en logs, notificaciones, calendario, portapapeles ni telemetría; permisos Android solo con ficha y divulgación previa.
- **No se fija ninguna retención definitiva** sin revisar contratos y normas sectoriales del cliente financiero. Todo plazo sin fuente es PPA.
- Los textos legales los valida un abogado; los asistentes no afirman cumplimiento legal.
