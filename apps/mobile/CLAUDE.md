# KOBRAX — Agente: App Mobile (Cobrador en Campo)
# Ubicación: apps/mobile/CLAUDE.md

## Contexto de Uso Crítico
El cobrador opera en campo: zonas con señal débil, manos ocupadas, sol directo.
La app DEBE funcionar sin internet **y** aprovechar la conexión cuando la hay: online y offline son experiencias de primer nivel (ver `docs/epics/F16/PRINCIPIOS.md`, que prevalece sobre este archivo). La UX debe ser de máxima simplicidad.

## Stack Mobile
- React Native 0.74 + Expo SDK 51 · TypeScript strict
- **Estilos: StyleSheet + design tokens** (`src/theme.ts`, espejo de `packages/shared` / `design-system.md`).
  > Nota (2026-06-18): este doc previó NativeWind, pero el código se estandarizó en **StyleSheet + tokens**
  > (ver `components.tsx`). Esa es la base vigente; **no** se reintroduce NativeWind ni se migra a Tamagui/Paper.
- **Navegación: expo-router** (file-based, sobre React Navigation) + Reanimated para transiciones
- **expo-sqlite** — almacenamiento local offline (P6): una tabla `cache` genérica (descartable) y una `queue` (lo que aún no llegó al servidor), todo en `src/db.ts`, que es el único archivo que escribe SQL. **No es WatermelonDB** (ver `docs/epics/F10/plans/P6-offline-sync.md §4 D1`)
- Expo Location (GPS, solo primer plano) · **expo-image-picker** (cámara) + expo-image-manipulator (fotos ≤ 800 KB) · Expo FileSystem (copia durable de fotos pendientes en `queue-photos/`). **No hay `expo-camera` ni captura de firma** (la API acepta evidencia `SIGNATURE`; el móvil no la implementa — decisión D-10 de F16)
- NetInfo (conectividad) · Zustand (estado global) · React Query + sync layer propio (F10)

### Capa de UI premium (calidad sin peso) — decisión 2026-06-18
Objetivo: la app **se siente fluida y premium en un teléfono barato bajo el sol**, sin traicionar
offline-first ni la simplicidad del cobrador. Lo premium viene del **craft**, no de una librería pesada.
- **Reanimated 3** — microinteracciones en UI thread (press, transiciones, skeletons, slide del banner offline). Da ~80% de la sensación premium sin costar fluidez.
- **react-native-gifted-charts** (NO Victory XL / Skia) — solo 1–2 visuales que el cobrador valora (anillo de progreso/meta del día). Ligero, sin dependencia Skia.
- **expo-haptics** — feedback sutil al registrar pago/visita. Se *siente* premium, peso ~0.
- **FlashList** (no FlatList) para listas de créditos (cartera, mora, agenda).
- ❌ Descartados: **Tamagui / React Native Paper** (reescriben la base de tokens, look genérico no-marca, peso) y **Skia + Victory Native XL como base** (peso de build/bundle, jank en gama baja). Skia queda como opción futura solo si aparece un visual custom que lo justifique.

### Tres reglas de diseño (las impone "premium bajo el sol en gama baja")
1. **Sol → contraste, no decoración.** El dato accionable (monto, nombre, días de mora) siempre en `navy`/`textPrimary`; los grises suaves (`textMuted`/`textSecondary`) solo para labels secundarios. Contraste ≥ 4.5:1.
2. **Gama baja → presupuesto de performance explícito.** Arranque < 2 s, listas a 60 fps, animación **solo** en UI thread (Reanimated, nunca `Animated` de JS), y desactivable si el device es lento o `Reduce Motion` está activo.
3. **Premium ≠ recargado → animación con propósito.** Cada microinteracción confirma una acción (press, check al guardar pago, slide del banner). Animación sin función = batería gastada + percepción de lento.

