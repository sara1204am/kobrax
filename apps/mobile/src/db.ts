/**
 * Base local (P6). **El único archivo de la app que escribe SQL.** Ninguna pantalla ni service
 * arma una query: piden por estas funciones.
 *
 * Dos cosas viven acá y son MUY distintas:
 *
 * 1. **`cache`** — copia local de lo que el server ya sabe (cartera, ruta, agenda…). Es
 *    **descartable**: si el esquema cambia o los datos quedan viejos, se borra y se vuelve a bajar.
 *    Nunca es la fuente de verdad.
 * 2. **`queue`** — lo que el cobrador hizo y todavía NO llegó al server. Es **lo contrario de
 *    descartable**: puede ser un pago. No se borra por un cambio de versión, ni en el logout.
 *
 * `ponytail:` el `cache` es una sola tabla genérica (`kind` + `id` + el JSON del server), no ocho
 * tablas espejo. Motivo concreto: cuando el backend suma un campo, el JSON lo absorbe y **no hay
 * migración local**; y las pantallas ya ordenan y agrupan con funciones puras (`sortPortfolio`,
 * `groupPortfolio`, `partitionDay`), así que no hacía falta SQL rico. Lo que sí se conserva de
 * SQLite es lo que importa: leer una ficha sin cargar la cartera entera, e índices para filtrar.
 */
import { getKey, open as openAtRest, seal } from './at-rest';
import * as SQLite from 'expo-sqlite';
import Constants from 'expo-constants';
import { nuevoId } from './ids';
import { DB_NAME, realEnv } from './db-backup';
import { applyCacheVersion, LATEST_VERSION, migrate, type MigratorDb, type SqlRunner } from './db-migrations';
import { guardQueueWrite, isQueueBlocked, setSafeMode } from './safe-mode';

/**
 * Versión del esquema = la de la **última migración registrada** (`db-migrations.ts`). **No se puede subir a mano**:
 * subirla exige una migración numerada con su prueba (`db-rules.test.ts`). La cola y los mapas de ids **jamás** se
 * descartan por cambiar de versión (F16 · P0-A); lo único descartable por versión es el caché (`CACHE_VERSION`).
 *
 * Historia: 3 (F4/08 · sin caso) fue la última versión previa al framework; entonces un cambio de versión borraba la cola
 * (alcance dev-only). Esas bases se reconocen como línea base v3 y migran a 4 sin perder nada.
 */
export const SCHEMA_VERSION = LATEST_VERSION;

/** Adapta la base de `expo-sqlite` a la interfaz mínima que usa el migrador (que no importa nada nativo). */
function asMigratorDb(db: SQLite.SQLiteDatabase): MigratorDb {
  const runner = (d: SQLite.SQLiteDatabase): SqlRunner => ({
    execAsync: (sql) => d.execAsync(sql),
    runAsync: (sql, params = []) => d.runAsync(sql, params as SQLite.SQLiteBindParams),
    getFirstAsync: <T>(sql: string, params: unknown[] = []) => d.getFirstAsync<T>(sql, params as SQLite.SQLiteBindParams),
    getAllAsync: <T>(sql: string, params: unknown[] = []) => d.getAllAsync<T>(sql, params as SQLite.SQLiteBindParams),
  });
  return {
    ...runner(db),
    withExclusiveTransactionAsync: (task) => db.withExclusiveTransactionAsync(async (txn) => task(runner(txn as unknown as SQLite.SQLiteDatabase))),
  };
}

/**
 * Qué guarda cada fila del caché.
 *
 * Los `*.detail` van aparte **porque no son la misma forma que su lista**: `AgendaItemDetail` es un
 * compuesto (gestión + deudor + saldo + historial), no un `AgendaListItem`. Bajo una sola clave, una
 * lectura de detalle devolvería a veces la fila de la lista y el objeto llegaría mutilado.
 * `route` no necesita split: el listado y el detalle son el mismo `RouteItem`.
 */
