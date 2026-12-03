import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import type { AccountInfo, Assignee, ClientDetail, ClientPreview, MeInfo, Member } from '@kobrax/shared';
import { apiCall } from '@/lib/bff';
import { EmptyState } from '@/components/panel-ui';
import { fullName } from '@/lib/format';
import { getOffices } from '@/lib/offices-server';
import { defaultCreditOffice } from '@/lib/offices';
import { LoanForm } from './loan-form';

/**
 * Alta de préstamo sobre un cliente.
 *
 * Trae el equipo para elegir a quién se le asigna: en la oficina, quien carga el préstamo y quien
 * lo cobra no son la misma persona (F9 · W3 §5.3). Si el rol no puede ver `/users`, la lista viene
 * vacía y el préstamo queda sin asignar — el server lo acepta.
 */
export default async function PrestamoPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const t = await getTranslations('portfolio');

  const [client, assignees, account, offices, me, team] = await Promise.all([
    apiCall<ClientDetail>(`/clients/${params.id}`, { method: 'GET', auth: true }),
    // Sólo con `assignment:write`: sin él, el préstamo queda a cargo de quien lo da de alta (P4).
    apiCall<Assignee[]>('/assignments/assignees', { method: 'GET', auth: true }),
    apiCall<AccountInfo>('/accounts/me', { method: 'GET', auth: true }),
    // F13: con más de una oficina el crédito lleva la suya. Con una sola no hay selector.
    getOffices(),
    apiCall<MeInfo>('/auth/me', { method: 'GET', auth: true }),
    apiCall<Member[]>('/users', { method: 'GET', auth: true }),
  ]);

  // F14 · F2b: un cliente que lleva otra persona no se ve (404) pero se le puede crear MI crédito: se usa su vista mínima.
  let preview: ClientPreview | null = null;
  if (client.status === 404) {
    const pv = await apiCall<ClientPreview>(`/clients/${params.id}/preview`, { method: 'GET', auth: true });
    if (pv.status !== 200 || !pv.body.data) notFound();
    preview = pv.body.data;
  } else if (client.status !== 200 || !client.body.data) {
    return <EmptyState title={t('noAccess')} text={client.body.error?.message} />;
  }
  const clientName = preview ? preview.displayName : fullName(client.body.data!);

  return (
    <>
      {preview && (
        <p role="note" className="mb-4 rounded-lg bg-k-highlight px-4 py-3 text-k-sm text-k-periwinkle">
          {t('previewNotice', { count: preview.otherCredits?.count ?? 0, names: preview.otherCredits?.responsibles.map((p) => p.name).join(', ') || '—' })}
        </p>
      )}
    <LoanForm
      clientId={params.id}
      clientName={clientName}
      assignees={assignees.body.data ?? []}
      currency={account.body.data?.currencyCode ?? 'BOB'}
      defaultArrearsMethod={account.body.data?.arrearsMethod}
      offices={offices.options}
      defaultOfficeId={defaultCreditOffice(
        offices.options,
        (team.body.data ?? []).find((m) => m.userId === me.body.data?.userId)?.branchId,
      )}
    />
    </>
  );
}