## Principio Online y Offline de primer nivel (NO NEGOCIABLE)
```
Modelo D+R (aprobado en concepto 2026-11-18; diseño: docs/epics/F16/DISENO-DR.md):
1. DIARIO PREVIO: la intención se escribe en la base local (expo-sqlite, tabla `queue`) ANTES de cualquier red.
2. ENVÍO DIRECTO: si la API responde, se envía en el acto (no se espera a que drene la cola).
3. COLA DE RESPALDO: sin red, API caída o resultado desconocido → queda pendiente y se entrega al recuperar
   la API, en orden por entidad y con la MISMA clave de idempotencia (sin duplicados).
4. Estados visibles: Guardado en el teléfono · Enviando · Pendiente · Confirmado · Rechazado · Requiere tu atención.
5. Conflictos: EL SERVIDOR MANDA. No hay last-write-wins: 409/422/404 se muestran como rechazo explicado.
6. Sesión vencida NO es offline: la acción se conserva y se reanuda tras entrar.

Estado HOY (verificado 2026-11-18): la app ya envía directo y encola solo ante `offline`. TODAVÍA NO existen
el diario previo, el estado «Confirmado» ni la sonda de la API (F16 P2). Nunca se borra una acción
pendiente por un cambio de versión de la app (F16 P0-A). No bloquear al cobrador más allá del presupuesto de envío.
```

## Estructura de Carpetas
> **Navegación real: expo-router (file-based).** Tabs = componente nativo `Tabs` de
> expo-router (cubre el TabBar del diseño, teñido con tokens); no hay renderer de tab bar propio.
> Set de tabs = **Figma `42:3069`** (ver [`docs/epics/F10/ui-screen-map.md §6`](../../docs/epics/F10/ui-screen-map.md)):
> **Inicio · Agenda · Rutas · Cobranza · Más** — *no* `route/cases/payments/profile`.
> No hay «casos»: todo cuelga del crédito (la ficha de mora vive bajo Cobranza); Pagos → "Cobranza"; Perfil → dentro de "Más".

```
apps/mobile/
├── app/                          # expo-router (file-based)
│   ├── (auth)/                   # login, mfa, mfa-setup, select-account, forgot, unlock, biometric-setup
│   ├── (app)/                    # offline, force-password-change (fuera de tabs)
│   ├── (tabs)/                   # shell de campo — 5 tabs (Slice 0)
│   │   ├── _layout.tsx           # <Tabs> nativo + tokens + íconos Ionicons
│   │   ├── index.tsx             # Inicio (Home/Jornada)
│   │   ├── agenda.tsx            # Agenda diaria de gestiones
│   │   ├── rutas.tsx             # Rutas del día (mapas en dev build)
│   │   ├── cobranza.tsx          # Cartera (clientes y préstamos) + Mora (créditos en mora del cobrador); pagos y gestiones se registran desde sus fichas
│   │   └── mas.tsx               # Overflow: perfil, config, import (gating por rol en F3)
│   ├── _layout.tsx  index.tsx    # root + splash
└── src/                          # lógica y UI (layout PLANO, no por dominio)
    ├── theme.ts                  # tokens (espejo de packages/shared / design-system.md)
    ├── components.tsx            # UI de auth (Button, Field, Hero, Card, ...)
    ├── ui.tsx                    # fundación de campo: Header, StatusBadge, ListRow, EmptyState, BottomSheet
    ├── api.ts  auth-service.ts  session.ts  biometric.ts  post-login.ts
    └── db.ts (expo-sqlite: caché + cola) · *.service.ts (uno por dominio, sobre `api-client.ts`) · queue-photos.ts · evidence/location por slice · store/ (Zustand)
```

## Design System Mobile (Kobrax Tokens)

### Colores (NativeWind custom config)
```javascript
// tailwind.config.js
colors: {
  'k-navy':        '#1A3A52',
  'k-slate':       '#2B5A7D',
  'k-periwinkle':  '#5B7DBE',
  'k-light-bg':    '#D8E5F2',
  'k-purple':      '#7B68D6',
  'k-soft-periw':  '#8B9FD6',
  'k-highlight':   '#F0ECFF',
  'k-bg':          '#F8F9FB',
  'k-text':        '#1A2B3E',
  'k-text-2':      '#5B7795',
  'k-text-muted':  '#8FA3B8',
  'k-success':     '#27AE60',
  'k-success-bg':  '#E8F8F0',
  'k-danger':      '#DC3545',
  'k-danger-bg':   '#FCE8E8',
  'k-border':      '#D8E5F2',
}
```

