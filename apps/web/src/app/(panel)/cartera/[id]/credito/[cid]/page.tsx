import { notFound, redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { CatalogType, type Assignee, type CreditDetail, type Member } from '@kobrax/shared';
import { apiCall } from '@/lib/bff';
import { EmptyState } from '@/components/panel-ui';
import { isUuid } from '@/lib/uuid';
import { CreditSync } from '@/components/credit-sync';
import { CreditCard } from './credit-card';

/**
 * La ficha del crédito.
 *
 * `GET /credits/:id` **ya trae el cronograma** (`installments`), así que pedirle además `/schedule`
 * sería preguntar dos veces lo mismo — ese endpoint devuelve un recorte de esta misma respuesta.
 *
 * 🔴 **Ni el equipo ni el catálogo pueden tumbar la pantalla.** Un rol sin `user:read` recibe 403 en
 * `/users`, y mirar un préstamo no puede depender de eso: se cae a lista vacía y el selector de
 * responsable directamente no se dibuja.
 *
 * El selector se arma con `/assignments/assignees` y no con el equipo: sólo quien tiene
 * `assignment:write` recibe la lista (403 = vacía = no se dibuja), y trae sólo a quien se le puede
 * asignar. El equipo sigue para mostrar el NOMBRE del responsable actual.
 */
export default async function CreditoPage(props: { params: Promise<{ id: string; cid: string }> }) {
  const params = await props.params;
  const t = await getTranslations('portfolio');
  if (!isUuid(params.cid)) notFound();

  const [credit, team, types, assignees] = await Promise.all([
    apiCall<CreditDetail>(`/credits/${params.cid}`, { method: 'GET', auth: true }),
    apiCall<Member[]>('/users', { method: 'GET', auth: true }),
    apiCall<{ code: string; label: string }[]>(`/catalogs/${CatalogType.CREDIT_TYPE}`, { method: 'GET', auth: true }),
    apiCall<Assignee[]>('/assignments/assignees', { method: 'GET', auth: true }),
  ]);

  if (credit.status === 404) notFound();
  if (credit.status !== 200 || !credit.body.data) {
    return <EmptyState title={t('noAccess')} text={credit.body.error?.message} />;
  }

  // El cliente de la URL tiene que ser el DEL crédito: con otro, «Volver al cliente» y la miga llevarían a una persona ajena.
  const owner = credit.body.data.clientId;
  if (owner && owner !== params.id) redirect(`/cartera/${owner}/credito/${params.cid}`);

  return (
    <>
      <CreditSync creditId={params.cid} />
      <CreditCard
        credit={credit.body.data}
        clientId={params.id}
        team={team.body.data ?? []}
        assignees={assignees.body.data ?? []}
        types={types.body.data ?? []}
      />
    </>
  );
}
