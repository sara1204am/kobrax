/**
 * Tamaño de un archivo según `FileSystem.getInfoAsync` (`expo-file-system/legacy`). Si el archivo existe pero la API no
 * devuelve un `size` numérico, se avisa en consola (sin datos personales) en vez de contarlo en silencio como vacío: un
 * tamaño 0 falsea la validación del respaldo y las cuotas de fotos. `null` = no existe o no hay tamaño.
 */
export function fileSizeOf(info: { exists: boolean } & { size?: unknown }, label: string): number | null {
  if (!info.exists) return null;
  if (typeof info.size === 'number') return info.size;
  // eslint-disable-next-line no-console
  console.warn(`[file-size] ${label}: el archivo existe pero la API no devolvió su tamaño`);
  return null;
}
