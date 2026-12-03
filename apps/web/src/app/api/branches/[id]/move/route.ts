import { proxyMutation } from '@/lib/proxy';

/** Mueve una oficina (y su subárbol) bajo otra: `{ parentId }`. La API rechaza ciclos, mover la raíz y pasarse de profundidad. */
export const POST = async (req: Request, props: { params: Promise<{ id: string }> }) => {
  const params = await props.params;
  return proxyMutation(req, `/branches/${encodeURIComponent(params.id)}/move`);
};
