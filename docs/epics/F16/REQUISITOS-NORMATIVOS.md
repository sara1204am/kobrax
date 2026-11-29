# F16 · REQUISITOS NORMATIVOS Y DE PLATAFORMA (registro con fuente, clase y vigencia)

> 2026-11-18. **Un requisito = una fila.** Ninguna fila es «cumplida» por estar escrita: el estado de evidencia vive en `SECURITY-VERIFICATIONS.md`. No se mezclan buenas prácticas con obligaciones legales ni políticas de Google con artículos del GDPR.
> **Esto no es asesoría legal.** Todo lo marcado **PVL** necesita validación de un abogado antes de afirmarse en una política de privacidad o ante un cliente.

## Clasificación (columna «Clase»)
| Sigla | Significado |
|---|---|
| **OLA** | OBLIGACIÓN LEGAL APLICABLE (norma vigente que aplica a Kobrax o a sus clientes en un escenario identificado) |
| **PLAY** | REQUISITO OBLIGATORIO DE GOOGLE PLAY (política de plataforma, no ley) |
| **AND** | REQUISITO TÉCNICO DE ANDROID |
| **REC** | CONTROL DE SEGURIDAD RECOMENDADO (buena práctica; no obligación) |
| **ARQ** | DECISIÓN DE ARQUITECTURA (la tomamos nosotros; revisable) |
| **PVL** | PENDIENTE DE VALIDACIÓN LEGAL |
| **PINV** | PENDIENTE DE INVESTIGACIÓN |
**Lectura de la fuente (columna «Fuente / lectura»):** **L** = texto oficial leído el 2026-11-18 · **R** = leído solo en recitales o resumen · **C** = conocimiento general del texto, **no releído hoy** (validar antes de citarlo).

