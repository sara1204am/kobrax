import { proxyMutation } from '@/lib/proxy';

/** Editar una oficina (nombre, código, tipo, responsable…). El cuerpo es un parche. Mover, desactivar y restaurar tienen su ruta. */
export const PATCH = async (req: Request, props: { params: Promise<{ id: string }> }) => {
  const params = await props.params;
  return proxyMutation(req, `/branches/${encodeURIComponent(params.id)}`, 'PATCH');
};