export type CacheKind =
  /** Quién es el cobrador (`GET /auth/me`). Sin esto, abrir la app sin señal no pasa del splash. */
  | 'session'
  | 'client'
  /** Lo que el alta de gestión necesita del cliente: créditos, teléfonos y direcciones. */
  | 'client.context'
  /**
   * La cartera del cobrador: TODOS sus créditos, al día o en mora (`GET /mora?todos=true`, paginado y
   * guardado junto). Una fila por crédito; el `id` es el crédito. Alimenta Cobranza, Rutas y la búsqueda sin señal.
   */
  | 'portfolio'
  /** Los créditos en mora del cobrador (`GET /mora`). Una fila por crédito; el `id` es el crédito. */
  | 'mora'
  /** La ficha de recuperación de un crédito (`GET /mora/:creditId`): compuesto, no la fila de la lista. */
  | 'mora.detail'
  /** Las promesas de un crédito en mora (`scope` = el crédito). */
  | 'mora.promises'
  /** Las notas de un crédito en mora (`scope` = el crédito). */
  | 'mora.notes'
  | 'credit'
  | 'route'
  | 'agenda'
  | 'agenda.detail'
  | 'catalog'
  | 'notification'
  /** Los pagos del día: sin ellos, el cierre de jornada sin señal informaría cero cobrado. */
  | 'payment'
  /**
   * El `meta.total` de una lista paginada (`id` = `<kind>|<scope>`). Sin esto, sin señal el total se
   * degradaba al largo de lo guardado (`limit=1` → «1 vencida» aunque haya 40). Vive en `cache`, así que
   * se borra junto con el resto en el logout.
   */
  | 'list.meta'
  /** Historial de importaciones (`scope`: `list` o `items:<corrida>:<acción>`; el detalle de una corrida, `detail:<id>`). */
  | 'import.run'
  /**
   * La cuenta con sus topes y su consumo (`GET /accounts/me`).
   *
   * Se guarda **para poder avisar sin señal**: el cobrador que da de alta un préstamo en la puerta
   * del deudor tiene que enterarse ahí de que el plan está lleno, no tres horas después cuando la
   * cola falle. Sin caché, el aviso sólo existiría con internet — justo cuando no hace falta.
   */
  | 'account'
  /** Paridad de la ficha de mora (F4/08 fase 5): historial de episodios (`scope` = crédito). */
  | 'mora.episodes'
  /** Métricas de recuperación de un crédito (`id` = crédito). */
  | 'mora.metrics'
  /** Rangos de categoría de mora de la cuenta (`GET /arrear-categories`): opciones del filtro. */
  | 'arrear.categories'
  /** Miembros del equipo (`GET /users`): nombres de quien registró / asignó, cuando el rol puede leerlos. */
  | 'members'
  /** Mi perfil (`GET /users/me/profile`): sin señal se ve mi QR de cobro. `id` = 'me'. */
  | 'profile'
  /** El resumen de hoy (`GET /agenda/summary`), con su `generatedAt`. `id` = 'today'. */
  | 'agenda.summary';