## A. GDPR (Reglamento (UE) 2016/679) — fuente: [EUR-Lex](https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX:32016R0679), comprobado 2026-11-18, versión consolidada del sitio
**Aplicabilidad (la pregunta previa):** no aplica «porque se publique en Google Play». Aplica por **Art. 3**: establecimiento en la UE (3.1), oferta de servicios a personas **en la UE** o control de su comportamiento en la UE (3.2). En el modelo B2B, **cada organización cliente es el responsable** y Kobrax suele ser **encargado** (Art. 28); Kobrax es **responsable** de sus propios datos de cuentas de usuario/cobradores (alta, autenticación, facturación, soporte) — **PVL**. Escenarios a decidir con el abogado: (1) solo Bolivia; (2) cliente empresarial con establecimiento en la UE (el tratamiento «en el contexto de» ese establecimiento queda sujeto aunque el encargado esté fuera, por contrato DPA); (3) personas ubicadas en la UE; (4) transferencias a subencargados fuera del EEE (Cap. V).
| ID | Requisito | Clase | Fuente / lectura | Aplicación en Kobrax |
|---|---|---|---|---|
| G-01 | Alcance territorial | OLA/PVL | Art. 3(2)(a)(b) — **L** | Determinar por cliente; no asumir |
| G-02 | Principios: licitud, lealtad, transparencia, finalidad, minimización, exactitud, limitación de conservación, integridad/confidencialidad, responsabilidad proactiva | OLA (si aplica G-01) | Art. 5(1)(a-f) y 5(2) — **L** (5(1)(e) leído; resto **C**) | Guían `DATA-RETENTION.md` y `DATA-INVENTORY.md` |
| G-03 | Base legal por tratamiento; **no** usar consentimiento para todo | OLA | Art. 6(1)(a-f) — **L** | Típico: contrato (6.1.b) y obligación legal/interés legítimo del cliente (6.1.c/f); consentimiento solo para lo opcional (p. ej. avisos, integraciones) |
| G-04 | Categorías especiales (Art. 9): no se presumen por ser datos financieros | OLA/PVL | Art. 9 — **C** | Verificar si hay salud/fallecimiento en `SPECIAL` de visitas (`visit-result` «gestión especial: fallecimiento, enfermedad…») → **riesgo real** |
| G-05 | Información al titular | OLA | Arts. 12–14 — **C** | Política de privacidad y avisos; para datos del deudor es obligación del **responsable (el cliente)**; Kobrax provee los textos/medios |
| G-06 | Derechos: acceso, rectificación, supresión, limitación, portabilidad, oposición | OLA | Arts. 15–21 — **C**; 17(3) excepciones — **L** (encabezado) | Cauce web existente (a auditar); en móvil: iniciar, no ejecutar |
| G-07 | Decisiones automatizadas | OLA/PVL | Art. 22(1) — **L** | Ver G-15 |
| G-08 | Plazo de respuesta: **un mes** desde la recepción | OLA | Art. 12(3) — **L**. Prórroga de dos meses más en casos complejos (con aviso motivado al solicitante) — **C** | SLA interno: recibir, acusar, responder ≤ 1 mes; alertas |
| G-09 | Contrato de encargado (DPA): objeto, duración, instrucciones, confidencialidad, seguridad, subencargados, asistencia, devolución/supresión | OLA | Art. 28 — **R** (recital 81); contenido del 28(3) — **C** | Plantilla DPA con clientes UE; lista de subencargados (`DATA-INVENTORY §3`) |
| G-10 | Registro de actividades | OLA | Art. 30; **30(5)**: la excepción para < 250 personas **no aplica** si el tratamiento no es ocasional, es de riesgo o incluye categorías especiales — **L** | Kobrax trata de forma continua → mantener registro como encargado (Art. 30(2)) |
| G-11 | Seguridad: confidencialidad, integridad, disponibilidad, resiliencia, pruebas periódicas | OLA | Art. 32 — **C** | `SECURITY-PRIVACY.md`; MASVS como evidencia técnica (REC) |
| G-12 | Brechas: autoridad ≤ **72 h** desde que el **responsable** tiene constancia; el **encargado** avisa «sin dilación indebida»; a los afectados si hay alto riesgo | OLA | Art. 33(1)(2) — **L**; Art. 34 — **C** | Procedimiento de incidentes (detección, cadena de aviso al cliente, plantilla) |
| G-13 | DPIA | OLA/PVL | Art. 35 — **C** | Probable para geolocalización + finanzas + segmentación/scoring → **recomendado hacerla** |
| G-14 | DPO | OLA/PVL | Art. 37(1): obligatorio si autoridad pública, o actividad principal con **seguimiento regular y sistemático a gran escala**, o categorías especiales a gran escala — **L** | Evaluar con el abogado (¿seguimiento a gran escala? no hay tracking continuo, D-11) |
| G-15 | IA/scoring: ¿decisión **únicamente** automatizada con efectos jurídicos o similares? | OLA/PVL | Art. 22(1) — **L** | Inventariar qué hace la IA y si hay humano en el circuito (`DISCOVERY` agente de seguridad) |
| G-16 | Transferencias internacionales: adecuación, cláusulas tipo, subencargados | OLA/PVL | Arts. 44–49 — **C** | Si hay clientes UE: mapa de ubicación de infraestructura y subencargados |
| G-17 | Protección de datos desde el diseño y por defecto | OLA | Art. 25 — **C** | Principio A del mandato; requisito de ficha (`PRINCIPIOS §4`) |
| G-18 | Limitación de conservación | OLA | Art. 5(1)(e) — **L** | **Sin plazo universal**; `DATA-RETENTION.md` |

