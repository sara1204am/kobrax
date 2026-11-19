/**
 * Migraciones de la base local (F16 · P0-A).
 *
 * Regla de oro: **la cola de acciones y los mapas de ids locales→servidor jamás se descartan por cambiar de versión**.
 * Antes, `ensureVersion` borraba `queue` y `meta` si `SCHEMA_VERSION` cambiaba. Ahora el esquema evoluciona con
 * migraciones numeradas, cada una en una transacción exclusiva (atómica: o queda entera o no queda), con respaldo
 * validado antes y un diario que permite reanudar si la app muere a mitad.
 *
 * Este módulo **no importa nada nativo**: recibe la base y el entorno (archivos, espacio, uuid) por parámetro, así se prueba
 * con SQLite real en jest (`node:sqlite`) y se inyectan fallos en cada paso.
 *
 * Versión del esquema = `PRAGMA user_version`. Las bases instaladas antes de P0-A tienen `user_version = 0` y
 * `meta.schema_version = '3'`: se tratan como **línea base v3**. `meta.schema_version` se conserva en `'3'` para siempre
 * (marca heredada): un APK anterior que abra una base nueva ve su versión y **no** borra la cola.
 */

/** Esquema que ya existía antes del framework (`SCHEMA_VERSION = 3`). */
export const BASELINE_VERSION = 3;
/** Versión del caché descartable. Cambiarla vacía **solo** `cache`; nunca toca `queue` ni `meta` operativo. */
export const CACHE_VERSION = 3;
/** Intentos de migración por versión de app antes de entrar en modo seguro. */
export const MAX_ATTEMPTS = 2;

const LEGACY_SCHEMA_KEY = 'schema_version';
const JOURNAL_KEY = 'migration_journal';
const CACHE_VERSION_KEY = 'cache_version';

