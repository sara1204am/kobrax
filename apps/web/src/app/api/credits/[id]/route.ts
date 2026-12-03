import { NextResponse } from 'next/server';
import type { CreditDetail, UpdateCreditPatch } from '@kobrax/shared';
import { apiCall, sameOrigin } from '@/lib/bff';
import { apiError } from '@/lib/auth-flow';

interface Ctx {
  params: Promise<{ id: string }>;
}

/**
 * El crédito con su cronograma: de acá salen la cuota que toca pagar y el saldo para liquidar que
 * muestra el formulario de pago cuando el crédito se elige en el momento (no viene de una ficha).
 */
export async function GET(_req: Request, props: Ctx): Promise<NextResponse> {
  const params = await props.params;
  const { status, body } = await apiCall<CreditDetail>(`/credits/${params.id}`, { method: 'GET', auth: true });
  if (status !== 200 || !body.data) return apiError(status, body);

  return NextResponse.json({ data: body.data });
}

/**
 * Editar un crédito: redefinir sus condiciones y el estado al registrar (F4/06 · Fase 3), el
 * próximo cobro, estado, código, tipo, responsable y notas — todo lo que acepta `UpdateCreditDto`.
 *
 * Las reglas son de la API: con pagos registrados no se redefine (`CREDIT_HAS_PAYMENTS`), y si el
 * crédito vino de un archivo o de otro core, lo financiero se rechaza con `CREDIT_LOCKED`. La
 * pantalla lo anticipa sin ofrecer esos campos, pero el freno de verdad es el del servidor.
 */
export async function PATCH(req: Request, props: Ctx): Promise<NextResponse> {
  const params = await props.params;
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: { code: 'CSRF', message: 'Origen no permitido' } }, { status: 403 });
  }

  const patch = (await req.json().catch(() => ({}))) as UpdateCreditPatch;
  const { status, body } = await apiCall<CreditDetail>(`/credits/${params.id}`, {
    method: 'PATCH',
    auth: true,
    body: JSON.stringify(patch),
  });
  if (status !== 200 || !body.data) return apiError(status, body);

  return NextResponse.json(body.data);
}
