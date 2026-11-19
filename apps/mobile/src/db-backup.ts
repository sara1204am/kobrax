/**
 * Entorno real de las migraciones (F16 · P0-A): respaldo previo, validación y espacio libre.
 *
 * El respaldo se escribe con `VACUUM INTO` (SQLite 3.45 en `expo-sqlite` 14: exige ≥ 3.27) tras un `wal_checkpoint(TRUNCATE)`,
 * dentro de la carpeta de bases (`documentDirectory/SQLite/`): `expo-sqlite` 14 solo abre bases de esa carpeta, y así se puede
 * **validar** abriéndolo y contando filas. Esa carpeta queda **excluida** de los respaldos del sistema (plugin `with-backup-rules`).
 * El respaldo contiene una copia de la cola (sellada, salvo filas escritas sin llave): por eso **no se conserva de por vida**; el
 * migrador lo borra en el primer arranque sano posterior a la migración (`deleteBackup`).
 *
 * Nunca se escribe sobre la base viva y nunca se borra nada de ella. El respaldo anterior **solo se reemplaza cuando el nuevo ya
 * está escrito y validado** (se crea con nombre temporal): un fallo a medias no deja al teléfono sin respaldo bueno.
 */
import * as FileSystem from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import Constants from 'expo-constants';
import { nuevoId } from './ids';
import type { BackupHandle, MigrationEnv, SqlRunner } from './db-migrations';

export const DB_NAME = 'kobrax.db';
export const BACKUP_DB_NAME = 'kobrax-premigration.db';
const TMP_BACKUP_DB_NAME = 'kobrax-premigration-new.db';
const SIDE_FILES = ['', '-wal', '-shm', '-journal'] as const;

function sqliteDir(): string | null {
  const base = FileSystem.documentDirectory;
  return base ? `${base}SQLite/` : null;
}

const toPath = (uri: string) => uri.replace(/^file:\/\//, '');
const sqlString = (s: string) => `'${s.replace(/'/g, "''")}'`;

async function removeAll(dir: string, name: string): Promise<void> {
  for (const suffix of SIDE_FILES) await FileSystem.deleteAsync(`${dir}${name}${suffix}`, { idempotent: true });
}

async function count(db: SqlRunner, table: 'queue' | 'meta'): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return row?.n ?? 0;
}

export async function createBackup(db: SqlRunner): Promise<BackupHandle> {
  const dir = sqliteDir();
  if (!dir) throw new Error('no-directory');
  // 1) Se escribe y valida con nombre temporal: el respaldo anterior sigue intacto hasta que este sea bueno.
  await removeAll(dir, TMP_BACKUP_DB_NAME);
  await db.execAsync('PRAGMA wal_checkpoint(TRUNCATE)');
  await db.execAsync(`VACUUM INTO ${sqlString(toPath(`${dir}${TMP_BACKUP_DB_NAME}`))}`);
  const bk = await SQLite.openDatabaseAsync(TMP_BACKUP_DB_NAME);
  let queueRows: number;
  let metaRows: number;
  try {
    queueRows = await count(bk as unknown as SqlRunner, 'queue');
    metaRows = await count(bk as unknown as SqlRunner, 'meta');
  } finally {
    await bk.closeAsync();
  }
  // 2) Recién validado: reemplaza al anterior.
  await removeAll(dir, BACKUP_DB_NAME);
  await FileSystem.moveAsync({ from: `${dir}${TMP_BACKUP_DB_NAME}`, to: `${dir}${BACKUP_DB_NAME}` });
  await removeAll(dir, TMP_BACKUP_DB_NAME);
  return { path: `${dir}${BACKUP_DB_NAME}`, queueRows, metaRows };
}

export async function deleteBackup(): Promise<void> {
  const dir = sqliteDir();
  if (!dir) return;
  await removeAll(dir, BACKUP_DB_NAME);
  await removeAll(dir, TMP_BACKUP_DB_NAME);
}

async function sizeOf(uri: string): Promise<number> {
  const info = await FileSystem.getInfoAsync(uri, { size: true });
  return info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;
}

/** Hace falta lugar para una copia de la base (con su `-wal`, que `VACUUM INTO` también absorbe) y el trabajo de la migración: el doble. */
export async function hasFreeSpace(): Promise<boolean> {
  const dir = sqliteDir();
  if (!dir) return false;
  try {
    const size = (await sizeOf(`${dir}${DB_NAME}`)) + (await sizeOf(`${dir}${DB_NAME}-wal`));
    const free = await FileSystem.getFreeDiskStorageAsync();
    return free > size * 2 + 5 * 1024 * 1024;
  } catch {
    return false;
  }
}

export function realEnv(): MigrationEnv {
  return {
    createBackup,
    deleteBackup,
    hasFreeSpace,
    uuid: nuevoId,
    appVersion: () => Constants.expoConfig?.version ?? 'unknown',
    now: () => Date.now(),
  };
}