/** Qué espera subir la cola. Cada uno mapea a un endpoint idempotente o append-only (plan §D3). */
export type QueueKind =
  | 'visit'
  | 'payment'
  | 'agenda.create'
  | 'agenda.complete'
  | 'agenda.postpone'
  | 'route.status'
  /** Marcar una notificación como leída (valor fijo; repetirlo no cambia nada). */
  | 'notification.read'
  /** Adjunto del legajo de un cliente (la foto viaja en el teléfono hasta que haya señal). */
  | 'client.attachment'
  /** Pedir un cambio sobre una ruta ajena (el id lo pone el teléfono) y decidir un pedido (valor fijo). */
  | 'route.change.create'
  | 'route.change.decide'
  /** Cambiar la dirección de una parada (valor fijo: repetirlo es un no-op en el servidor). */
  | 'route.stop.location'
  | 'client.create'
  | 'credit.create'
  /** Marcar en mora y poner al día. Ver `queue.ts`: «poner al día» viaja con la fecha ya resuelta. */
  | 'arrears.mark'
  | 'arrears.clear'
  | 'agenda.cancel'
  /** Editar y eliminar una gestión (`PATCH` / `DELETE /agenda/:id`): de valores fijos, reintentables. */
  | 'agenda.update'
  | 'agenda.delete'
  | 'agenda.reschedule'
  /** Gestión con resultado y promesa sobre un crédito, esté o no en mora (`POST /mora/:id/activities`). */
  | 'mora.activity'
  /** Nota de un crédito (`POST /mora/:id/notes`). */
  | 'credit.note'
  /** Fijar o soltar la prioridad de un crédito en mora (valor fijo). */
  | 'mora.priority'
  /** Foto de una visita que ya está en el server pero cuya evidencia no pudo adjuntarse (parte suelta de `visit`). */
  | 'visit.evidence'
  /** Aviso persistente: una foto que debía viajar ya no estaba en el teléfono. Sólo se puede descartar. */
  | 'photo.lost'
  /** Ediciones de la ficha del cliente: valores fijos (PATCH) o altas con búsqueda previa, repetibles sin duplicar. */
  | 'client.update'
  /** Perfil de ingreso del cliente (F4/13 · E3): valor fijo, PUT idempotente. */
  | 'client.income'
  | 'client.contact'
  | 'client.location';

