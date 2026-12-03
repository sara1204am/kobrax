import { NextResponse } from 'next/server';
import { apiCall, sameOrigin } from '@/lib/bff';

export async function POST(req: Request, props: { params: Promise<{ id: string }> }): Promise<NextResponse> {
  const params = await props.params;
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: { code: 'CSRF', message: 'Origen no permitido' } }, { status: 403 });
  }

  const { status } = await apiCall(`/notifications/${params.id}/read`, { method: 'POST', auth: true });
  if (status !== 204 && status !== 200) {
    return NextResponse.json({ error: { code: 'MARK_READ_FAILED' } }, { status });
  }
  return NextResponse.json({ data: true });
}
