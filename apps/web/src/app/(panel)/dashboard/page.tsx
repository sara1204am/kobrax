import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import {
  HIDEABLE_MODULES,
  Permission,
  type AgendaSummary,
  type AgingBucketRow,
  type AnalyticsSummary,
  type CollectorPerformanceRow,
  type DashboardDefinition,
  type MeInfo,
  type Member,
  type TrendPoint,
  type VisitMapPoint,
} from '@kobrax/shared';
import { apiCall } from '@/lib/bff';
import { getAgendaSummary } from '@/lib/agenda-summary';
import { analyticsQuery, DASHBOARD_VIEW_COOKIE, dashboardFilters } from '@/lib/dashboard';
import { DEFAULT_WIDGETS } from '@/lib/widget-registry';
import { EmptyState, PageHeader } from '@/components/panel-ui';
import { MfaReminder } from '@/components/mfa-reminder';
import { DashboardFilters } from '@/components/dashboard/dashboard-filters';
import { getOffices } from '@/lib/offices-server';
import { DashboardGrid } from '@/components/dashboard/dashboard-grid';
import { DashboardTabs } from '@/components/dashboard/dashboard-tabs';
import { DashboardToolbar } from '@/components/dashboard/dashboard-toolbar';
import { WidgetActions } from '@/components/dashboard/widget-actions';
import { WidgetRenderer, type DashboardData } from '@/components/dashboard/widget-renderer';

/**
 * El tablero de la gerencia.
 *
 * 🔴 **Es el aterrizaje de todo el mundo**: acá caen `app/page.tsx`, el login y el selector de
 * empresa. Si esta pantalla revienta, el panel entero parece roto — por eso ningún fallo de un
 * widget tumba la página: cada uno muestra su propio error y los demás siguen mostrando su dato.
 *
 * **Un tablero es una fila de la base, no este archivo.** Lo que hay acá es el reparto: pedir los
 * datos una vez, y dejar que el renderer decida qué componente le toca a cada widget guardado. Por
 * eso «Vista general», «Cobranza» y «Campo» son el mismo código.
 */
