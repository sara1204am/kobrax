import { proxyMutation } from '@/lib/proxy';

/** Saca una oficina de la papelera. */
export const POST = async (req: Request, props: { params: Promise<{ id: string }> }) => {
  const params = await props.params;
  return proxyMutation(req, `/branches/${encodeURIComponent(params.id)}/restore`);
};
