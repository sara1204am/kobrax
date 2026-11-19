/**
 * Base **sintética** con el esquema v3 (el de `db.ts` antes de P0-A): una fila de **cada** `QueueKind`, una fila sellada
 * (`enc1:`), una de un tipo desconocido, mapas de ids y un poco de caché. **Sin datos reales.**
 */
import type { TestDb } from './node-sqlite-db';

export const V3_DDL = `
CREATE TABLE IF NOT EXISTS cache (kind TEXT NOT NULL, scope TEXT NOT NULL DEFAULT '', id TEXT NOT NULL, json TEXT NOT NULL, fetched_at INTEGER NOT NULL, PRIMARY KEY (kind, scope, id));
CREATE INDEX IF NOT EXISTS idx_cache_scope ON cache (kind, scope);
CREATE INDEX IF NOT EXISTS idx_cache_id ON cache (kind, id);
CREATE TABLE IF NOT EXISTS queue (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, idempotency_key TEXT, attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`;

/** Los 25 tipos de acción (`QueueKind` de `db.ts`). `db-migrations.test.ts` comprueba que esta lista coincide con el código. */
export const ALL_QUEUE_KINDS = [
  'visit', 'payment', 'agenda.create', 'route.stop.location', 'route.change.create', 'route.change.decide',
  'client.attachment', 'notification.read', 'route.status', 'client.create', 'credit.create', 'arrears.mark',
  'arrears.clear', 'agenda.complete', 'agenda.postpone', 'agenda.cancel', 'agenda.update', 'agenda.delete',
  'agenda.reschedule', 'mora.activity', 'credit.note', 'mora.priority', 'visit.evidence', 'photo.lost',
  'client.update', 'client.income', 'client.contact', 'client.location',
] as const;

export interface FixtureRow {
  user_id: string;
  kind: string;
  payload: string;
  idempotency_key: string | null;
  attempts: number;
  last_error: string | null;
  created_at: number;
}

export function buildV3Rows(): FixtureRow[] {
  const rows: FixtureRow[] = ALL_QUEUE_KINDS.map((kind, i) => ({
    user_id: i % 7 === 0 ? 'user-b' : 'user-a',
    kind,
    payload: JSON.stringify({ kind, v: 1, creditId: `cr-${i}`, note: `sintético ${i}`, photo: kind === 'payment' ? { uri: 'file:///x/queue-photos/p.jpg' } : undefined }),
    idempotency_key: kind === 'payment' ? 'idem-payment-1' : null,
    attempts: kind === 'photo.lost' ? 99 : i % 3,
    last_error: kind === 'photo.lost' ? 'rechazado' : null,
    created_at: 1_700_000_000_000 + i,
  }));
  rows.push({ user_id: 'user-a', kind: 'payment', payload: 'enc1:' + 'QUJD'.repeat(30), idempotency_key: 'idem-sealed', attempts: 0, last_error: null, created_at: 1_700_000_001_000 });
  rows.push({ user_id: 'user-a', kind: 'future.kind', payload: JSON.stringify({ kind: 'future.kind' }), idempotency_key: null, attempts: 0, last_error: null, created_at: 1_700_000_002_000 });
  return rows;
}

/** Crea una base v3 como la dejaba la app antes de P0-A: `user_version = 0`, `meta.schema_version = '3'`. */
export async function seedV3(db: TestDb, opts: { schemaMarker?: string | null } = {}): Promise<FixtureRow[]> {
  await db.execAsync(V3_DDL);
  const rows = buildV3Rows();
  for (const r of rows) {
    await db.runAsync(
      'INSERT INTO queue (user_id, kind, payload, idempotency_key, attempts, last_error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [r.user_id, r.kind, r.payload, r.idempotency_key, r.attempts, r.last_error, r.created_at],
    );
  }
  const marker = opts.schemaMarker === undefined ? '3' : opts.schemaMarker;
  if (marker !== null) await db.runAsync('INSERT INTO meta (key, value) VALUES (?, ?)', ['schema_version', marker]);
  await db.runAsync('INSERT INTO meta (key, value) VALUES (?, ?)', ['idmap:local:c1', 'srv-c1']);
  await db.runAsync('INSERT INTO meta (key, value) VALUES (?, ?)', ['idmap:local:l1', 'srv-l1']);
  await db.runAsync('INSERT INTO meta (key, value) VALUES (?, ?)', ['image-cache-index', '{}']);
  await db.runAsync('INSERT INTO cache (kind, scope, id, json, fetched_at) VALUES (?, ?, ?, ?, ?)', ['client', 'portfolio', 'c1', '{"id":"c1"}', 1]);
  return rows;
}
