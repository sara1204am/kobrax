# F16 · COMPARATIVA DE MAPAS: autoalojar vectoriales vs proveedor comercial con offline explícito (D-7, **sin aprobar**)

> 2026-11-18. Propósito: que decidas con datos, no que se elija un proveedor. **No se aprueba el autoalojamiento.** La decisión depende de una **prueba con una ruta real** (§5) que requiere tu orden. Certeza: **V** verificada · **I** inferida · **D** desconocida. Los precios de terceros vienen de comparativas secundarias (**no** de las páginas de precios oficiales) y **deben verificarse con cada proveedor por escrito** antes de decidir; no son cifras de contrato.

## 1. Punto de partida (V)
- El móvil usa MapLibre RN 10.2.1 (`package.json`) y ya tiene `maps/offline-packs.service.ts` (crea paquetes, sin ninguna pantalla que lo invoque) y `maps/tiles.ts:1-13,21,31-34`: estilo por defecto = **tiles públicos de OpenStreetMap**, que la política de OSM **prohíbe** para descarga masiva/offline y para producción comercial.
- MapLibre RN v11 cambia los paquetes: `id` UUID, `mapStyle`, `bounds` como `[w,s,e,n]`, `metadata:{name}` (V, guía de migración). Todo lo que se diseñe debe valer para v10 y v11.
- La ruta funciona **sin mapa** (lista ordenada + `geo:`/navegación externa). El mapa offline es una **mejora**, no un requisito para operar (Principio 1: la jornada no depende de él).

## 2. Opciones
| # | Opción | Qué es | Compatible con MapLibre RN |
|---|---|---|---|
| **S** | **Autoalojar** vectoriales | Datos de OpenStreetMap (ODbL) → teselas vectoriales (Planetiler/OpenMapTiles o Protomaps) → archivo `PMTiles`/`MBTiles` por país o ciudad en un almacenamiento de objetos con CDN (p. ej. Cloudflare R2; **hoy Kobrax NO usa R2 ni S3**: los archivos viven en disco local de la API, `uploads.service.ts`, V) + estilo, **glifos (fuentes) y sprites** servidos por nosotros | Sí (estándar abierto) |
| **C1** | **Proveedor comercial con offline explícito** (p. ej. MapTiler, Stadia Maps, Geoapify, Jawg, Thunderforest, HERE) | Teselas vectoriales o raster servidas con clave de API; algunos permiten descarga offline **limitada** o por contrato | Sí si sirven estilo/teselas estándar |
| **C2** | **Mapbox** | Descarga offline **documentada** (las teselas descargadas se facturan como solicitudes de teselas; las descargas offline no cuentan en MAU, según la documentación citada) | **No con MapLibre:** sus términos exigen el SDK de Mapbox (`@rnmapbox/maps`) → cambio de librería y de licencia |
| **N** | **Sin teselas offline** | Mapa solo con red; sin red: lista de paradas, coordenadas, navegación con la app externa del teléfono (que gestiona sus propios mapas offline) y un **mapa base mínimo empaquetado** (países/regiones a zoom bajo) | Sí |
Google Maps queda fuera: sus términos no permiten guardar teselas y no es MapLibre.

## 3. Comparación técnica y económica
| Criterio | S · Autoalojar | C1 · Comercial (offline explícito) | N · Sin offline |
|---|---|---|---|
| **Derecho a offline** | Total (datos ODbL; requiere atribución «© OpenStreetMap contributors» en la app) | **Solo si el contrato/ToS lo dice por escrito**: en lo revisado, MapTiler menciona excepciones limitadas de descarga y Stadia **no** muestra cláusula offline en las fuentes encontradas (**D** en ambos) | No aplica |
| **Calidad visual** | Estilo propio (Protomaps/OpenMapTiles/OSM Liberty); sin POIs comerciales ricos | Estilos pulidos | Básica |
| **Cobertura LatAm** | La de OSM (buena en ciudades; calles y números variables, **D** por país de clientes) | Igual base OSM + curación propia | — |
| **Tamaño de un paquete por ciudad** | Controlable (por zoom y bbox): orden de decenas de MB para una ciudad a zoom ≤16 — **D, se mide en la prueba** | Depende del proveedor y del límite de teselas por descarga (**D**) | 0 |
| **Costo fijo** | Almacenamiento R2 ≈ unos pocos GB (**I**: tarifa de almacenamiento baja y sin cargo por salida de datos en R2; verificar en la página oficial) + trabajo de generación | Plan mensual (órdenes de magnitud citados por comparativas: decenas de USD/mes en planes de entrada; **verificar**) | 0 |
| **Costo variable** | Casi nulo (lecturas) | Por teselas o sesiones: cada descarga offline puede consumir cuota; **modelo abajo** | 0 |
| **Esfuerzo inicial** | **Alto:** pipeline de datos, estilo, glifos, sprites, CDN/CORS, versionado de paquetes | Bajo: clave + URL de estilo | Mínimo |
| **Mantenimiento** | Re-generar extractos (trimestral/semestral), vigilar cambios de formato, mantener estilo | El proveedor | 0 |
| **Dependencia / riesgo** | Propio: si falla R2, falla el mapa (no la jornada) | Cierre de plan, cambio de precios, cambio de términos offline | 0 |
| **Privacidad** | Solo tus servidores ven las áreas descargadas | El proveedor ve las zonas pedidas (revisar su política) | — |
| **Encaje con v10 y v11** | Sí (URL de estilo y teselas propias) | Sí | Sí |
| **Tiempo hasta usable** | semanas | días | inmediato |