export interface SqlRunner {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: unknown[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(sql: string, params?: unknown[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface MigratorDb extends SqlRunner {
  withExclusiveTransactionAsync(task: (txn: SqlRunner) => Promise<void>): Promise<void>;
}

export interface BackupHandle {
  path: string;
  queueRows: number;
  metaRows: number;
}

/** Lo que el migrador necesita del teléfono. En producción lo implementa `db-backup.ts`. */
export interface MigrationEnv {
  /** Crea un respaldo coherente y **lo valida** (lo abre y cuenta filas). Lanza si no se puede. No debe perder el respaldo anterior si falla. */
  createBackup(db: SqlRunner): Promise<BackupHandle>;
  /** Borra el respaldo (ya migrado y con un arranque sano encima): contiene una copia de la cola y no debe quedar de por vida. */
  deleteBackup?(): Promise<void>;
  /** ¿Hay espacio para respaldar y migrar? */
  hasFreeSpace(): Promise<boolean>;
  uuid(): string;
  appVersion(): string;
  now(): number;
}

export interface MigrationContext {
  uuid(): string;
  appVersion: string;
  now: number;
}

export interface Migration {
  version: number;
  name: string;
  up(txn: SqlRunner, ctx: MigrationContext): Promise<void>;
}

export type SafeModeReason =
  | 'future-version' //   la base es de una versión más nueva que esta app
  | 'unknown-legacy' //   marca heredada ilegible
  | 'no-space' //         no alcanza el espacio para respaldar
  | 'backup-invalid' //   el respaldo no validó
  | 'migration-failed'; // la migración falló y se agotaron los intentos

export type MigrateResult =
  | { status: 'ok'; from: number; to: number; backedUp: boolean }
  | { status: 'safe'; reason: SafeModeReason; from: number; to: number };

export interface Journal {
  from: number;
  to: number;
  step: 'backup' | 'migrating' | 'done' | 'failed';
  attempts: number;
  appVersion: string;
  startedAt: number;
  /** Nombre de la clase del error (nunca su mensaje: puede traer datos). */
  errorCode?: string;
}

// ── Migración 4 (D-17): columnas del outbox de DISENO-DR §3, aditivas, sin cambio de comportamiento ────────────────

const OUTBOX_COLUMNS: ReadonlyArray<readonly [name: string, ddl: string]> = [
  ['op_id', 'TEXT'],
  ['state', 'TEXT'],
  ['entity_key', 'TEXT'],
  ['seq', 'INTEGER'],
  ['depends_on', 'TEXT'],
  ['payload_version', 'INTEGER NOT NULL DEFAULT 1'],
  ['sending_since', 'INTEGER'],
  ['outcome_unknown', 'INTEGER NOT NULL DEFAULT 0'],
  ['next_attempt_at', 'INTEGER'],
  ['http_status', 'INTEGER'],
  ['error_code', 'TEXT'],
  ['confirmed_at', 'INTEGER'],
  ['receipt', 'TEXT'],
  ['app_version', 'TEXT'],
];

/**
 * Relleno de filas existentes: `op_id = idempotency_key ?? uuid`, `seq = id`, `app_version`. **No** se rellenan `state` ni
 * `entity_key` (decisión de la usuaria 2026-11-19): `state` duplicaría `attempts = 99` y `entity_key` exige descifrar el
 * payload; ambos los calcula P2 en su propia migración. Nadie lee estas columnas todavía.
 */
export const MIGRATION_4_OUTBOX: Migration = {
  version: 4,
  name: 'outbox-columns',
  async up(txn, ctx) {
    const existing = new Set((await txn.getAllAsync<{ name: string }>('PRAGMA table_info(queue)')).map((c) => c.name));
    for (const [name, ddl] of OUTBOX_COLUMNS) {
      if (!existing.has(name)) await txn.execAsync(`ALTER TABLE queue ADD COLUMN ${name} ${ddl}`);
    }
    const rows = await txn.getAllAsync<{ id: number; idempotency_key: string | null }>(
      'SELECT id, idempotency_key FROM queue WHERE op_id IS NULL',
    );
    for (const r of rows) {
      await txn.runAsync('UPDATE queue SET op_id = ?, seq = ?, app_version = ? WHERE id = ?', [
        r.idempotency_key ?? ctx.uuid(),
        r.id,
        ctx.appVersion,
        r.id,
      ]);
    }
    await txn.execAsync('CREATE INDEX IF NOT EXISTS idx_queue_op_id ON queue (op_id)');
  },
};

/** Lista oficial, en orden. **Una versión de esquema nueva = una migración nueva aquí** (lo exige `db-rules.test.ts`). */
export const MIGRATIONS: readonly Migration[] = [MIGRATION_4_OUTBOX];

/** Última versión de esquema que esta app conoce. `db.ts` la exporta como `SCHEMA_VERSION`: no se puede subir sin migración. */
export const LATEST_VERSION = MIGRATIONS.reduce((max, m) => Math.max(max, m.version), BASELINE_VERSION);

// ── Motor ─────────────────────────────────────────────────────────────────────────────────────────────────────────

async function getMeta(db: SqlRunner, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', [key]);
  return row?.value ?? null;
}

async function setMeta(db: SqlRunner, key: string, value: string): Promise<void> {
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value]);
}

async function userVersion(db: SqlRunner): Promise<number> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** Filas que el migrador jamás puede perder: la cola y los mapas de ids locales. */
async function protectedCounts(db: SqlRunner): Promise<{ queue: number; idmap: number }> {
  const q = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM queue');
  const m = await db.getFirstAsync<{ n: number }>("SELECT COUNT(*) AS n FROM meta WHERE key LIKE 'idmap:%'");
  return { queue: q?.n ?? 0, idmap: m?.n ?? 0 };
}

export async function readJournal(db: SqlRunner): Promise<Journal | null> {
  const raw = await getMeta(db, JOURNAL_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Journal;
  } catch {
    return null;
  }
}

async function writeJournal(db: SqlRunner, j: Journal): Promise<void> {
  await setMeta(db, JOURNAL_KEY, JSON.stringify(j));
}

class IntegrityError extends Error {
  constructor() {
    super('integrity');
    this.name = 'IntegrityError';
  }
}

/** Determina la versión actual; estampa la línea base si hace falta. Devuelve `null` + motivo si hay que entrar en modo seguro. */
async function resolveCurrent(db: SqlRunner): Promise<{ current: number } | { safe: SafeModeReason; from: number }> {
  const uv = await userVersion(db);
  if (uv > 0) return uv > LATEST_VERSION ? { safe: 'future-version', from: uv } : { current: uv };

  const legacy = await getMeta(db, LEGACY_SCHEMA_KEY);
  if (legacy === null) {
    // Instalación nueva (tablas vacías): nace en la línea base y migra a la última.
    await setMeta(db, LEGACY_SCHEMA_KEY, String(BASELINE_VERSION));
    await db.execAsync(`PRAGMA user_version = ${BASELINE_VERSION}`);
    return { current: BASELINE_VERSION };
  }
  if (!/^\d+$/.test(legacy)) return { safe: 'unknown-legacy', from: 0 };
  const n = Number(legacy);
  if (n > BASELINE_VERSION) return { safe: 'future-version', from: n };
  // n === 3: base instalada antes del framework. n < 3: esquema de desarrollo muy viejo: el caché (descartable) se vacía,
  // **la cola NO se toca** (sus ítems incompatibles salen como «no soportados» con su motivo, como ya pasaba con los ilegibles).
  if (n < BASELINE_VERSION) await db.runAsync('DELETE FROM cache');
  await setMeta(db, LEGACY_SCHEMA_KEY, String(BASELINE_VERSION));
  await db.execAsync(`PRAGMA user_version = ${BASELINE_VERSION}`);
  return { current: BASELINE_VERSION };
}

/**
 * Lleva la base a `LATEST_VERSION`. **Nunca lanza**: si algo falla devuelve `status: 'safe'` y la cola se conserva.
 * La app decide qué hacer en modo seguro (no abrir la cola en escritura y avisar).
 */
export async function migrate(
  db: MigratorDb,
  env: MigrationEnv,
  migrations: readonly Migration[] = MIGRATIONS,
): Promise<MigrateResult> {
  const latest = migrations.reduce((max, m) => Math.max(max, m.version), BASELINE_VERSION);
  let from = 0;
  try {
    const cur = await resolveCurrent(db);
    if ('safe' in cur) return { status: 'safe', reason: cur.safe, from: cur.from, to: latest };
    from = cur.current;
    if (from > latest) return { status: 'safe', reason: 'future-version', from, to: latest };

    const pendingMigrations = migrations.filter((m) => m.version > from).sort((a, b) => a.version - b.version);
    if (pendingMigrations.length === 0) {
      // Un arranque sano después de migrar: el respaldo ya cumplió su función y se borra (una copia de la cola no queda de por vida).
      if ((await readJournal(db))?.step === 'done') {
        try {
          await env.deleteBackup?.();
        } catch {
          // un archivo que no se pudo borrar se reintenta en el próximo arranque
        }
      }
      return { status: 'ok', from, to: from, backedUp: false };
    }

    // Intentos: se cuentan por versión de app; una app nueva vuelve a intentar.
    const appVersion = env.appVersion();
    const prev = await readJournal(db);
    const priorAttempts = prev && prev.appVersion === appVersion && prev.step !== 'done' ? prev.attempts : 0;
    if (priorAttempts >= MAX_ATTEMPTS) return { status: 'safe', reason: 'migration-failed', from, to: latest };
    // El intento solo cuenta cuando la migración **empieza de verdad**: quedarse sin espacio o fallar el respaldo es transitorio y
    // no debe agotar los intentos (el cobrador libera espacio y la próxima apertura migra).
    const journal: Journal = { from, to: latest, step: 'backup', attempts: priorAttempts, appVersion, startedAt: env.now() };
    await writeJournal(db, journal);

    const before = await protectedCounts(db);
    let backedUp = false;
    if (before.queue > 0 || before.idmap > 0) {
      // Solo se respalda lo que vale la pena proteger: sin cola ni mapas no hay trabajo del cobrador que perder.
      if (!(await env.hasFreeSpace())) return { status: 'safe', reason: 'no-space', from, to: latest };
      let handle: BackupHandle;
      try {
        handle = await env.createBackup(db);
      } catch {
        return { status: 'safe', reason: 'backup-invalid', from, to: latest };
      }
      if (handle.queueRows !== before.queue) return { status: 'safe', reason: 'backup-invalid', from, to: latest };
      backedUp = true;
    }

    const running: Journal = { ...journal, step: 'migrating', attempts: priorAttempts + 1 };
    await writeJournal(db, running);
    const ctx: MigrationContext = { uuid: () => env.uuid(), appVersion, now: env.now() };
    try {
      for (const m of pendingMigrations) {
        await db.withExclusiveTransactionAsync(async (txn) => {
          // Los conteos se toman **dentro** de la transacción: una escritura ajena entre medio no se confunde con una pérdida.
          const inside = await protectedCounts(txn);
          await m.up(txn, ctx);
          const after = await protectedCounts(txn);
          if (after.queue !== inside.queue || after.idmap !== inside.idmap) throw new IntegrityError();
          await txn.execAsync(`PRAGMA user_version = ${m.version}`);
        });
      }
    } catch (e) {
      // La transacción se revirtió: la base quedó como estaba. Se anota el tipo de error (no el mensaje) y se entra en modo seguro.
      const errorCode = e instanceof Error ? e.name : 'Error';
      try {
        await writeJournal(db, { ...running, step: 'failed', errorCode });
      } catch {
        // si ni el diario se puede escribir, igual se conserva todo
      }
      return { status: 'safe', reason: 'migration-failed', from, to: latest };
    }
    await writeJournal(db, { ...running, step: 'done' });
    return { status: 'ok', from, to: latest, backedUp };
  } catch {
    return { status: 'safe', reason: 'migration-failed', from, to: latest };
  }
}

/**
 * Caché descartable: si `CACHE_VERSION` cambia se vacía **solo** `cache`. La cola y `meta` operativo no se tocan nunca.
 * Una base sin marca (instalación nueva o v3 previa al framework) se estampa sin vaciar: su caché es compatible.
 */
export async function applyCacheVersion(db: SqlRunner, version: number = CACHE_VERSION): Promise<boolean> {
  const stored = await getMeta(db, CACHE_VERSION_KEY);
  if (stored === String(version)) return false;
  const wipe = stored !== null;
  if (wipe) await db.runAsync('DELETE FROM cache');
  await setMeta(db, CACHE_VERSION_KEY, String(version));
  return wipe;
}
