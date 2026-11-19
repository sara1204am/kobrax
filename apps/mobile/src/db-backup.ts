/**
 * Entorno real de las migraciones (F16 · P0-A): respaldo previo, validación y espacio libre.
 *
 * El respaldo se escribe con `VACUUM INTO` (SQLite 3.45 en `expo-sqlite` 14: exige ≥ 3.27) tras un `wal_checkpoint(TRUNCATE)`,
 * dentro de la carpeta de bases (`documentDirectory/SQLite/`): `expo-sqlite` 14 solo abre bases de esa carpeta, y así se puede
 * **validar** abriéndolo y contando filas. Esa carpeta queda **excluida** de los respaldos del sistema (plugin `with-backup-rules`).
 * Sin llave el payload de la cola viaja como esté en la base (sellado o no): el respaldo no añade ni quita protección.
 *
 * Nunca se escribe sobre la base viva y nunca se borra nada de ella. Se conserva **un** respaldo (el último bueno).
 */
import * as FileSystem from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import Constants from 'expo-constants';
import { nuevoId } from './ids';
import type { BackupHandle, MigrationEnv, SqlRunner } from './db-migrations';

export const DB_NAME = 'kobrax.db';
export const BACKUP_DB_NAME = 'kobrax-premigration.db';

function sqliteDir(): string | null {
  const base = FileSystem.documentDirectory;
  return base ? `${base}SQLite/` : null;
}

const toPath = (uri: string) => uri.replace(/^file:\/\//, '');
const sqlString = (s: string) => `'${s.replace(/'/g, "''")}'`;

async function removeIfExists(uri: string): Promise<void> {
  await FileSystem.deleteAsync(uri, { idempotent: true });
}

async function count(db: SqlRunner, table: 'queue' | 'meta'): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return row?.n ?? 0;
}

export async function createBackup(db: SqlRunner): Promise<BackupHandle> {
  const dir = sqliteDir();
  if (!dir) throw new Error('no-directory');
  const target = `${dir}${BACKUP_DB_NAME}`;
  // `VACUUM INTO` falla si el destino existe: el respaldo anterior (y sus archivos de journal) se reemplazan.
  for (const suffix of ['', '-wal', '-shm', '-journal']) await removeIfExists(`${target}${suffix}`);
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE)');
  await db.execAsync(`VACUUM INTO ${sqlString(toPath(target))}`);

  // Validación: se abre el respaldo y se cuentan filas. Un respaldo que no abre no vale.
  const bk = await SQLite.openDatabaseAsync(BACKUP_DB_NAME);
  try {
    const queueRows = await count(bk as unknown as SqlRunner, 'queue');
    const metaRows = await count(bk as unknown as SqlRunner, 'meta');
    return { path: target, queueRows, metaRows };
  } finally {
    await bk.closeAsync();
  }
}

/** Hace falta lugar para una copia de la base más el trabajo de la migración: se exige el doble de lo que pesa. */
export async function hasFreeSpace(): Promise<boolean> {
  const dir = sqliteDir();
  if (!dir) return false;
  try {
    const info = await FileSystem.getInfoAsync(`${dir}${DB_NAME}`, { size: true });
    const size = info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;
    const free = await FileSystem.getFreeDiskStorageAsync();
    return free > size * 2 + 5 * 1024 * 1024;
  } catch {
    return false;
  }
}

export function realEnv(): MigrationEnv {
  return {
    createBackup,
    hasFreeSpace,
    uuid: nuevoId,
    appVersion: () => Constants.expoConfig?.version ?? 'unknown',
    now: () => Date.now(),
  };
}
