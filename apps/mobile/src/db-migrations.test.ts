/**
 * Migraciones de la base local con **SQLite real** (F16 · P0-A: V-A1…V-A6, V-A10, V-A11 parcial).
 * Una base v3 sintética con una fila de cada `QueueKind` se migra y se comprueba que **no se pierde nada**; se inyectan fallos
 * en cada paso y se verifica que la base queda como estaba (la transacción es atómica) y que al reabrir se completa.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { openTestDb, type TestDb } from './__testing__/node-sqlite-db';
import { ALL_QUEUE_KINDS, seedV3 } from './__testing__/fixture-v3';
import {
  applyCacheVersion,
  BASELINE_VERSION,
  CACHE_VERSION,
  LATEST_VERSION,
  MAX_ATTEMPTS,
  migrate,
  MIGRATIONS,
  readJournal,
  type Migration,
  type MigrationEnv,
} from './db-migrations';

let dir: string;
const opened: TestDb[] = [];
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kobrax-mig-'));
});
afterAll(() => {
  for (const d of opened) {
    try {
      d.close();
    } catch {
      // ya cerrada
    }
  }
  fs.rmSync(dir, { recursive: true, force: true });
});

let n = 0;
const newPath = () => path.join(dir, `db-${++n}.sqlite`);
function open(p: string, failOn?: (sql: string, count: number) => boolean): TestDb {
  const d = openTestDb(p, { failOn });
  opened.push(d);
  return d;
}

interface EnvCalls {
  backups: number;
}
function makeEnv(over: Partial<MigrationEnv> = {}, calls: EnvCalls = { backups: 0 }): MigrationEnv & { calls: EnvCalls } {
  let u = 0;
  return {
    calls,
    async createBackup(db) {
      calls.backups += 1;
      // Como el real: se valida contando filas de la propia base.
      const q = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM queue');
      const m = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM meta');
      return { path: 'memory', queueRows: q?.n ?? 0, metaRows: m?.n ?? 0 };
    },
    hasFreeSpace: async () => true,
    uuid: () => `uuid-${++u}`,
    appVersion: () => '1.0.0',
    now: () => 1_800_000_000_000,
    ...over,
  };
}

const allQueue = (d: TestDb) => d.raw.prepare('SELECT * FROM queue ORDER BY id').all();
const userVersion = (d: TestDb) => (d.raw.prepare('PRAGMA user_version').get() as { user_version: number }).user_version;
const columns = (d: TestDb) => (d.raw.prepare("SELECT name FROM pragma_table_info('queue')").all() as { name: string }[]).map((c) => c.name);
const metaOf = (d: TestDb, key: string) => (d.raw.prepare('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined)?.value;

describe('el fixture cubre todos los tipos de acción', () => {
  it('ALL_QUEUE_KINDS coincide con el `QueueKind` real de db.ts (si se agrega un tipo, hay que agregarlo al fixture)', () => {
    const src = fs.readFileSync(path.join(__dirname, 'db.ts'), 'utf8').replace(/\r\n/g, '\n');
    const block = /export type QueueKind =([\s\S]*?);\n/.exec(src)![1]!;
    const kinds = [...block.matchAll(/^\s*\| '([a-z.]+)'/gm)].map((m) => m[1]!).sort();
    expect([...ALL_QUEUE_KINDS].sort()).toEqual(kinds);
  });
});

describe('V-A1 · migrar una base v3 real conserva todo', () => {
  it('100 % de filas, mismo id/usuario/tipo/payload/clave/intentos/error/fecha; `op_id` y `seq` rellenados; mapas de ids intactos', async () => {
    const d = open(newPath());
    const seeded = await seedV3(d);
    const before = allQueue(d);
    expect(before).toHaveLength(seeded.length);
    expect(userVersion(d)).toBe(0); // como las bases instaladas antes de P0-A

    const env = makeEnv();
    const res = await migrate(d, env);
    expect(res).toEqual({ status: 'ok', from: BASELINE_VERSION, to: LATEST_VERSION, backedUp: true });
    expect(env.calls.backups).toBe(1);
    expect(userVersion(d)).toBe(LATEST_VERSION);

    const after = allQueue(d);
    expect(after).toHaveLength(before.length);
    for (const [i, row] of before.entries()) {
      const a = after[i]!;
      for (const col of ['id', 'user_id', 'kind', 'payload', 'idempotency_key', 'attempts', 'last_error', 'created_at']) {
        expect(a[col]).toEqual(row[col]);
      }
      expect(a.seq).toBe(row.id);
      expect(a.payload_version).toBe(1);
      expect(a.app_version).toBe('1.0.0');
      expect(a.state).toBeNull(); // se rellena en P2 (decisión 2026-11-19)
      expect(a.entity_key).toBeNull();
      if (row.idempotency_key) expect(a.op_id).toBe(row.idempotency_key);
      else expect(a.op_id).toMatch(/^uuid-\d+$/);
    }
    // el `idempotency_key` de un cobro se conserva como `op_id` (V-A4: el reenvío no duplica)
    expect(after.find((r) => r.idempotency_key === 'idem-payment-1')!.op_id).toBe('idem-payment-1');
    // la fila sellada y la de tipo desconocido siguen byte a byte (V-A6)
    expect(after.some((r) => String(r.payload).startsWith('enc1:'))).toBe(true);
    expect(after.some((r) => r.kind === 'future.kind')).toBe(true);
    // mapas de ids locales y marca heredada
    expect(metaOf(d, 'idmap:local:c1')).toBe('srv-c1');
    expect(metaOf(d, 'idmap:local:l1')).toBe('srv-l1');
    expect(metaOf(d, 'schema_version')).toBe('3');
    expect((await readJournal(d))?.step).toBe('done');
  });

  it('es idempotente: una segunda pasada no hace nada ni toca datos', async () => {
    const d = open(newPath());
    await seedV3(d);
    await migrate(d, makeEnv());
    const snapshot = JSON.stringify(allQueue(d));
    d.writes.length = 0;
    const res = await migrate(d, makeEnv());
    expect(res).toEqual({ status: 'ok', from: LATEST_VERSION, to: LATEST_VERSION, backedUp: false });
    expect(d.writes).toEqual([]);
    expect(JSON.stringify(allQueue(d))).toBe(snapshot);
  });

  it('instalación nueva (tablas vacías): nace en 3, migra a 4 y NO hace respaldo (no hay nada que proteger)', async () => {
    const d = open(newPath());
    await d.execAsync('CREATE TABLE cache (kind TEXT, scope TEXT, id TEXT, json TEXT, fetched_at INTEGER); CREATE TABLE queue (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, idempotency_key TEXT, attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT, created_at INTEGER NOT NULL); CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);');
    const env = makeEnv();
    expect(await migrate(d, env)).toMatchObject({ status: 'ok', backedUp: false });
    expect(env.calls.backups).toBe(0);
    expect(userVersion(d)).toBe(LATEST_VERSION);
    expect(columns(d)).toEqual(expect.arrayContaining(['op_id', 'state', 'entity_key', 'seq', 'payload_version', 'app_version']));
  });

  it('un mismo usuario y varios usuarios en el teléfono: cada cola conserva exactamente lo suyo (perfil individual y multiusuario)', async () => {
    const d = open(newPath());
    await seedV3(d);
    const mine = (u: string) => d.raw.prepare('SELECT id, payload FROM queue WHERE user_id = ? ORDER BY id').all(u);
    const [a, b] = [mine('user-a'), mine('user-b')];
    await migrate(d, makeEnv());
    expect(mine('user-a')).toEqual(a);
    expect(mine('user-b')).toEqual(b);
  });
});

describe('V-A2 · fallo inyectado en cada paso: la base queda intacta y al reabrir se completa', () => {
  it('si el respaldo falla: no se migra, modo seguro, nada cambia; al reabrir (respaldo bien) migra', async () => {
    const p = newPath();
    let d = open(p);
    await seedV3(d);
    const before = JSON.stringify(allQueue(d));
    const res = await migrate(d, makeEnv({ createBackup: async () => { throw new Error('disco'); } }));
    expect(res).toMatchObject({ status: 'safe', reason: 'backup-invalid' });
    expect(JSON.stringify(allQueue(d))).toBe(before);
    expect(columns(d)).not.toContain('op_id');
    d.close();

    d = open(p);
    expect(await migrate(d, makeEnv())).toMatchObject({ status: 'ok' });
    expect(allQueue(d)).toHaveLength(JSON.parse(before).length);
  });

  it('si el respaldo no coincide en filas (corrupto): modo seguro y no se migra', async () => {
    const d = open(newPath());
    await seedV3(d);
    const res = await migrate(d, makeEnv({ createBackup: async () => ({ path: 'x', queueRows: 1, metaRows: 1 }) }));
    expect(res).toMatchObject({ status: 'safe', reason: 'backup-invalid' });
    expect(columns(d)).not.toContain('op_id');
  });

  it('sin espacio: no migra, modo seguro, cola intacta', async () => {
    const d = open(newPath());
    await seedV3(d);
    const before = JSON.stringify(allQueue(d));
    const res = await migrate(d, makeEnv({ hasFreeSpace: async () => false }));
    expect(res).toMatchObject({ status: 'safe', reason: 'no-space' });
    expect(JSON.stringify(allQueue(d))).toBe(before);
  });

  it('muerte en CADA sentencia de la transacción: la base queda como estaba (atómico) y al reabrir se completa con cero pérdidas', async () => {
    // Se cuenta cuántas sentencias tiene la migración completa y se inyecta el fallo en cada una de ellas.
    const probe = open(newPath());
    await seedV3(probe);
    probe.writes.length = 0;
    await migrate(probe, makeEnv());
    const total = probe.writes.length;
    expect(total).toBeGreaterThan(20); // 14 ALTER + rellenos + índice + user_version + diario

    for (let failAt = 1; failAt <= total + 5; failAt++) {
      const p = newPath();
      const seed = open(p);
      await seedV3(seed);
      const expected = JSON.stringify(allQueue(seed));
      seed.close();

      let writeCount = 0;
      const d = open(p, (sql) => {
        if (/^\s*(INSERT|UPDATE|DELETE|ALTER|CREATE|PRAGMA\s+\w+\s*=)/i.test(sql)) writeCount += 1;
        return writeCount === failAt && /./.test(sql);
      });
      const r1 = await migrate(d, makeEnv());
      d.close();

      const d2 = open(p);
      if (r1.status === 'safe') {
        // La base no cambió ni una fila ni una columna (salvo, a lo sumo, el diario y la marca de línea base).
        const cols = columns(d2);
        const migratedOk = cols.includes('op_id') && userVersion(d2) === LATEST_VERSION;
        if (!migratedOk) expect(JSON.stringify(allQueue(d2).map((r) => ({ id: r.id, payload: r.payload })))).toBe(JSON.stringify(JSON.parse(expected).map((r: Record<string, unknown>) => ({ id: r.id, payload: r.payload }))));
      }
      // Al reabrir sin fallos termina SIEMPRE, sin perder una sola fila.
      const r2 = await migrate(d2, makeEnv());
      expect(r2.status).toBe('ok');
      expect(userVersion(d2)).toBe(LATEST_VERSION);
      expect(allQueue(d2)).toHaveLength(JSON.parse(expected).length);
      expect(metaOf(d2, 'idmap:local:c1')).toBe('srv-c1');
    }
  });
});

describe('V-A3 · migración que falla: la base queda intacta, modo seguro, sin reintentos infinitos', () => {
  const boom: Migration = {
    version: 5,
    name: 'falla a propósito',
    async up(txn) {
      await txn.execAsync('ALTER TABLE queue ADD COLUMN zz TEXT');
      await txn.runAsync('UPDATE queue SET payload = ?', ['borrado-por-error']);
      throw new TypeError('contenido sensible: Ana Pérez 70012345');
    },
  };

  it('revierte TODO lo que hizo, anota solo el tipo de error (nunca el mensaje) y entra en modo seguro', async () => {
    const d = open(newPath());
    await seedV3(d);
    await migrate(d, makeEnv()); // llega a 4
    const before = JSON.stringify(allQueue(d));
    const res = await migrate(d, makeEnv(), [...MIGRATIONS, boom]);
    expect(res).toMatchObject({ status: 'safe', reason: 'migration-failed' });
    expect(JSON.stringify(allQueue(d))).toBe(before);
    expect(columns(d)).not.toContain('zz');
    expect(userVersion(d)).toBe(4);
    const j = await readJournal(d);
    expect(j).toMatchObject({ step: 'failed', errorCode: 'TypeError', attempts: 1 });
    expect(JSON.stringify(j)).not.toContain('Ana');
  });

  it(`tras ${MAX_ATTEMPTS} intentos con la misma versión de la app NO vuelve a intentar; una app nueva sí`, async () => {
    const d = open(newPath());
    await seedV3(d);
    await migrate(d, makeEnv());
    const all = [...MIGRATIONS, boom];
    let runs = 0;
    const counting: Migration = { ...boom, up: async (t, c) => { runs += 1; return boom.up(t, c); } };
    const list = [...MIGRATIONS, counting];
    expect((await migrate(d, makeEnv(), list)).status).toBe('safe');
    expect((await migrate(d, makeEnv(), list)).status).toBe('safe');
    expect(runs).toBe(2);
    expect((await migrate(d, makeEnv(), list)).status).toBe('safe');
    expect(runs).toBe(2); // el tercer arranque ni lo intenta
    // una versión nueva de la app vuelve a intentar
    expect((await migrate(d, makeEnv({ appVersion: () => '1.0.1' }), list)).status).toBe('safe');
    expect(runs).toBe(3);
    expect(all).toHaveLength(MIGRATIONS.length + 1);
  });

  it('una migración que pierde una fila de la cola se revierte sola (verificación de conteos dentro de la transacción)', async () => {
    const d = open(newPath());
    await seedV3(d);
    await migrate(d, makeEnv());
    const rows = allQueue(d).length;
    const lossy: Migration = { version: 5, name: 'pierde', up: async (t) => void (await t.runAsync('DELETE FROM queue WHERE id = 1')) };
    const res = await migrate(d, makeEnv(), [...MIGRATIONS, lossy]);
    expect(res).toMatchObject({ status: 'safe', reason: 'migration-failed' });
    expect(allQueue(d)).toHaveLength(rows);
    expect((await readJournal(d))?.errorCode).toBe('IntegrityError');
  });

  it('una migración que borra un mapa de ids también se revierte', async () => {
    const d = open(newPath());
    await seedV3(d);
    await migrate(d, makeEnv());
    const lossy: Migration = { version: 5, name: 'pierde mapa', up: async (t) => void (await t.runAsync("DELETE FROM meta WHERE key LIKE 'idmap:%'")) };
    expect((await migrate(d, makeEnv(), [...MIGRATIONS, lossy])).status).toBe('safe');
    expect(metaOf(d, 'idmap:local:c1')).toBe('srv-c1');
  });
});

describe('V-A10 · versión futura y marcas heredadas: no se borra ni se escribe nada', () => {
  it('`user_version` mayor que el que conoce la app → modo seguro SIN escribir una sola sentencia', async () => {
    const d = open(newPath());
    await seedV3(d);
    await d.execAsync('PRAGMA user_version = 99');
    d.writes.length = 0;
    const before = JSON.stringify(allQueue(d));
    expect(await migrate(d, makeEnv())).toMatchObject({ status: 'safe', reason: 'future-version' });
    expect(d.writes).toEqual([]);
    expect(JSON.stringify(allQueue(d))).toBe(before);
  });

  it('marca heredada mayor que 3 sin `user_version` → futuro, sin escribir', async () => {
    const d = open(newPath());
    await seedV3(d, { schemaMarker: '9' });
    d.writes.length = 0;
    expect(await migrate(d, makeEnv())).toMatchObject({ status: 'safe', reason: 'future-version' });
    expect(d.writes).toEqual([]);
  });

  it('marca heredada ilegible → modo seguro sin escribir', async () => {
    const d = open(newPath());
    await seedV3(d, { schemaMarker: 'abc' });
    d.writes.length = 0;
    expect(await migrate(d, makeEnv())).toMatchObject({ status: 'safe', reason: 'unknown-legacy' });
    expect(d.writes).toEqual([]);
  });

  it('esquema de desarrollo viejo (marca < 3): se vacía SOLO el caché; la cola y los mapas de ids se conservan', async () => {
    const d = open(newPath());
    await seedV3(d, { schemaMarker: '2' });
    const queue = allQueue(d).length;
    expect(await migrate(d, makeEnv())).toMatchObject({ status: 'ok' });
    expect((d.raw.prepare('SELECT COUNT(*) AS n FROM cache').get() as { n: number }).n).toBe(0);
    expect(allQueue(d)).toHaveLength(queue);
    expect(metaOf(d, 'idmap:local:c1')).toBe('srv-c1');
    expect(metaOf(d, 'schema_version')).toBe('3');
  });

  it('un APK anterior (código de hoy) sobre una base ya migrada no la ve como «vieja»: la marca sigue en 3', async () => {
    const d = open(newPath());
    await seedV3(d);
    await migrate(d, makeEnv());
    // `ensureVersion` del código anterior: `meta.schema_version === '3'` ⇒ no borra nada.
    expect(metaOf(d, 'schema_version')).toBe(String(BASELINE_VERSION));
    // y sus INSERT (que nombran columnas) siguen funcionando con las columnas nuevas
    await d.runAsync('INSERT INTO queue (user_id, kind, payload, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?)', ['u', 'visit', '{}', null, 1]);
    expect(allQueue(d).length).toBeGreaterThan(28);
  });
});

describe('V-A11 (parte) · el caché es descartable por versión; la cola y los mapas, nunca', () => {
  it('sin marca: se estampa sin vaciar (el caché v3 es compatible)', async () => {
    const d = open(newPath());
    await seedV3(d);
    expect(await applyCacheVersion(d)).toBe(false);
    expect(metaOf(d, 'cache_version')).toBe(String(CACHE_VERSION));
    expect((d.raw.prepare('SELECT COUNT(*) AS n FROM cache').get() as { n: number }).n).toBe(1);
  });

  it('versión de caché distinta: se vacía SOLO `cache`; con cola pendiente (T2) presente, queda intacta', async () => {
    const d = open(newPath());
    await seedV3(d);
    await migrate(d, makeEnv());
    await applyCacheVersion(d, 3);
    const queue = JSON.stringify(allQueue(d));
    const idmaps = d.raw.prepare("SELECT key, value FROM meta WHERE key LIKE 'idmap:%' ORDER BY key").all();
    expect(await applyCacheVersion(d, 4)).toBe(true);
    expect((d.raw.prepare('SELECT COUNT(*) AS n FROM cache').get() as { n: number }).n).toBe(0);
    expect(JSON.stringify(allQueue(d))).toBe(queue);
    expect(d.raw.prepare("SELECT key, value FROM meta WHERE key LIKE 'idmap:%' ORDER BY key").all()).toEqual(idmaps);
  });
});

describe('revisión de código (G6): intentos y respaldo', () => {
  it('quedarse sin espacio o fallar el respaldo NO gasta intentos: al liberar espacio migra (no queda en modo seguro hasta cambiar de versión)', async () => {
    const d = open(newPath());
    await seedV3(d);
    for (let i = 0; i < MAX_ATTEMPTS + 3; i++) {
      expect(await migrate(d, makeEnv({ hasFreeSpace: async () => false }))).toMatchObject({ status: 'safe', reason: 'no-space' });
    }
    expect(await migrate(d, makeEnv({ createBackup: async () => { throw new Error('disco'); } }))).toMatchObject({ reason: 'backup-invalid' });
    expect(await migrate(d, makeEnv())).toMatchObject({ status: 'ok', backedUp: true });
    expect(userVersion(d)).toBe(LATEST_VERSION);
  });

  it('el respaldo se borra en el primer arranque sano DESPUÉS de migrar, no en el mismo arranque', async () => {
    const d = open(newPath());
    await seedV3(d);
    let deletes = 0;
    const env = () => makeEnv({ deleteBackup: async () => void (deletes += 1) });
    expect(await migrate(d, env())).toMatchObject({ status: 'ok', backedUp: true });
    expect(deletes).toBe(0); // se conserva durante el arranque que migró
    expect(await migrate(d, env())).toMatchObject({ status: 'ok', backedUp: false });
    expect(deletes).toBe(1); // el siguiente arranque, ya sano, lo borra
  });

  it('un fallo al borrar el respaldo no rompe el arranque', async () => {
    const d = open(newPath());
    await seedV3(d);
    await migrate(d, makeEnv());
    const res = await migrate(d, makeEnv({ deleteBackup: async () => { throw new Error('no se pudo'); } }));
    expect(res.status).toBe('ok');
  });
});