export interface QueueRow {
  id: number;
  userId: string;
  kind: QueueKind;
  payload: string;
  idempotencyKey: string | null;
  attempts: number;
  lastError: string | null;
  createdAt: number;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Abre (una vez) y garantiza el esquema. Todas las funciones de acá pasan por esto. */
function open(): Promise<SQLite.SQLiteDatabase> {
  dbPromise ??= (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS cache (
        kind       TEXT    NOT NULL,
        scope      TEXT    NOT NULL DEFAULT '',
        id         TEXT    NOT NULL,
        json       TEXT    NOT NULL,
        fetched_at INTEGER NOT NULL,
        -- El scope entra en la clave porque una misma entidad vive en varias listas a la vez (un
        -- caso está en la cartera Y en el conteo del Home). Con PK (kind,id) la segunda lista
        -- le pisaba el scope a la primera y la entidad desaparecía de aquella.
        PRIMARY KEY (kind, scope, id)
      );
      CREATE INDEX IF NOT EXISTS idx_cache_scope ON cache (kind, scope);
      CREATE INDEX IF NOT EXISTS idx_cache_id ON cache (kind, id);
      CREATE TABLE IF NOT EXISTS queue (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id         TEXT    NOT NULL,
        kind            TEXT    NOT NULL,
        payload         TEXT    NOT NULL,
        idempotency_key TEXT,
        attempts        INTEGER NOT NULL DEFAULT 0,
        last_error      TEXT,
        created_at      INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
    await ensureSchema(db);
    // Si la app no entiende el esquema, la cola NO se toca (ni siquiera para sellarla): queda tal cual para una versión que sí la entienda.
    if (!isQueueBlocked()) await upgradeToSealed(db);
    return db;
  })().catch((e) => {
    dbPromise = null; // una apertura fallida no se queda cacheada: la próxima llamada vuelve a intentar
    throw e;
  });
  return dbPromise;
}

/**
 * Lleva la base a la última versión **sin descartar nunca la cola ni los mapas de ids** (`db-migrations.ts`): respaldo
 * validado → migración atómica → caché. Si no se puede, entra en **modo seguro** (`safe-mode.ts`): la app abre, la cola
 * queda intacta y sin escritura, y se avisa al cobrador. `meta.schema_version` se deja en `'3'` a propósito (ver el módulo).
 */
async function ensureSchema(db: SQLite.SQLiteDatabase): Promise<void> {
  const mdb = asMigratorDb(db);
  const result = await migrate(mdb, realEnv());
  if (result.status === 'safe') {
    setSafeMode(result.reason);
    // Con la base intacta en su esquema anterior la cola sigue funcionando: solo se sabe si las columnas nuevas existen.
    const uv = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    outboxColumns = (uv?.user_version ?? 0) >= 4;
    return;
  }
  outboxColumns = true;
  try {
    await applyCacheVersion(mdb);
  } catch {
    // marcar la versión del caché es secundario: si falla, la app sigue y se reintenta en el próximo arranque
  }
}

/** ¿Existen las columnas del outbox (migración 4)? Falso solo si la migración falló y la base sigue en v3. */
let outboxColumns = true;

/** Abre la base (y con ella migra o entra en modo seguro). Idempotente: la apertura se hace una sola vez por proceso. */
export async function ensureDbReady(): Promise<void> {
  await open();
}

/** Versión de la app que escribe una fila (diagnóstico de migraciones). */
const writerVersion = () => Constants.expoConfig?.version ?? 'unknown';

// ── Cifrado en reposo (0.7) ───────────────────────────────────────────────────

/** Descifra una fila (o la devuelve tal cual si es anterior al cifrado). `null` = ilegible. */
const openSealed = openAtRest;

/**
 * El payload de la cola, cifrado. **La cola nunca deja de guardar**: sin llave se escribe en claro (perder un cobro es peor)
 * y la próxima apertura con llave lo cifra (`upgradeToSealed`).
 */
async function sealQueue(payload: unknown): Promise<string> {
  const json = JSON.stringify(payload);
  return (await seal(json)) ?? json;
}

/**
 * Migración perezosa: filas guardadas antes del cifrado. La cola se cifra **en su lugar** (sin perder nada y sin subir
 * `SCHEMA_VERSION`, que la borraría); el caché, que es descartable, se vacía y se vuelve a bajar ya cifrado.
 */
async function upgradeToSealed(db: SQLite.SQLiteDatabase): Promise<void> {
  if (!(await getKey())) return;
  const rows = await db.getAllAsync<{ id: number; payload: string }>("SELECT id, payload FROM queue WHERE payload NOT LIKE 'enc1:%'");
  for (const r of rows) {
    const sealed = await seal(r.payload);
    if (sealed) await db.runAsync('UPDATE queue SET payload = ? WHERE id = ?', [sealed, r.id]);
  }
  await db.runAsync("DELETE FROM cache WHERE json NOT LIKE 'enc1:%'");
}

// ── Caché ─────────────────────────────────────────────────────────────────────

/** Lo que la purga NUNCA toca: la sesión (entrar sin señal), los catálogos (chicos y sin PII) y los totales de lista. */
const PURGE_PROTECTED = ['session', 'catalog', 'arrear.categories', 'list.meta'] as const;

/**
 * Poda del caché (D-9): lo que no se renovó en `ttlMs` sale, y si aun así pasa de `maxBytes` salen las filas **menos
 * recientes**. Retener fichas de personas más de una semana es riesgo sin beneficio. **No toca la cola** ni `meta`.
 * Devuelve cuántas filas sacó; nunca lanza hacia afuera (una poda que falla no debe romper la hidratación).
 */
export async function purgeCache(ttlMs: number, maxBytes: number, now: number = Date.now()): Promise<number> {
  try {
    const db = await open();
    const keep = PURGE_PROTECTED.map(() => '?').join(', ');
    let removed = 0;
    const expired = await db.runAsync(`DELETE FROM cache WHERE fetched_at < ? AND kind NOT IN (${keep})`, [now - ttlMs, ...PURGE_PROTECTED]);
    removed += expired.changes;

    // El tamaño se aproxima con el largo del JSON (SQLite no da bytes por fila): alcanza para acotar.
    for (let pass = 0; pass < 20; pass++) {
      const row = await db.getFirstAsync<{ bytes: number }>('SELECT COALESCE(SUM(LENGTH(json)), 0) AS bytes FROM cache');
      if ((row?.bytes ?? 0) <= maxBytes) break;
      const trimmed = await db.runAsync(
        `DELETE FROM cache WHERE rowid IN (SELECT rowid FROM cache WHERE kind NOT IN (${keep}) ORDER BY fetched_at ASC LIMIT 100)`,
        [...PURGE_PROTECTED],
      );
      if (trimmed.changes === 0) break;
      removed += trimmed.changes;
    }
    return removed;
  } catch {
    return 0;
  }
}

/**
 * Guarda un lote de un recurso. `scope` es la clave por la que después se filtra (la fecha de la
 * agenda, el id del cliente de un caso); `null` cuando el recurso se lee entero.
 */
/**
 * `ponytail:` **sin `withTransactionAsync` a propósito.** Envolver esto en una transacción provocó
 * un deadlock real: la hidratación y las pantallas escriben a la vez sobre la misma conexión, y dos
 * transacciones concurrentes se bloquean mutuamente — el Home se quedaba en el spinner para siempre.
 *
 * No se pierde nada: el caché es **descartable**. Si una escritura queda a medias, la próxima
 * hidratación la sobrescribe. La atomicidad importa donde hay dinero, y eso vive en `queue`, cuyas
 * operaciones son de una sola fila (atómicas por sí mismas).
 */
export async function putAll<T extends { id: string }>(
  kind: CacheKind,
  items: T[],
  scopeOf?: (item: T) => string | null,
): Promise<void> {
  if (items.length === 0) return;
  const db = await open();
  const now = Date.now();
  for (const item of items) {
    // Sin llave no se escribe: el caché es descartable y NO se guarda en claro (0.7).
    const json = await seal(JSON.stringify(item));
    if (json === null) return;
    await db.runAsync('INSERT OR REPLACE INTO cache (kind, scope, id, json, fetched_at) VALUES (?, ?, ?, ?, ?)', [
      kind,
      scopeOf?.(item) ?? '',
      item.id,
      json,
      now,
    ]);
  }
}

/** Guarda un valor suelto que no tiene forma de entidad (el compuesto de un detalle, por ejemplo). */
export async function putOne(kind: CacheKind, id: string, value: unknown): Promise<void> {
  const db = await open();
  const json = await seal(JSON.stringify(value));
  if (json === null) return;
  await db.runAsync('INSERT OR REPLACE INTO cache (kind, scope, id, json, fetched_at) VALUES (?, ?, ?, ?, ?)', [
    kind,
    '',
    id,
    json,
    Date.now(),
  ]);
}

/**
 * Una ficha por id, **sin importar de qué lista vino** — por eso no filtra por scope. Es lo que
 * permite abrir el detalle de un cliente que sólo se vio dentro de la cartera.
 */
export async function getOne<T>(kind: CacheKind, id: string): Promise<T | null> {
  const db = await open();
  const row = await db.getFirstAsync<{ json: string }>(
    'SELECT json FROM cache WHERE kind = ? AND id = ? ORDER BY fetched_at DESC LIMIT 1',
    [kind, id],
  );
  if (!row) return null;
  const plain = await openSealed(row.json);
  return plain === null ? null : (JSON.parse(plain) as T);
}

/** Todo lo de un recurso, o sólo lo de un `scope` (la respuesta guardada de una consulta). */
export async function getMany<T>(kind: CacheKind, scope?: string): Promise<T[]> {
  const db = await open();
  const rows =
    scope === undefined
      ? await db.getAllAsync<{ json: string }>('SELECT json FROM cache WHERE kind = ?', [kind])
      : await db.getAllAsync<{ json: string }>('SELECT json FROM cache WHERE kind = ? AND scope = ?', [kind, scope]);
  const out: T[] = [];
  for (const r of rows) {
    // Una fila ilegible (llave perdida o dato alterado) se descarta: el caché se vuelve a bajar.
    const plain = await openSealed(r.json);
    if (plain !== null) out.push(JSON.parse(plain) as T);
  }
  return out;
}

/**
 * Cuándo se bajó este recurso, para que la UI pueda decir "datos de las 08:15" en vez de mentir
 * que están al día (riesgo R4 del plan). `null` = nunca se bajó.
 */
export async function fetchedAt(kind: CacheKind, scope?: string): Promise<number | null> {
  const db = await open();
  const row =
    scope === undefined
      ? await db.getFirstAsync<{ t: number }>('SELECT MAX(fetched_at) AS t FROM cache WHERE kind = ?', [kind])
      : await db.getFirstAsync<{ t: number }>('SELECT MAX(fetched_at) AS t FROM cache WHERE kind = ? AND scope = ?', [kind, scope]);
  return row?.t ?? null;
}

/** Cuántas entidades distintas hay guardadas de un recurso (sin contar en cuántas listas aparecen). */
export async function countKind(kind: CacheKind): Promise<number> {
  const db = await open();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(DISTINCT id) AS n FROM cache WHERE kind = ?', [kind]);
  return row?.n ?? 0;
}

/** Borra una fila del caché por id (todas sus consultas). Sólo para deshacer una fila provisional. */
export async function removeOne(kind: CacheKind, id: string): Promise<void> {
  const db = await open();
  await db.runAsync('DELETE FROM cache WHERE kind = ? AND id = ?', [kind, id]);
}

/** Reemplaza por completo un recurso (o un scope): lo que el server ya no manda, se va. */
export async function replaceAll<T extends { id: string }>(
  kind: CacheKind,
  items: T[],
  scope?: string,
  scopeOf?: (item: T) => string | null,
): Promise<void> {
  const db = await open();
  if (scope === undefined) await db.runAsync('DELETE FROM cache WHERE kind = ?', [kind]);
  else await db.runAsync('DELETE FROM cache WHERE kind = ? AND scope = ?', [kind, scope]);
  await putAll(kind, items, scopeOf ?? (() => scope ?? ''));
}

/** El logout borra la copia de datos del tenant. **No toca la cola** (plan §Q3): sólo el cambio de esquema la borra. */
export async function clearCache(): Promise<void> {
  const db = await open();
  await db.runAsync('DELETE FROM cache');
}

// ── Cola ──────────────────────────────────────────────────────────────────────

/** Encola una acción. Devuelve su id, que es el orden FIFO real (no depende del reloj del equipo). */
export async function enqueue(input: {
  userId: string;
  kind: QueueKind;
  payload: unknown;
  idempotencyKey?: string;
}): Promise<number> {
  const db = await open();
  guardQueueWrite();
  // `op_id` (P0-A, D-17): la clave de idempotencia si la hay, o un id propio. Aún nadie lo lee; lo usará el modelo D+R (P2).
  const base = [input.userId, input.kind, await sealQueue(input.payload), input.idempotencyKey ?? null, Date.now()];
  const res = outboxColumns
    ? await db.runAsync(
        'INSERT INTO queue (user_id, kind, payload, idempotency_key, created_at, op_id, payload_version, app_version) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [...base, input.idempotencyKey ?? nuevoId(), 1, writerVersion()],
      )
    : // base que sigue en v3 (la migración falló): se guarda como siempre, el cobro no se pierde
      await db.runAsync('INSERT INTO queue (user_id, kind, payload, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?)', base);
  return res.lastInsertRowId;
}

/** Lo pendiente de un cobrador, **en orden de inserción** (riesgo R5: nunca por timestamp). */
export async function pending(userId: string): Promise<QueueRow[]> {
  const db = await open();
  // Esquema que la app no entiende: la cola no se drena (no se podría confirmar ni descartar nada); sigue en disco intacta.
  if (isQueueBlocked()) return [];
  const rows = await db.getAllAsync<{
    id: number;
    user_id: string;
    kind: string;
    payload: string;
    idempotency_key: string | null;
    attempts: number;
    last_error: string | null;
    created_at: number;
  }>('SELECT * FROM queue WHERE user_id = ? ORDER BY id ASC', [userId]);
  const out: QueueRow[] = [];
  for (const r of rows) {
    // Ilegible = se entrega tal cual: `parseAction` la muestra como «no soportada» con su motivo. Nunca se borra.
    const payload = (await openSealed(r.payload)) ?? r.payload;
    out.push({
    id: r.id,
    userId: r.user_id,
    kind: r.kind as QueueKind,
    payload,
    idempotencyKey: r.idempotency_key,
    attempts: r.attempts,
    lastError: r.last_error,
    createdAt: r.created_at,
    });
  }
  return out;
}

/** Cuántas acciones esperan (alimenta el contador del `OfflineIndicator`). */
export async function pendingCount(userId: string): Promise<number> {
  const db = await open();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM queue WHERE user_id = ?', [userId]);
  return row?.n ?? 0;
}

/**
 * Reescribe el payload de una fila. Lo usa la cola para **persistir los ids** que genera al primer envío de un
 * ítem viejo (guardado sin id): si el envío se corta, el reintento reusa ESE id y no duplica.
 */
export async function updatePayload(id: number, payload: unknown): Promise<void> {
  const db = await open();
  guardQueueWrite();
  await db.runAsync('UPDATE queue SET payload = ? WHERE id = ?', [await sealQueue(payload), id]);
}

/** Valores sueltos que NO son caché (sobreviven al logout igual que la cola): mapas de ids locales→server. */
export async function getMeta(key: string): Promise<string | null> {
  const db = await open();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', [key]);
  return row?.value ?? null;
}
export async function setMeta(key: string, value: string): Promise<void> {
  const db = await open();
  await db.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', [key, value]);
}

/** Salió bien: recién ahí se borra de la cola. */
export async function dequeue(id: number): Promise<void> {
  const db = await open();
  guardQueueWrite();
  await db.runAsync('DELETE FROM queue WHERE id = ?', [id]);
}

/** Quita la marca de fallo, solo si sigue siendo la que se leyó (un envío en paralelo pudo anotar otra). */
export async function clearFailure(id: number, error: string): Promise<void> {
  const db = await open();
  guardQueueWrite();
  await db.runAsync('UPDATE queue SET attempts = 0, last_error = NULL WHERE id = ? AND last_error = ?', [id, error]);
}

/** Falló: se cuenta el intento y se guarda el motivo. **El ítem NO se borra jamás por fallar.** */
export async function markFailed(id: number, error: string): Promise<void> {
  const db = await open();
  guardQueueWrite();
  await db.runAsync('UPDATE queue SET attempts = attempts + 1, last_error = ? WHERE id = ?', [error, id]);
}

/**
 * Rechazado por el server: no se reintenta solo. Se marca con `REJECTED_ATTEMPTS` intentos —supera el
 * techo de la cola sin agregar una columna a la base del teléfono— y sigue a la vista con su motivo.
 * «Reintentar ahora» igual lo vuelve a mandar (`force`). **El ítem NO se borra.**
 */
export const REJECTED_ATTEMPTS = 99;
export async function markRejected(id: number, error: string): Promise<void> {
  const db = await open();
  guardQueueWrite();
  await db.runAsync('UPDATE queue SET attempts = ?, last_error = ? WHERE id = ?', [REJECTED_ATTEMPTS, error, id]);
}

/**
 * **Sólo para los tests.** No lo llama ningún código de producción (lo verifica `db-rules.test.ts`) y se niega a correr
 * fuera de jest: es el único `DELETE FROM queue` masivo que queda y no debe poder ejecutarse en un teléfono.
 */
export async function resetForTests(): Promise<void> {
  if (process.env.NODE_ENV !== 'test') throw new Error('resetForTests solo se usa en pruebas');
  const db = await open();
  await db.execAsync('DELETE FROM cache; DELETE FROM queue; DELETE FROM meta;');
  dbPromise = null;
  setSafeMode(null);
}

/**
 * Payloads **ya descifrados** de toda la cola (de todos los usuarios) para el verificador de datos locales (`db-verify.ts`).
 * Solo lectura. `null` = ilegible (sin llave o corrupto): se cuenta, nunca se borra.
 */
export async function queuePayloadsForVerification(): Promise<(string | null)[]> {
  const db = await open();
  const rows = await db.getAllAsync<{ payload: string }>('SELECT payload FROM queue');
  const out: (string | null)[] = [];
  for (const r of rows) out.push(await openSealed(r.payload));
  return out;
}
