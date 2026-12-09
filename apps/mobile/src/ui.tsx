/**
 * Fundación UI de campo (F10 Slice 0). Componentes reusables sobre tokens,
 * hermanos de `components.tsx` (auth). StyleSheet + tokens, sin librerías pesadas.
 * El TabBar lo cubre el `Tabs` nativo de expo-router (ver app/(tabs)/_layout.tsx).
 */
import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { initialWindowMetrics, SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

/** Métricas con las que arranca el proveedor de un `Modal` (sin ellas no pinta hasta medir; en pruebas nunca mide). */
export const MODAL_METRICS = initialWindowMetrics ?? { frame: { x: 0, y: 0, width: 0, height: 0 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
import { AgendaItemStatus, AgendaItemType, AgendaOutcome, PortfolioStatus, RouteStatus, RouteStopStatus, type CollectionPriority, type MoraSituation } from '@kobrax/shared';
import { useNetStore } from './store/net';
import { COLORS, RADIUS, SPACING, TYPE } from './theme';

/** App bar navy: título + back opcional + acción derecha opcional. */
export function Header({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <SafeAreaView edges={['top']} style={styles.headerSafe}>
      <View style={styles.header}>
        <View style={styles.headerSide}>
          {onBack && (
            <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Volver">
              <Text style={styles.headerBack}>‹</Text>
            </Pressable>
          )}
        </View>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>{right}</View>
      </View>
    </SafeAreaView>
  );
}

export type BadgeTone = 'neutral' | 'info' | 'success' | 'danger' | 'warning';

const TONES: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: COLORS.lightBg, fg: COLORS.text2 },
  info: { bg: COLORS.highlight, fg: COLORS.purple },
  success: { bg: COLORS.successBg, fg: COLORS.success },
  danger: { bg: COLORS.dangerBg, fg: COLORS.danger },
  warning: { bg: COLORS.warningBg, fg: COLORS.warningText },
};

/** Pill de estado (situación del crédito / VisitOutcome / prioridad → tone al mapear cada pantalla). */
export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const c = TONES[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.badgeText, { color: c.fg }]}>{label}</Text>
    </View>
  );
}

