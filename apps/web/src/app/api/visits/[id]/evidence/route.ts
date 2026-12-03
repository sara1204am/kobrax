import type { NextResponse } from 'next/server';
import { proxyMutation } from '@/lib/proxy';

/** Adjuntar la evidencia (foto) a una visita ya registrada. El hash lo calculó `/api/uploads` sobre el archivo original. */
export async function POST(req: Request, props: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const params = await props.params;
  return proxyMutation(req, `/visits/${params.id}/evidence`);
}
