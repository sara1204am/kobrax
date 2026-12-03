import type { NextResponse } from 'next/server';
import type { DashboardDefinition } from '@kobrax/shared';
import { proxyMutation } from '@/lib/proxy';

/** Duplicar: partir de uno que ya sirve en vez de armar otro desde cero. */
export async function POST(req: Request, props: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const params = await props.params;
  return proxyMutation<DashboardDefinition>(req, `/dashboards/${params.id}/duplicate`);
}