/** Fila de lista pulsable (base de CreditCard/StopRow/ClientRow; se monta en FlashList luego). */
export function ListRow({
  title,
  subtitle,
  right,
  icon,
  expanded,
  onPress,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Fila que despliega sub-filas: cambia el `›` de la derecha por un caret arriba/abajo. */
  expanded?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && onPress && styles.rowPressed]}
    >
      {icon && (
        <View style={styles.rowIcon}>
          <Ionicons name={icon} size={20} color={COLORS.slate} />
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle && (
          <Text style={styles.rowSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
      {expanded !== undefined ? (
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.muted} />
      ) : (
        onPress && <Text style={styles.rowChevron}>›</Text>
      )}
    </Pressable>
  );
}

/**
 * La situación del crédito (F4/08 · D1): **Al día** o **En mora**, derivada del episodio abierto. El
 * castigo es una condición aparte (puede haber 240 días de mora y estar castigado), así que tiene su
 * propia etiqueta y no es un valor de la situación.
 */
export const SITUATION_META: Record<MoraSituation, { label: string; tone: BadgeTone }> = {
  CURRENT: { label: 'Al día', tone: 'success' },
  IN_ARREARS: { label: 'En mora', tone: 'danger' },
};

/** El badge del crédito: Castigado gana (es lo que el cobrador tiene que saber primero); si no, la situación. */
export function situationBadge(situation: MoraSituation, writtenOff: boolean): { label: string; tone: BadgeTone } {
  return writtenOff ? { label: 'Castigado', tone: 'neutral' } : SITUATION_META[situation];
}

/** Etiqueta corta en español para cada prioridad del episodio de mora. */
export const PRIORITY_LABEL: Record<CollectionPriority, string> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

/** Tono de la prioridad: crítica roja, alta ámbar, el resto neutro. Recibe `string` porque el API la manda como texto. */
export function priorityTone(priority: string): BadgeTone {
  return priority === 'CRITICAL' ? 'danger' : priority === 'HIGH' ? 'warning' : 'neutral';
}

/**
 * Tile de KPI del Home (label + valor grande + tono opcional). Sol→contraste: el valor va en
 * `navy`; el label en `muted`. Reusado en Home (P1) y resumen de jornada (P3).
 */
export function StatTile({
  label,
  value,
  tone = 'neutral',
  onDark = false,
  onPress,
}: {
  label: string;
  value: string;
  tone?: 'neutral' | 'success' | 'danger';
  /** Sobre el bloque navy del Inicio: el mismo dato, invertido. Sin esto el valor sale navy sobre navy. */
  onDark?: boolean;
  /** Con esto el número es un acceso: tocar «Vencidos» abre la lista de vencidas, en vez de ser una cifra que no lleva a ningún lado. */
  onPress?: () => void;
}) {
  const valueColor =
    tone === 'success' ? COLORS.success : tone === 'danger' ? COLORS.danger : onDark ? COLORS.white : COLORS.navy;
  const body = (
    <>
      <Text style={[styles.tileValue, { color: valueColor }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.tileLabel, onDark && styles.tileLabelDark]} numberOfLines={2}>
        {label}
      </Text>
    </>
  );
  if (!onPress) return <View style={[styles.tile, onDark && styles.tileDark]}>{body}</View>;
  return (
    <Pressable
      style={[styles.tile, onDark && styles.tileDark]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
    >
      {body}
    </Pressable>
  );
}

/** Color sólido por tono (barra de acento de la tarjeta de crédito, punto de la lista compacta). */
export const TONE_SOLID: Record<BadgeTone, string> = {
  neutral: COLORS.muted,
  info: COLORS.periwinkle,
  success: COLORS.success,
  danger: COLORS.danger,
  warning: COLORS.warning,
};

/**
 * Tarjeta de crédito/cliente (diseño Figma `81:4`): barra de acento a la izquierda (por tono del badge),
 * nombre del deudor en navy, línea secundaria, y a la derecha el monto (alto contraste) sobre la pill de
 * situación. `tag` = etiqueta pequeña extra (categoría de mora, PSF). `action` = botón redondo opcional.
 * Reusada en Cobranza (por cliente y por crédito en mora).
 */
export function CreditCard({
  name,
  caption,
  subtitle,
  amount,
  amountDanger,
  situation,
  writtenOff,
  badge,
  tag,
  action,
  onPress,
}: {
  name: string;
  /** Línea muted extra bajo el nombre (cartera §5.3: "Zona Sur · 2 préstamos"). */
  caption?: string;
  subtitle?: string;
  amount?: string;
  /** Monto en rojo: deuda con mora (§5.3, "cifra dominante en rojo si hay mora"). */
  amountDanger?: boolean;
  /** Situación del crédito. Opcional si se pasa `badge` (la cartera por cliente usa PortfolioStatus). */
  situation?: MoraSituation;
  writtenOff?: boolean;
  /** Badge explícito: gana sobre el derivado de `situation`. */
  badge?: { label: string; tone: BadgeTone };
  /** Etiqueta secundaria junto al badge (categoría de mora «B», fuente «PSF»). */
  tag?: string;
  action?: ReactNode;
  onPress?: () => void;
}) {
  const b: { label: string; tone: BadgeTone } = badge ?? situationBadge(situation ?? 'CURRENT', !!writtenOff);
  return (
    <View style={styles.caseCard}>
      <View style={[styles.caseAccent, { backgroundColor: TONE_SOLID[b.tone] }]} />
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => [styles.caseBody, pressed && onPress && styles.rowPressed]}
      >
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.caseName} numberOfLines={1}>
            {name}
          </Text>
          {caption && (
            <Text style={styles.caseCaption} numberOfLines={1}>
              {caption}
            </Text>
          )}
          {subtitle && (
            <Text style={styles.rowSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        <View style={styles.caseRight}>
          {amount && (
            <Text style={[styles.caseAmount, amountDanger && { color: COLORS.danger }]} numberOfLines={1}>
              {amount}
            </Text>
          )}
          <View style={{ flexDirection: 'row', gap: SPACING.xs }}>
            {tag ? <StatusBadge label={tag} tone="neutral" /> : null}
            <StatusBadge label={b.label} tone={b.tone} />
          </View>
        </View>
      </Pressable>
      {action}
    </View>
  );
}

/**
 * Estado de cartera (§5.3) → etiqueta + tono de badge. El enum es dominio (shared); el color es UI.
 * La promesa no es un estado (F4/08 D1): es información y se muestra aparte. Lo reusa S3 (ficha).
 */
export const PORTFOLIO_STATUS_META: Record<PortfolioStatus, { label: string; tone: BadgeTone }> = {
  [PortfolioStatus.CURRENT]: { label: 'Al día', tone: 'success' },
  [PortfolioStatus.DUE_SOON]: { label: 'Por vencer', tone: 'warning' },
  [PortfolioStatus.OVERDUE]: { label: 'En mora', tone: 'danger' },
  [PortfolioStatus.PAID]: { label: 'Pagado', tone: 'neutral' },
};

/** Estado de la ruta → etiqueta. El enum es dominio (shared); la etiqueta es UI y vive acá. */
export const ROUTE_STATUS_LABEL: Record<RouteStatus, string> = {
  [RouteStatus.PLANNED]: 'Planificada',
  [RouteStatus.IN_PROGRESS]: 'En curso',
  [RouteStatus.COMPLETED]: 'Completada',
  [RouteStatus.CANCELLED]: 'Cancelada',
};

/** Estado de cada parada → etiqueta + tono. Lo usan Rutas (S1) y el mapa activo (S4). */
export const STOP_STATUS_META: Record<RouteStopStatus, { label: string; tone: BadgeTone }> = {
  [RouteStopStatus.PENDING]: { label: 'Pendiente', tone: 'neutral' },
  [RouteStopStatus.IN_ROUTE]: { label: 'En camino', tone: 'info' },
  [RouteStopStatus.VISITED]: { label: 'Visitada', tone: 'success' },
  [RouteStopStatus.SKIPPED]: { label: 'Omitida', tone: 'warning' },
};

/**
 * Barra de progreso (Rutas S1 y S6). Estaba escrita a mano dentro de `(tabs)/rutas.tsx`; ahora la
 * usan la tarjeta de la ruta en curso y el resumen de la jornada.
 *
 * `percent` llega ya calculado y se acota a 0–100: una ruta sin paradas daba `NaN`, y un `NaN` en un
 * `width` deja la barra llena.
 */
export function ProgressBar({ percent, tone = 'success' }: { percent: number; tone?: 'success' | 'navy' }) {
  const pct = Math.max(0, Math.min(100, Math.round(percent) || 0));
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: tone === 'navy' ? COLORS.navy : COLORS.success }]} />
    </View>
  );
}

