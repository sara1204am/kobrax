/**
 * Verificador de los datos operativos que viven **fuera** de SQLite (F16 · P0-A, V-A5).
 *
 * Tras abrir/migrar la base comprueba que las fotos que la cola referencia siguen en el teléfono, cuántas fotos de
 * `queue-photos/` ya no tienen fila (huérfanas) y que la llave de cifrado existe. **Solo reporta**: no borra, no mueve ni
 * repara nada (la limpieza de huérfanas es una decisión aparte, P1). El reporte lleva **solo contadores**: sin rutas, sin
 * nombres, sin contenido (RULES F16-C).
 */
import * as FileSystem from 'expo-file-system/legacy';
import { getKey } from './at-rest';
import { queuePayloadsForVerification } from './db';

export interface VerifyDeps {
  payloads(): Promise<(string | null)[]>;
  fileExists(uri: string): Promise<boolean>;
  /** Archivos de la carpeta durable de fotos de la cola, como URIs completas. `null` = no hay carpeta (no se puede verificar). */
  listPhotoFiles(): Promise<string[] | null>;
  /** Prefijo de la carpeta durable (para distinguir copias durables de rutas externas). */
  photoDir(): string | null;
  hasKey(): Promise<boolean>;
}

export interface VerifyReport {
  queueRows: number;
  /** Filas cuyo contenido no se pudo leer (sin llave o corrupto). Se conservan. */
  unreadable: number;
  /** Rutas de foto referenciadas por la cola. */
  referenced: number;
  /** Referenciadas que ya no existen en el teléfono. */
  missing: number;
  /**
   * Fotos de la carpeta durable que ninguna fila referencia. `null` = **no se puede saber**: hay filas ilegibles que podrían
   * referenciar fotos (si se perdió la llave, TODAS serían «huérfanas» y borrarlas destruiría evidencia pendiente).
   */
  orphans: number | null;
  keyPresent: boolean;
}

/** Todas las propiedades `uri` de texto dentro de un valor JSON (la forma de `PendingPhoto`). */
function collectUris(value: unknown, out: Set<string>): void {
  if (Array.isArray(value)) {
    for (const v of value) collectUris(v, out);
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === 'uri' && typeof v === 'string') out.add(v);
      else collectUris(v, out);
    }
  }
}

export async function verifyLocalData(deps: VerifyDeps): Promise<VerifyReport> {
  const payloads = await deps.payloads();
  const refs = new Set<string>();
  let unreadable = 0;
  for (const p of payloads) {
    if (p === null) {
      unreadable += 1;
      continue;
    }
    try {
      collectUris(JSON.parse(p), refs);
    } catch {
      unreadable += 1;
    }
  }
  let missing = 0;
  for (const uri of refs) if (!(await deps.fileExists(uri))) missing += 1;
  const files = await deps.listPhotoFiles();
  const orphans = !files ? 0 : unreadable > 0 ? null : files.filter((f) => !refs.has(f)).length;
  return { queueRows: payloads.length, unreadable, referenced: refs.size, missing, orphans, keyPresent: await deps.hasKey() };
}

const photoDir = () => (FileSystem.documentDirectory ? `${FileSystem.documentDirectory}queue-photos/` : null);

/** Cableado real. Nunca lanza: un diagnóstico que falla no debe afectar a la app. */
export async function verifyLocalDataNow(): Promise<VerifyReport | null> {
  try {
    const report = await verifyLocalData({
      payloads: queuePayloadsForVerification,
      fileExists: async (uri) => {
        try {
          return (await FileSystem.getInfoAsync(uri)).exists;
        } catch {
          return false;
        }
      },
      listPhotoFiles: async () => {
        const dir = photoDir();
        if (!dir) return null;
        try {
          return (await FileSystem.readDirectoryAsync(dir)).map((n) => `${dir}${n}`);
        } catch {
          return []; // carpeta inexistente = sin fotos
        }
      },
      photoDir,
      hasKey: async () => (await getKey()) !== null,
    });
    if (report.missing > 0 || (report.orphans ?? 0) > 0 || report.unreadable > 0 || !report.keyPresent) {
      // Solo contadores: nada de rutas ni contenido.
      console.warn('[kobrax] datos locales: revisar', report);
    }
    return report;
  } catch {
    return null;
  }
}
