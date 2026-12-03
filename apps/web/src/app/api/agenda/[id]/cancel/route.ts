import type { NextResponse } from 'next/server';
import type { AgendaListItem } from '@kobrax/shared';
import { proxyMutation } from '@/lib/proxy';

/**
 * Cancelar la gestión con un motivo del catálogo (`agenda:write`).
 *
 * **Sigue visible en su día**, con el estado Cancelada: si desapareciera, cancelar sería
 * indistinguible de eliminar y el día dejaría de contar lo que pasó de verdad.
 */
export async function POST(req: Request, props: { params: Promise<{ id: string }> }): Promise<NextResponse> {
 const params = await props.params;
 return proxyMutation<AgendaListItem>(req, `/agenda/${params.id}/cancel`);
}