/**
 * La tarjeta de la parada seleccionada en el mapa activo (Rutas S4 · RT-4): a quién tengo enfrente,
 * cuánto debe y qué puedo hacer. Vive acá y no dentro de la pantalla porque **S5 la reusa** debajo
 * del sheet de registrar resultado.
 *
 * Los recuadros de mora se ocultan solos cuando la parada no tiene crédito: una parada sin crédito
 * sigue siendo una visita válida, y un `Bs 0.00` inventado es peor que no mostrar nada.
 */
export function StopCard({
  title,
  address,
  overdue,
  daysPastDue,
  onPrimary,
  primaryLabel = 'Registrar resultado  →',
  actions,
  thumbnail,
  chips,
}: {
  title: string;
  address?: string;
  /** Ya formateado por el llamador (`money` conoce la moneda). */
  overdue?: string;
  daysPastDue?: number;
  onPrimary?: () => void;
  primaryLabel?: string;
  actions?: ReactNode;
  /** Miniatura de la foto de la casa (la pantalla la monta: `ui.tsx` no conoce la caché de imágenes). */
  thumbnail?: ReactNode;
  /** Fila de datos cortos: tipo y dueño de la dirección, hora fija, cuota, «sin punto en el mapa». */
  chips?: ReactNode;
}) {
  return (
    <View style={styles.stopCard}>
      <View style={{ flexDirection: 'row', gap: SPACING.md, alignItems: 'center' }}>
        {thumbnail}
        <View style={{ flex: 1 }}>
          <Text style={styles.stopTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.stopAddress} numberOfLines={2}>
            {address ?? 'Sin dirección cargada'}
          </Text>
        </View>
      </View>
      {chips}

      {(overdue != null || daysPastDue != null) && (
        <View style={styles.stopStats}>
          {overdue != null && <StatTile label="MONTO EN MORA" value={overdue} tone="danger" />}
          {daysPastDue != null && <StatTile label="DÍAS DE MORA" value={`${daysPastDue} días`} />}
        </View>
      )}

      {onPrimary && (
        <Pressable style={styles.stopPrimary} onPress={onPrimary} accessibilityRole="button">
          <Text style={styles.stopPrimaryText}>{primaryLabel}</Text>
        </Pressable>
      )}
      {actions}
    </View>
  );
}

