import { proxyMutation } from '@/lib/proxy';

/** Saca a una persona de la oficina. */
export const DELETE = async (req: Request, props: { params: Promise<{ id: string; userId: string }> }) => {
  const params = await props.params;
  return proxyMutation(req, `/branches/${encodeURIComponent(params.id)}/members/${encodeURIComponent(params.userId)}`, 'DELETE');
};