## B. Google Play — fuente: Play Console Help (comprobado 2026-11-18)
| ID | Requisito | Clase | Fuente / lectura | Aplicación en Kobrax |
|---|---|---|---|---|
| P-01 | Política de privacidad en URL pública, activa, **no geobloqueada, no PDF, no editable**, enlazada en Play Console **y accesible dentro de la app**; con identidad del desarrollador y contacto, datos accedidos/recogidos/usados/compartidos, destinatarios, seguridad, **retención y eliminación** | PLAY | [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311) — **L** | La web ya tiene `/privacidad` (auditar contenido vs esta lista) |
| P-02 | **Divulgación destacada y consentimiento afirmativo** antes del permiso/recolección de datos sensibles; en la app, en uso normal; **no** solo en la política; no se interpreta como consentimiento salir de la pantalla | PLAY | ídem — **L** | Ubicación, cámara, notificaciones, (calendario si C-2): pantalla previa propia |
| P-03 | Datos personales y sensibles (incl. **financieros**, ubicación, cámara) solo para la funcionalidad esperada; no venderlos; **HTTPS** | PLAY | ídem — **L** | SSL pinning ya existe; revisar SDK |
| P-04 | **Data safety** completa y exacta, **incluidos SDK**; «cifrado en tránsito» solo si **todo** lo que sale (SDK incluidos) va cifrado; coherente con la política; pregunta de eliminación | PLAY | [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) — **L** (los tracks solo-internos están exentos; cerrado/abierto/producción **no**) | `DATA-INVENTORY §3` alimenta el formulario. Cambios de 2023-12 vistos en la página; versión posterior **PINV** |
| P-05 | **Eliminación de cuenta**: iniciarla **en la app** y en un **recurso web** (URL declarada en Play Console); eliminar también los datos asociados; desactivar/congelar **no** cuenta; retenciones por seguridad, fraude o regulación se **declaran en la política** | PLAY | [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111) y User Data — **L** | Web: `/eliminar-cuenta` (auditar). Móvil: P1 |
| P-06 | **Financial Features Declaration** obligatoria (también «no tengo funciones financieras»). Categorías oficiales: préstamo directo, facilitador de préstamos, adelanto de salario, banca, línea de crédito, microfinanzas, pagos móviles, transferencias, BNPL, cripto, trading, crowdfunding, monitoreo de crédito, asesoría financiera, seguros, **Otra**. **No hay categoría «cobranza»** | PLAY | [Declaración financiera](https://support.google.com/googleplay/android-developer/answer/13849271) — **L** (la página muestra 2023 como fecha de cumplimiento; la vigencia actual **PINV**) | Kobrax no concede ni intermedia préstamos (a verificar en funciones: `payment-requests`, créditos). Marcar «Otra»/«no provee» según criterio documentado; **PVL**. Si alguna función los acerca a «loan facilitator» se exige licencia/documentación |
| P-07 | Política de préstamos personales: aplica a **lenders y facilitators**; revisar que ninguna función los convierta en tales | PLAY | Financial Services policy — **PINV** (no leída hoy) | Documentar el criterio con evidencia de funciones |
| P-08 | Ubicación en primer plano preferida; segundo plano exige justificación/declaración | PLAY | Location policy — **PINV** (no leída hoy) | Hoy solo primer plano (`app.json`); D-11 no hay tracking |
| P-09 | Permisos de cámara/archivos mínimos; preferir Photo Picker; Calendario/Contactos: preferir Intents | PLAY | Permissions policy — **PINV** | `PERMISSIONS-MATRIX.md` |
| P-10 | Notificaciones: `POST_NOTIFICATIONS` (Android 13+) | AND | developer.android.com — **PINV** | Ya declarado |
| P-11 | **SDK de terceros**: el desarrollador responde por los datos que recogen; si un SDK recoge por defecto, evidencia de cumplimiento **en 2 semanas** si Google lo pide; se retira el SDK que no pueda cumplir | PLAY | User Data — **L** | Inventario de SDK (`DATA-INVENTORY §3`) |
| P-12 | Datos de UE/UK/Suiza: cumplir la ley aplicable | PLAY | User Data — **L** | Ver G-01 |
| P-13 | **Target API 36** (desde 2026-08-31) y **16 KB** (updates desde 2027-02-01) | AND/PLAY | Verificado en la sesión previa (`DISCOVERY-G1 §7`) | P0-B |
| P-14 | 12 testers × 14 días antes de producción (cuentas personales nuevas) | PLAY | `DISCOVERY-G1 §7` | D-1 |

## C. Android — fuente: [Auto Backup](https://developer.android.com/identity/data/autobackup), comprobado 2026-11-18
| ID | Hecho | Clase | Implicación |
|---|---|---|---|
| A-01 | **Auto Backup está activo por defecto** (`allowBackup` por defecto `true`) y respalda **bases de datos, archivos internos y SharedPreferences** de la app, hasta 25 MB, en Google Drive (cifrado de extremo a extremo en Android 9+ si hay bloqueo de pantalla) | AND | La base `kobrax.db` y `queue-photos/` entrarían al respaldo salvo exclusión |
| A-02 | Se excluyen por sistema `cache`, `code_cache` y `no_backup` | AND | Opción: mover datos que no deben respaldarse a `noBackupFilesDir` |
| A-03 | Apps que apuntan a **API 31+** usan **`dataExtractionRules`** (`<cloud-backup>`, `<device-transfer>`); para ≤ 30 se usa `fullBackupContent` | AND | Con target 36 hacen falta **ambas** reglas (por compatibilidad) |
| A-04 | **`allowBackup="false"` puede no desactivar la transferencia dispositivo-a-dispositivo** en algunos fabricantes (apps API 31+) | AND | **No basta con `allowBackup=false`**: excluir explícitamente en `device-transfer` (corrige la redacción de D-18) |
| A-05 | Los tokens/credenciales no deben ir en SharedPreferences/archivos si se quieren respaldar bien; Google recomienda Block Store | AND/REC | Aquí **no** queremos respaldar credenciales: se excluyen |
| A-06 | La restauración reinstala datos **antes** del primer arranque | AND | Una base restaurada sin su llave de Keystore queda ilegible (S-8) |

## D. OWASP MASVS v2 / MASTG — fuente: [OWASP MAS](https://mas.owasp.org/MASVS/), comprobado 2026-11-18 (**lectura secundaria**; texto exacto de cada control **PINV**: se lee del repositorio oficial al abrir la fase)
Ocho grupos: **STORAGE, CRYPTO, AUTH, NETWORK, PLATFORM, CODE, RESILIENCE, PRIVACY**. Clase **REC** (estándar de evaluación elegido por nosotros, **ARQ**); no es obligación legal. **Declarar «cumple MASVS» exige las pruebas de MASTG**; elegir el estándar no lo declara cumplido. RESILIENCE es una **decisión de riesgo** (apps de dinero); se decide con la usuaria, no se impone.

## E. Bolivia — **distinguir vigente vs proyecto** (comprobado 2026-11-18; **lectura secundaria**, **PVL**)
| ID | Norma | Estado | Qué dice (resumen) | Clase |
|---|---|---|---|---|
| B-01 | Constitución Política del Estado: derecho a la privacidad e **Acción de Protección de Privacidad** (reclamar acceso, corrección o eliminación de datos) | **Vigente** (según la nota de prensa consultada; artículos exactos **PINV**) | Vía judicial para quien se vea afectado | OLA/PVL |
| B-02 | Ley 164 (Telecomunicaciones y TIC) y reglamento | **Vigente** (**PINV**: alcance sobre datos personales) | | OLA/PVL |
| B-03 | Normativa **ASFI** (servicios financieros, confidencialidad, central de riesgos) | **Vigente** para entidades reguladas; aplica a los clientes financieros de Kobrax y vía contrato | | PVL/PINV |
| B-04 | **PL 538/2025-2026 «Protección de Datos Personales»** (Cámara de Diputados) | **PROYECTO**: figura «en tratamiento» según una búsqueda; la página oficial consultada **no** mostró el expediente → **PINV**. Anteproyectos previos (AGETIC 2024, InternetBolivia) **no** son ley | **No es obligación** | PINV |
**Regla:** nada de B-04 se presenta como obligación. Se puede adoptar como **buena práctica (REC)** si la usuaria lo decide.

## F. Lo que falta por leer y quién lo cierra
GDPR Art. 9, 13–15, 25, 28(3), 32, 34, 35, 44–49 (releer en EUR-Lex y validar con abogado) · políticas de Play: Financial Services, Location, Permissions, Photo/Video, Notifications, versión vigente de Data safety · texto oficial de MASVS/MASTG por control · Constitución y Ley 164 en el portal oficial · obligaciones **contractuales y sectoriales** de cada entidad financiera cliente (**no se fija ninguna conservación definitiva sin ellas**).