/**
 * Input de monto con símbolo de moneda y teclado numérico (§4.1, §5.4). El TEXTO es la fuente de verdad
 * (no re-stringifica el número → no pierde centavos, el bug de Agenda); el padre parsea con `Number`.
 * Lo usan el alta de préstamo (V2) y el pago de la ficha (S3).
 */
export function AmountInput({
  value,
  onChangeText,
  currencySymbol = 'Bs',
  placeholder = '0',
  editable = true,
  accessibilityLabel,
}: {
  value: string;
  onChangeText: (t: string) => void;
  currencySymbol?: string;
  placeholder?: string;
  editable?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <View style={[styles.amountBox, !editable && styles.amountBoxDisabled]}>
      <Text style={styles.amountSymbol}>{currencySymbol}</Text>
      <TextInput
        style={styles.amountInput}
        value={value}
        onChangeText={(t) => onChangeText(t.replace(/[^0-9.,]/g, '').replace(',', '.'))}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        editable={editable}
        accessibilityLabel={accessibilityLabel}
      />
    </View>
  );
}

/** Chips de selección única (frecuencia, base de interés, medio de pago…). Wrap horizontal. */
export function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.chipsWrap}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Encabezado gris de sección (uppercase) para agrupar la lista de la Agenda. */
export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

/** Ícono + etiqueta + tono por tipo de gestión agendada (Figma). */
export const AGENDA_TYPE_META: Record<AgendaItemType, { icon: string; label: string; tone: BadgeTone }> = {
  [AgendaItemType.CALL]: { icon: '📞', label: 'Llamada', tone: 'info' },
  [AgendaItemType.VISIT]: { icon: '📍', label: 'Visita', tone: 'success' },
  [AgendaItemType.WHATSAPP]: { icon: '💬', label: 'WhatsApp', tone: 'success' },
  [AgendaItemType.REMINDER]: { icon: '🔔', label: 'Recordatorio', tone: 'warning' },
  [AgendaItemType.PROMISE_TO_PAY]: { icon: '🤝', label: 'Promesa de pago', tone: 'info' },
};

/** Etiqueta en español por estado de agendado. */
export const AGENDA_STATUS_LABEL: Record<AgendaItemStatus, string> = {
  [AgendaItemStatus.SCHEDULED]: 'Agendada',
  [AgendaItemStatus.EXECUTED]: 'Completada',
  [AgendaItemStatus.CANCELLED]: 'Cancelada',
  [AgendaItemStatus.RESCHEDULED]: 'Reagendada',
};

/** Etiqueta + tono de cada desenlace al registrar una gestión (S4). */
export const AGENDA_OUTCOME_META: Record<AgendaOutcome, { label: string; tone: BadgeTone }> = {
  [AgendaOutcome.CONTACTED]: { label: 'Contactado', tone: 'success' },
  [AgendaOutcome.NO_ANSWER]: { label: 'Sin respuesta', tone: 'warning' },
  [AgendaOutcome.WRONG_NUMBER]: { label: 'Número equivocado', tone: 'danger' },
  [AgendaOutcome.NOT_FOUND]: { label: 'No se encontró', tone: 'warning' },
  [AgendaOutcome.WRONG_ADDRESS]: { label: 'Dirección equivocada', tone: 'danger' },
  [AgendaOutcome.PROMISE_KEPT]: { label: 'Confirmó pago', tone: 'success' },
  [AgendaOutcome.PROMISE_BROKEN]: { label: 'No pagó', tone: 'danger' },
  [AgendaOutcome.DONE]: { label: 'Realizado', tone: 'success' },
};