**Modelo de costo variable (rellenar con tus datos, no con los míos):**
`descargas/mes = cobradores × cambios de zona al mes` · `teselas por paquete ≈ (área km² × teselas/km² a los zooms elegidos)` (se obtiene en la prueba) · `costo = max(0, descargas × teselas − cuota gratuita) × precio por 1000 teselas`. Con un proveedor que cobre por teselas, **medir las teselas reales de una ruta** (§5) da el número que falta.

## 4. Lo que se sabe y lo que no
| Afirmación | Cert. |
|---|---|
| OSM público no sirve para offline/producción | V (`tiles.ts`, política de OSM) |
| MapLibre RN soporta paquetes offline por región con progreso y borrado | V (servicio existente y guía v11) |
| Mapbox permite offline con su SDK y factura teselas | V (documentación citada) / precios **D** |
| MapTiler permite offline en casos limitados | **I** (un análisis de términos de un tercero; confirmar con el texto oficial y por escrito) |
| Stadia/Geoapify/Jawg/Thunderforest permiten offline | **D** |
| Límite de teselas por paquete en MapLibre nativo y comportamiento al superarlo | **D** |
| `pmtiles://` directo en MapLibre Native (sin servidor de teselas) | **D** (si no, se sirve como `z/x/y` desde un Worker/CDN) |
| Tamaño real de un paquete de la ciudad de los cobradores | **D** → la prueba |

## 5. Prueba obligatoria con una **ruta real** (requiere tu orden; no es implementación de producto)
**Qué:** un *spike* descartable (rama aparte, sin merge) en un dev build de SDK 51 con MapLibre 10.2.1 (el estado actual) usando `offline-packs.service.ts`.
**Insumos que necesito de ti:** una ruta real reciente (≥ 15 paradas, coordenadas reales o anonimizadas) y el nombre de las ciudades donde operan.
**Procedimiento:**
1. Calcular el rectángulo de la ruta + 500 m de margen; zooms 11–16.
2. Por cada candidato (**S** con un extracto de esa ciudad; **C1** con 1–2 proveedores que **confirmen offline por escrito**; **N** como línea base) generar el paquete.
3. Medir: nº de teselas, MB en disco, tiempo de descarga en 4G y en Wi-Fi, errores (límites de teselas, 403/429).
4. **Modo avión:** recorrer la ruta (pan/zoom), ver calles, etiquetas, íconos de paradas y la parada actual a zoom 16; reabrir la app; reiniciar el teléfono.
5. Gama baja: fluidez con 40 marcadores y el paquete cargado.
6. Costo: aplicar el modelo §3 con las teselas medidas.
**Criterios de aceptación propuestos (a calibrar contigo):** el recorrido completo se ve y se navega en modo avión; paquete de la jornada ≤ 80 MB y descarga ≤ 2 min en 4G; cero violaciones de términos (confirmadas por escrito); costo mensual estimado dentro de lo que apruebes.
**Resultado:** tabla con las medidas y una recomendación; **la decisión sigue siendo tuya**.
**Preguntas por escrito a cada proveedor C1:** ¿se permite descarga/almacenamiento offline de teselas en una app móvil comercial? ¿hay límite de teselas, de tamaño o de tiempo de caché? ¿cómo se facturan las descargas? ¿qué atribución se exige? ¿garantía de precios?

## 6. Recomendación provisional (no es decisión)
1. **Siempre construir el modo N** (la ruta funciona sin teselas): es el piso de calidad y no depende de nadie.
2. **No elegir S ni C1 hasta tener la prueba.** Si el costo y esfuerzo de S son aceptables y la prueba demuestra paquetes pequeños, S da independencia; si el equipo no quiere operar un pipeline de mapas, C1 con **contrato por escrito** es más rápido.
3. **Descartar C2 (Mapbox)** mientras se mantenga MapLibre.
4. Mientras no haya decisión, **no** poner ninguna UI de «descargar mapa» en producción con los tiles públicos de OSM.
