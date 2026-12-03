import { proxyMutation } from '@/lib/proxy';

/** Edita un tipo (nombre, orden, activo). */
export const PATCH = async (req: Request, props: { params: Promise<{ id: string }> }) => {
  const params = await props.params;
  return proxyMutation(req, `/branch-types/${encodeURIComponent(params.id)}`, 'PATCH');
};