/**
 * Tarjeta de gestión agendada (Agenda S1): barra de acento por tipo (roja si vencida), ícono del tipo,
 * nombre del deudor, hora + tipo, y pill de estado. Reusada en las secciones Para hoy/Completados/Vencidos.
 */
export function AgendaCard({
  name,
  icon,
  typeLabel,
  time,
  statusLabel,
  tone,
  overdue,
  note,
  actions,
  onPress,
}: {
  name: string;
  icon: string;
  typeLabel: string;
  time?: string;
  statusLabel: string;
  tone: BadgeTone;
  overdue?: boolean;
  /** Una línea más bajo la hora y el tipo: quién la asignó, o a quién se le asignó cuando se mira la agenda de un equipo. */
  note?: string;
  /** Acciones rápidas bajo la fila (llamar, WhatsApp, navegar): se toca sin abrir el detalle. */
  actions?: { key: string; label: string; icon: string; onPress: () => void }[];
  onPress?: () => void;
}) {
  return (
    <View style={styles.caseCard}>
      <View style={[styles.caseAccent, { backgroundColor: TONE_SOLID[overdue ? 'danger' : tone] }]} />
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={({ pressed }) => [styles.caseBody, pressed && onPress && styles.rowPressed]}
      >
        <Text style={styles.agendaIcon}>{icon}</Text>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.caseName} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.rowSubtitle} numberOfLines={1}>
            {[time, typeLabel].filter(Boolean).join(' · ')}
          </Text>
          {note && (
            <Text style={styles.rowSubtitle} numberOfLines={1}>
              {note}
            </Text>
          )}
        </View>
        <StatusBadge label={statusLabel} tone={overdue ? 'danger' : tone} />
      </Pressable>
      {actions && actions.length > 0 && (
        <View style={styles.quickRow}>
          {actions.map((a) => (
            <Pressable key={a.key} onPress={a.onPress} accessibilityRole="button" accessibilityLabel={a.label} style={styles.quickBtn}>
              <Text style={styles.quickText}>{a.icon}  {a.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * Filtro segmentado con contador (diseño Figma de la Agenda: Vencidas · Pendientes · Completadas).
 * El segmento activo se rellena en navy; el resto en blanco con borde. `tone` tiñe el valor.
 */
export function SegmentTabs({
  items,
  value,
  onChange,
}: {
  items: { key: string; label: string; count: number | string; tone?: 'neutral' | 'danger' }[];
  value: string;
  onChange: (key: string) => void;
}) {
  // Con más de 5 pestañas (Cobranza suma «PSF») no caben parejas en el ancho del teléfono: se desplazan.
  const scroll = items.length > 5;
  const row = (
    <View style={[styles.segments, scroll && { minWidth: items.length * 72 }]}>
      {items.map((it) => {
        const active = it.key === value;
        const valueColor = active ? COLORS.white : it.tone === 'danger' ? COLORS.danger : COLORS.navy;
        return (
          <Pressable
            key={it.key}
            onPress={() => onChange(it.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentCount, { color: valueColor }]}>{it.count}</Text>
            <Text style={[styles.segmentLabel, { color: active ? COLORS.white : COLORS.text2 }]} numberOfLines={1}>
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  return scroll ? (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
      {row}
    </ScrollView>
  ) : (
    row
  );
}

/** Estado vacío/placeholder centrado (loading/empty por pantalla). */
export function EmptyState({ icon, title, hint }: { icon?: string; title: string; hint?: string }) {
  return (
    <View style={styles.empty}>
      {icon && <Text style={styles.emptyIcon}>{icon}</Text>}
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint && <Text style={styles.emptyHint}>{hint}</Text>}
    </View>
  );
}

/**
 * Hoja inferior de acciones. Usa el `Modal` nativo con slide (sin Reanimated en Slice 0);
 * backdrop tap para cerrar. Se enriquece con gesto/Reanimated cuando una pantalla lo pida.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {/* Un `Modal` es otra ventana: necesita su propio proveedor para conocer los márgenes del sistema (edge-to-edge, SDK 54). */}
      <SafeAreaProvider initialMetrics={MODAL_METRICS}>
        <BottomSheetBody onClose={onClose} title={title}>
          {children}
        </BottomSheetBody>
      </SafeAreaProvider>
    </Modal>
  );
}

function BottomSheetBody({ onClose, title, children }: { onClose: () => void; title?: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.sheetHost}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={[styles.sheet, { paddingBottom: SPACING.xxl + insets.bottom, maxHeight: '90%' }]}>
        <View style={styles.sheetGrip} />
        {title && <Text style={styles.sheetTitle}>{title}</Text>}
        {children}
      </View>
    </KeyboardAvoidingView>
  );
}

/**
 * Fila-selector: muestra lo elegido y abre una hoja al tocarla. Nació en el alta de agenda (S2) y
 * subió acá con su segundo consumidor, el menú del detalle (S6).
 */
export function SelectRow({
  icon,
  value,
  placeholder,
  onPress,
  disabled,
}: {
  icon: string;
  value?: string;
  placeholder?: string;
  onPress: () => void;
  /** Sólo lectura: sin chevron y sin press (p.ej. la fecha en modo edición — mover el día es reagendar). */
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      style={[styles.select, disabled && styles.selectDisabled]}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
    >
      <Text style={styles.selectIcon}>{icon}</Text>
      <Text style={[styles.selectValue, !value && styles.selectPlaceholder]} numberOfLines={1}>
        {value ?? placeholder}
      </Text>
      {!disabled && <Text style={styles.chevron}>›</Text>}
    </Pressable>
  );
}

/**
 * Hoja de opciones de una lista corta (teléfono, crédito, motivo…). Misma historia que `SelectRow`:
 * vivía en el alta de agenda y subió al aparecer el segundo consumidor.
 */
export function PickerSheet({
  visible,
  onClose,
  title,
  options,
  onPick,
  addLabel,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: { key: string; label: string; hint?: string }[];
  onPick: (key: string) => void;
  /** Acción opcional al pie ("Agregar teléfono"): la lista deja de ser un callejón sin salida. */
  addLabel?: string;
  onAdd?: () => void;
}) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      {options.length === 0 && <Text style={styles.pickerEmpty}>No hay opciones disponibles.</Text>}
      {options.map((o) => (
        <Pressable
          key={o.key}
          onPress={() => {
            onPick(o.key);
            onClose();
          }}
          style={styles.pickerRow}
          accessibilityRole="button"
        >
          <Text style={styles.pickerLabel}>{o.label}</Text>
          {o.hint && <Text style={styles.pickerHint}>{o.hint}</Text>}
        </Pressable>
      ))}
      {onAdd && (
        <Pressable onPress={onAdd} style={styles.pickerAdd} accessibilityRole="button">
          <Text style={styles.pickerAddText}>{addLabel}</Text>
        </Pressable>
      )}
    </BottomSheet>
  );
}

/**
 * Banner de conectividad. Informativo, **nunca bloquea** ninguna acción (principio offline-first).
 * Aparece/desaparece según el estado de red; `SafeAreaView` top para no quedar bajo el notch.
 * Se monta una vez sobre las tabs. // ponytail: slide con Reanimated = polish de P1, no bloquea.
 */
export function OfflineIndicator({ onPressPending }: { onPressPending?: () => void } = {}) {
  const isConnected = useNetStore((s) => s.isConnected);
  const pending = useNetStore((s) => s.pendingCount);
  // Con cola pendiente el banner se muestra **aunque haya red**: algo que el cobrador dio por
  // hecho todavía no llegó al servidor, y eso tiene que verse. En ámbar, no en rojo — hay
  // conexión y está subiendo; el rojo es para cuando no hay red.
  if (isConnected && pending === 0) return null;
  const soloPendientes = isConnected && pending > 0;
  const texto = soloPendientes
    ? `Subiendo · ${pending} pendiente${pending === 1 ? '' : 's'}`
    : `Sin conexión${pending > 0 ? ` · ${pending} pendiente${pending === 1 ? '' : 's'} de sync` : ''}`;
  // Con cola, el banner se puede tocar para ver QUÉ falta subir: un número que no se puede
  // auditar no genera confianza. Sin cola no lleva a ningún lado (no habría nada que mostrar).
  const abrible = pending > 0 && !!onPressPending;
  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.offline, soloPendientes && styles.offlinePending]}
      accessibilityRole="alert"
    >
      <Pressable onPress={abrible ? onPressPending : undefined} disabled={!abrible} accessibilityRole="button">
        <Text style={styles.offlineText}>
          {texto}
          {abrible ? '  ›' : ''}
        </Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  quickRow: { flexDirection: 'row', gap: SPACING.sm, paddingHorizontal: SPACING.md, paddingBottom: SPACING.md },
  quickBtn: { paddingVertical: SPACING.xs, paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white },
  quickText: { ...TYPE.secondary, color: COLORS.navy, fontWeight: '600' },
  barTrack: { height: 8, borderRadius: RADIUS.pill, backgroundColor: COLORS.lightBg, marginTop: SPACING.sm, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: RADIUS.pill },

  // ── StopCard (Rutas S4 · RT-4) ──
  stopCard: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
    padding: SPACING.lg,
    gap: SPACING.xs,
  },
  stopTitle: { ...TYPE.h2, color: COLORS.navy },
  stopAddress: { ...TYPE.secondary },
  stopStats: { flexDirection: 'row', marginTop: SPACING.sm, marginBottom: SPACING.xs },
  stopPrimary: {
    backgroundColor: COLORS.navy,
    borderRadius: RADIUS.card,
    // 52 = el mínimo de la guía: el cobrador toca con guantes y bajo el sol.
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  stopPrimaryText: { ...TYPE.body, color: COLORS.white, fontWeight: '600' },

  headerSafe: { backgroundColor: COLORS.navy },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  headerSide: { width: 44, justifyContent: 'center' },
  headerBack: { color: COLORS.white, fontSize: 30, lineHeight: 30 },
  headerTitle: { flex: 1, textAlign: 'center', color: COLORS.white, fontSize: 17, fontWeight: '600' },
  badge: { alignSelf: 'flex-start', borderRadius: RADIUS.pill, paddingHorizontal: 10, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    minHeight: 56,
  },
  rowPressed: { backgroundColor: COLORS.bg },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.lightBg,
  },
  rowTitle: { ...TYPE.body, fontWeight: '600', color: COLORS.text },
  rowSubtitle: { ...TYPE.secondary },
  rowChevron: { color: COLORS.muted, fontSize: 22 },
  tile: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.lg,
    gap: 4,
    minWidth: 0,
  },
  tileValue: { fontSize: 22, fontWeight: '700' },
  tileLabel: { ...TYPE.caption },
  // Sobre navy: el recuadro se hunde en vez de resaltar, y la etiqueta sube de contraste.
  tileDark: { backgroundColor: COLORS.slate, borderColor: COLORS.slate },
  tileLabelDark: { color: COLORS.lightBg },
  // Tarjeta de crédito (Figma 81:4): barra de acento + cuerpo pulsable + acción opcional.
  caseCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    minHeight: 64,
  },
  caseAccent: { width: 4 },
  caseBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  caseName: { ...TYPE.body, fontWeight: '700', color: COLORS.navy },
  caseCaption: { ...TYPE.caption },
  amountBox: {
    flexDirection: 'row', alignItems: 'center', gap: SPACING.sm,
    borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.input,
    paddingHorizontal: SPACING.md, height: 52, backgroundColor: COLORS.white,
  },
  amountBoxDisabled: { backgroundColor: COLORS.lightBg, opacity: 0.7 },
  amountSymbol: { ...TYPE.secondary, color: COLORS.muted, fontWeight: '700' },
  amountInput: { flex: 1, ...TYPE.h3, color: COLORS.navy, padding: 0 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  chip: {
    paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.pill,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.white,
  },
  chipActive: { backgroundColor: COLORS.purple, borderColor: COLORS.purple },
  chipText: { ...TYPE.secondary, color: COLORS.text2, fontWeight: '600' },
  chipTextActive: { color: COLORS.white },
  agendaIcon: { fontSize: 22 },
  caseRight: { alignItems: 'flex-end', gap: 4 },
  caseAmount: { ...TYPE.body, fontWeight: '700', color: COLORS.navy },
  sectionLabel: {
    ...TYPE.caption,
    fontWeight: '700',
    color: COLORS.muted,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: SPACING.sm,
    marginTop: SPACING.md,
  },
  segments: { flexDirection: 'row', gap: SPACING.sm },
  segment: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
  },
  segmentActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  segmentCount: { fontSize: 20, fontWeight: '700' },
  segmentLabel: { ...TYPE.caption, fontWeight: '600' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl, gap: SPACING.sm },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { ...TYPE.h3, textAlign: 'center' },
  emptyHint: { ...TYPE.secondary, textAlign: 'center' },
  sheetHost: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(26,43,62,0.4)' },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: SPACING.xl,
    paddingBottom: SPACING.xxl,
    gap: SPACING.md,
  },
  sheetGrip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: COLORS.border },
  sheetTitle: { ...TYPE.h3, textAlign: 'center' },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 52,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.input,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.sm,
  },
  selectDisabled: { backgroundColor: COLORS.lightBg },
  selectIcon: { fontSize: 16 },
  selectValue: { flex: 1, ...TYPE.body, color: COLORS.text },
  selectPlaceholder: { color: COLORS.muted },
  chevron: { color: COLORS.muted, fontSize: 22 },
  pickerRow: { paddingVertical: SPACING.md, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  pickerLabel: { ...TYPE.body, fontWeight: '600', color: COLORS.text },
  pickerHint: { ...TYPE.caption },
  pickerEmpty: { ...TYPE.secondary, textAlign: 'center', paddingVertical: SPACING.lg },
  pickerAdd: { paddingVertical: SPACING.md, alignItems: 'center' },
  pickerAddText: { ...TYPE.body, fontWeight: '700', color: COLORS.purple },
  offline: { backgroundColor: COLORS.warningBg, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm },
  // Hay red y está subiendo: se avisa, pero más suave que el "sin conexión".
  offlinePending: { backgroundColor: COLORS.lightBg },
  offlineText: { ...TYPE.secondary, color: COLORS.warningText, textAlign: 'center', fontWeight: '600' },
});

/** Botón de acción de una ficha (Llamar, WhatsApp, Pago…): ícono arriba, etiqueta abajo. Lo usan la ficha del deudor y la de mora. */
export function ActionBtn({ label, icon, onPress }: { label: string; icon: string; onPress: () => void }) {
  return (
    <Pressable style={fichaStyles.action} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Text style={fichaStyles.actionIcon}>{icon}</Text>
      <Text style={fichaStyles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

/** Una línea «etiqueta · valor» de una ficha. */
export function DataRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={fichaStyles.dataRow}>
      <Text style={fichaStyles.dataLabel}>{label}</Text>
      <Text style={fichaStyles.dataValue}>{value}</Text>
    </View>
  );
}

const fichaStyles = StyleSheet.create({
  action: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: SPACING.md, backgroundColor: COLORS.white, borderRadius: RADIUS.card, borderWidth: 1, borderColor: COLORS.border },
  actionIcon: { fontSize: 22 },
  actionLabel: { ...TYPE.caption, color: COLORS.navy, fontWeight: '600' },
  dataRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  dataLabel: { ...TYPE.secondary, color: COLORS.text2 },
  dataValue: { ...TYPE.secondary, color: COLORS.navy, fontWeight: '600', textTransform: 'capitalize' },
});
