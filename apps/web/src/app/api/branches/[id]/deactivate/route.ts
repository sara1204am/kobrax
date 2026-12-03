import { proxyMutation } from '@/lib/proxy';

/** Baja lógica (papelera). La API la rechaza (409) si tiene hijas activas, créditos o personas vigentes. */
export const POST = async (req: Request, props: { params: Promise<{ id: string }> }) => {
  const params = await props.params;
  return proxyMutation(req, `/branches/${encodeURIComponent(params.id)}/deactivate`);
};