### Tipografía
```
H1: 24px / 600 / k-navy
H2: 20px / 600 / k-navy
H3: 17px / 600 / k-text
Body: 15px / 400 / k-text       ← mínimo en mobile
Secondary: 13px / 400 / k-text-2
Caption: 12px / 400 / k-text-muted  ← mínimo absoluto
```

### Componentes Base

**Button**
```tsx
// Variantes: primary | secondary | ghost | danger
// Tamaño mínimo: height 52px (cobrador con guantes)
<Button variant="primary" onPress={handleSubmit}>
  Registrar Pago
</Button>
```

**CreditCard**
```tsx
// Muestra: nombre deudor, monto, días mora, estado, distancia
// Tap → navega a la ficha de mora del crédito
```

**EvidenceCapture**
```tsx
// Siempre captura: foto + GPS + timestamp
// Comprime foto a max 800KB antes de guardar
// El HASH AUTORITATIVO (SHA-256) lo calcula el SERVIDOR sobre el archivo recibido (uploads.service.ts).
// El móvil NO calcula hash. La foto se comprime y se sube a la API (hoy el servidor la guarda en disco local; S3/R2 no está implementado).
```

**SignatureCapture** — NO IMPLEMENTADO (decisión D-10 de F16). La API acepta evidencia `SIGNATURE`; el móvil no la captura. Solo se construye si un cliente/banco la exige.

**OfflineIndicator**
```tsx
// Banner rojo/amarillo cuando no hay internet
// Muestra: "Sin conexión · X acciones pendientes de enviar"
// Solo informativo, NO bloquea ninguna acción
```

## Permisos Android (verificado en `app.json`, 2026-11-18)
`ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` (solo primer plano) y `POST_NOTIFICATIONS`. La cámara se usa vía `expo-image-picker`. Ningún permiso nuevo sin una ficha (`docs/epics/F16/PRINCIPIOS.md §4`): no `READ_CONTACTS`, ni ubicación en segundo plano, ni alarmas exactas, ni calendario sin decisión escrita.

## Flujo de Evidencia Digital
```
1. Cobrador toca "Registrar Visita"
2. App obtiene GPS → lat, lng, accuracy, timestamp
3. Si se requiere foto → cámara (expo-image-picker)
   a. Compresión a max 800KB (ImageManipulator)
   b. COPIA a documentDirectory/queue-photos/ (no se borra sola)
   c. Entra a la cola local junto con la visita
4. Se envía directo si la API responde; si no, queda pendiente
5. El SERVIDOR calcula el SHA-256 del archivo recibido y lo guarda (uploads.service.ts)
6. Foto ausente al enviar → fallo EXPLÍCITO (photo.lost), nunca silencioso
```

## Sincronización (estado real y objetivo)
```
HOY (verificado): NO hay temporizador de 30 s ni backoff de 3 intentos. La cola se drena al volver a
primer plano, al cambiar la conectividad y por acción manual (Más › Pendientes). Todo 4xx salvo 408/429/426
es rechazo definitivo; un 401 conserva la cola.
OBJETIVO (F16 P2, docs/epics/F16/DISENO-DR.md): commit() único, envío directo, sonda GET /health/live,
backoff con jitter, orden por entidad, idempotencia por op_id, estados visibles. El servidor manda.
Sin tareas en segundo plano (no se asume). Nunca perder datos locales ante fallo de sync.
```

## Seguridad Mobile
- Tokens JWT guardados en SecureStore (Expo), nunca en AsyncStorage
- Biometría opcional para abrir la app (expo-local-authentication)
- Timeout de sesión: 8 horas de inactividad
- PIN de respaldo si biometría no disponible
- Certificado SSL pinning en requests a la API