/** `YYYY-MM-DD` → `dd/mm`, sin pasar por la zona horaria del servidor. */
const day = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export default async function DashboardPage(
  props: {
    searchParams: Promise<Record<string, string | undefined>>;
  }
) {
  const searchParams = await props.searchParams;
  const t = await getTranslations('panel.dashboard');
  /*
   * 🔴 «Hoy» es el de la EMPRESA, no el del servidor: en Bolivia, desde las 20:00 el servidor (UTC) ya está en mañana, y el
   * período por defecto terminaba en un día sin rutas. Es el mismo día que usa la agenda y «Rutas».
   */
  const companyDay = (await getAgendaSummary())?.date;
  const filters = dashboardFilters(searchParams, companyDay ? new Date(`${companyDay}T12:00:00Z`) : undefined);
  const query = analyticsQuery(filters);
  const editable = searchParams.edit === '1';

  /*
   * Todo en paralelo, no encadenado: la pantalla tarda lo que el más lento y no la suma de los ocho.
   */
  const [summary, aging, collectors, agenda, visits, trend, boards, me, team, today, offices] = await Promise.all([
    apiCall<AnalyticsSummary>(`/analytics/summary?${query}`, { method: 'GET', auth: true }),
    apiCall<AgingBucketRow[]>(`/analytics/portfolio-aging?${query}`, { method: 'GET', auth: true }),
    apiCall<CollectorPerformanceRow[]>(`/analytics/collector-performance?${query}`, { method: 'GET', auth: true }),
    apiCall<AgendaSummary>(`/analytics/agenda-summary?${query}`, { method: 'GET', auth: true }),
    apiCall<VisitMapPoint[]>(`/analytics/visit-map?${query}`, { method: 'GET', auth: true }),
    apiCall<TrendPoint[]>(`/analytics/collection-trend?${query}`, { method: 'GET', auth: true }),
    apiCall<DashboardDefinition[]>('/dashboards', { method: 'GET', auth: true }),
    apiCall<MeInfo>('/auth/me', { method: 'GET', auth: true }),
    apiCall<Member[]>('/users', { method: 'GET', auth: true }),
    // «Agenda de hoy» (widget `calendar`): sin `agenda:read` vuelve null y el widget lo dice.
    getAgendaSummary(),
    // F13: las oficinas de su alcance para el selector; con una sola no hay selector.
    getOffices(),
  ]);

  // Sin `report:read` no hay tablero, y decirlo es mejor que dibujar doce cajas vacías.
  const permissions = me.body.data?.permissions ?? [];
  if (!permissions.includes(Permission.REPORT_READ)) {
    // El cobrador no tiene tablero de gestión: su Inicio ES su agenda. Antes caía acá en una pantalla sin salida.
    // F15: el aviso `?oculto=` viaja con la redirección: si no, quien llegó a un módulo oculto no vería por qué volvió.
    if (permissions.includes(Permission.AGENDA_READ)) redirect(searchParams.oculto && (HIDEABLE_MODULES as readonly string[]).includes(searchParams.oculto) ? `/agenda?oculto=${searchParams.oculto}` : '/agenda');
    return <EmptyState title={t('title')} text={t('noAccess')} />;
  }

  /*
   * Qué tablero se mira: el pedido por la URL, el predeterminado, o el primero. Y si la cuenta
   * **todavía no guardó ninguno**, el del código — que se vuelve fila recién cuando alguien toca
   * algo. Sembrarlo en la base haría que una cuenta nueva arranque con filas que nadie pidió, y que
   * borrarlo deje la pantalla vacía para siempre.
   */
  const dashboards = boards.body.data ?? [];
  // La pestaña: la de la URL, la última que miró (cookie), la predeterminada o la primera.
  const remembered = (await cookies()).get(DASHBOARD_VIEW_COOKIE)?.value;
  const current =
    dashboards.find((d) => d.id === searchParams.view) ??
    dashboards.find((d) => d.id === remembered) ??
    dashboards.find((d) => d.isDefault) ??
    dashboards[0];
  /*
   * 🔴 La condición es «¿hay tablero?», **no «¿tiene widgets?»**. Mirando el largo, quitar el último
   * widget hacía **resucitar los doce del código**: la persona borraba uno por uno, el guardado
   * salía bien, y la pantalla volvía llena — igual que si el guardado hubiera fallado.
   */
  const widgets = current ? current.widgets : DEFAULT_WIDGETS;

  /*
   * El filtro de cobrador sólo ofrece a quien corresponde al alcance de esta persona: con alcance total, todos; con alcance de
   * oficina (supervisor, gerente regional), los de SUS oficinas y lo que cuelga de ellas —`offices.rows` ya viene acotado por la
   * API—; sin ninguno (cobrador), nadie más que ella. Antes un supervisor de Padilla veía a los cobradores de toda la cuenta.
   */
  const seesAll = permissions.includes(Permission.DATA_SCOPE_ALL);
  const inScope = new Set(offices.rows.map((r) => r.id));
  const myId = me.body.data?.userId;
  const scopedTeam = (team.body.data ?? []).filter((m) =>
    seesAll ? true : m.userId === myId || (!!m.branchId && inScope.has(m.branchId)),
  );

  const bySource = summary.body.data?.bySource ?? [];
  const sources = bySource.map((s) => s.source);
  const external = bySource.filter((s) => s.source !== 'KOBRAX' && s.credits > 0);

  const data: DashboardData = {
    summary: summary.body.data ?? undefined,
    aging: aging.body.data ?? undefined,
    collectors: collectors.body.data ?? undefined,
    agenda: agenda.body.data ?? undefined,
    today: today ?? undefined,
    visits: visits.body.data ?? undefined,
    trend: trend.body.data ?? undefined,
    members: scopedTeam,
    currency: summary.body.data?.currency ?? 'BOB',
    // El mapa mira UN día —el último del período con paradas—, no el período: hay que decir cuál.
    day: visits.body.data?.[0]?.plannedDate ?? filters.dateTo ?? '',
    errors: {
      summary: summary.body.error?.message,
      aging: aging.body.error?.message,
      collectors: collectors.body.error?.message,
      agenda: agenda.body.error?.message,
      visits: visits.body.error?.message,
      trend: trend.body.error?.message,
    },
  };

  return (
    <>
      {/* Entró con «Lo hago después»: se recuerda hasta que active la verificación en dos pasos. */}
      {me.body.data?.mfaEnabled === false && <MfaReminder />}

      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      {/* Cada tablero es una pestaña: indicadores, gráficos, agenda… en vez de todo en una sola pantalla. */}
      <DashboardTabs dashboards={dashboards} currentId={current?.id} />

      {/* Los filtros van ANTES de los números: primero se elige qué se mira. «Editar» y las acciones del tablero van adentro
          de la misma tarjeta, a la derecha: una fila aparte dejaba un hueco con un solo botón. */}
      <DashboardFilters
        collectors={scopedTeam}
        sources={sources}
        offices={offices.options}
        today={companyDay}
        actions={<DashboardToolbar dashboards={dashboards} current={current} widgets={widgets} editable={editable} />}
      />

      {/*
       * 🔴 D7: nunca mezclados en silencio. Sin fuente elegida, el saldo y la mora suman lo que
       * calcula Kobrax con lo que reporta el banco a su fecha de corte: se dice, con el corte, y cada
       * KPI trae su desglose.
       */}
      {!filters.source && external.length > 0 && (
        <p role="note" className="mb-5 rounded-xl bg-k-warning-bg px-4 py-3 text-k-sm text-k-warning-text">
          {external
            .map((s) =>
              t(s.reportedAsOf && s.reportedAsOf.from !== s.reportedAsOf.to ? 'mixedSourcesRange' : 'mixedSources', {
                source: t(`sources.${s.source}`),
                count: s.credits,
                from: s.reportedAsOf ? day(s.reportedAsOf.from) : '—',
                to: s.reportedAsOf ? day(s.reportedAsOf.to) : '—',
              }),
            )
            .join(' ')}{' '}
          {t('mixedSourcesHint')}
        </p>
      )}

      <DashboardGrid dashboardId={current?.id} widgets={widgets} editable={editable}>
        {widgets.map((widget) => (
          // El `div` es de la grilla, que le pone posición y medida; el marco vive adentro.
          <div key={widget.id}>
            {/* @ts-expect-error — server component asíncrono dentro de un client component: Next lo
                soporta (los children se renderizan en el servidor), pero los tipos de React 18 no
                lo expresan todavía. */}
            <WidgetRenderer
              widget={widget}
              data={data}
              editable={editable}
              actions={
                editable ? <WidgetActions widget={widget} widgets={widgets} dashboardId={current?.id} /> : undefined
              }
            />
          </div>
        ))}
      </DashboardGrid>
    </>
  );
}
