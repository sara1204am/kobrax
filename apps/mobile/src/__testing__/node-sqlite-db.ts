/**
 * Adaptador de pruebas: una base **SQLite real** (`node:sqlite`, Node ≥ 22.13) con la misma forma mínima que usa el migrador.
 * Solo para jest: **no entra en la app** (nadie de `src/` lo importa; lo comprueba `db-rules.test.ts`).
 *
 * Valida la **lógica** (transacciones, atomicidad, conteos). No es el SQLite 3.45 de Android: lo que depende del binario o del
 * sistema de archivos del teléfono (`VACUUM INTO` sobre `file://`, espacio, tiempos) se prueba en el teléfono (V-A7/V-A8).
 */
import type { MigratorDb, SqlRunner } from '../db-migrations';

interface NodeStatement {
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}
interface NodeDb {
  exec(sql: string): void;
  prepare(sql: string): NodeStatement;
  close(): void;
}
// `node:sqlite` no está en los tipos de `@types/node` 20 del repo: se carga sin tipos y se describe lo mínimo.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => NodeDb };

export interface TestDbOptions {
  /** Lanza un error cuando la sentencia número `n` (1-based, contando solo lo que pasa por este adaptador) cumple el predicado. */
  failOn?: (sql: string, count: number) => boolean;
}

export interface TestDb extends MigratorDb {
  raw: NodeDb;
  /** Cuántas sentencias de escritura pasaron (INSERT/UPDATE/DELETE/ALTER/CREATE/PRAGMA …=). */
  writes: string[];
  close(): void;
}

const isWrite = (sql: string) => /^\s*(INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|VACUUM|REPLACE)\b|^\s*PRAGMA\s+\w+\s*=/i.test(sql);

export function openTestDb(path: string, opts: TestDbOptions = {}): TestDb {
  const raw = new DatabaseSync(path);
  const writes: string[] = [];
  let count = 0;
  const track = (sql: string) => {
    count += 1;
    if (isWrite(sql)) writes.push(sql.replace(/\s+/g, ' ').trim());
    if (opts.failOn?.(sql, count)) throw new Error(`fallo inyectado en la sentencia ${count}`);
  };
  const runner: SqlRunner = {
    async execAsync(sql) {
      track(sql);
      raw.exec(sql);
    },
    async runAsync(sql, params = []) {
      track(sql);
      const r = raw.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getFirstAsync<T>(sql: string, params: unknown[] = []) {
      track(sql);
      return (raw.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async getAllAsync<T>(sql: string, params: unknown[] = []) {
      track(sql);
      return raw.prepare(sql).all(...params) as T[];
    },
  };
  return {
    ...runner,
    raw,
    writes,
    close: () => raw.close(),
    async withExclusiveTransactionAsync(task) {
      raw.exec('BEGIN EXCLUSIVE');
      try {
        await task(runner);
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
}
