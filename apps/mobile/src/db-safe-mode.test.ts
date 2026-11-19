/**
 * Modo seguro (F16 · P0-A): qué pasa con la cola cuando la base no se pudo migrar.
 *  · migración fallida con la base intacta en v3 → la cola SIGUE funcionando (el cobrador puede guardar un cobro);
 *  · base de una versión que la app no entiende → la cola no se toca ni se escribe nada.
 */
const mockSql: { query: string; args: unknown[] }[] = [];
const mockState: { userVersion: number; failTxn: boolean } = { userVersion: 0, failTxn: false };

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => {
    const db = {
      execAsync: jest.fn(async (q: string) => void mockSql.push({ query: q, args: [] })),
      runAsync: jest.fn(async (q: string, a: unknown[] = []) => {
        mockSql.push({ query: q, args: a });
        return { lastInsertRowId: 5, changes: 1 };
      }),
      getFirstAsync: jest.fn(async (q: string, a: unknown[] = []) => {
        mockSql.push({ query: q, args: a });
        if (/PRAGMA user_version/.test(q)) return { user_version: mockState.userVersion };
        if (/FROM meta WHERE key = \?/.test(q)) return a[0] === 'schema_version' ? { value: '3' } : null;
        return null;
      }),
      getAllAsync: jest.fn(async (q: string, a: unknown[] = []) => {
        mockSql.push({ query: q, args: a });
        return [];
      }),
      withTransactionAsync: jest.fn(async (fn: () => Promise<void>) => fn()),
      withExclusiveTransactionAsync: jest.fn(async (fn: (t: unknown) => Promise<void>) => {
        if (mockState.failTxn) throw new Error('boom');
        await fn(db);
      }),
      closeAsync: jest.fn(async () => undefined),
    };
    return db;
  }),
}));
jest.mock('./at-rest', () => ({
  getKey: jest.fn(async () => null),
  seal: jest.fn(async (s: string) => s),
  open: jest.fn(async (s: string) => s),
}));

import { enqueue, pending, resetForTests } from './db';
import { getSafeMode, isQueueBlocked, SafeModeError } from './safe-mode';

beforeEach(async () => {
  mockState.userVersion = 0;
  mockState.failTxn = false;
  await resetForTests();
  mockSql.length = 0;
});

const inserts = () => mockSql.filter((s) => s.query.includes('INSERT INTO queue'));

describe('migración fallida con la base intacta en v3', () => {
  it('entra en modo seguro pero la cola SIGUE funcionando: el cobro se guarda con las columnas de siempre', async () => {
    mockState.failTxn = true;
    await resetForTests(); // fuerza una nueva apertura con la migración fallando
    // `resetForTests` reabrió y limpió el estado; se vuelve a abrir en modo de fallo:
    mockState.failTxn = true;
    await enqueue({ userId: 'u1', kind: 'payment', payload: { a: 1 }, idempotencyKey: 'k-1' });
    expect(getSafeMode()).toBe('migration-failed');
    expect(isQueueBlocked()).toBe(false);
    const ins = inserts()[0]!;
    expect(ins.query).toBe('INSERT INTO queue (user_id, kind, payload, idempotency_key, created_at) VALUES (?, ?, ?, ?, ?)');
    expect(ins.query).not.toContain('op_id');
    expect(ins.args).toContain('k-1');
  });

  it('y se sigue leyendo la cola para drenarla', async () => {
    mockState.failTxn = true;
    await resetForTests();
    mockState.failTxn = true;
    await pending('u1');
    expect(mockSql.some((s) => /SELECT \* FROM queue WHERE user_id = \?/.test(s.query))).toBe(true);
  });
});

describe('base de una versión que esta app no entiende', () => {
  it('no se encola ni se drena nada y no se ejecuta ninguna escritura sobre la cola', async () => {
    mockState.userVersion = 99;
    await resetForTests();
    mockState.userVersion = 99;
    mockSql.length = 0;
    await expect(enqueue({ userId: 'u1', kind: 'payment', payload: { a: 1 } })).rejects.toBeInstanceOf(SafeModeError);
    expect(await pending('u1')).toEqual([]);
    expect(getSafeMode()).toBe('future-version');
    expect(isQueueBlocked()).toBe(true);
    expect(mockSql.some((s) => /^(INSERT INTO queue|UPDATE queue|DELETE FROM queue)/.test(s.query))).toBe(false);
  });
});
