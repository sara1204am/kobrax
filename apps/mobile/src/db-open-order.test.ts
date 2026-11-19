/**
 * V-A9 (parte lógica): la migración corre **una sola vez y antes de cualquier otra consulta**, aunque la hidratación, las
 * pantallas y la cola pidan la base a la vez al arrancar. Así no hay dos transacciones peleando por la conexión (el deadlock
 * de `db.ts:276-283`): mientras migra, todas esperan la misma apertura. La concurrencia real con el motor nativo se prueba
 * en el teléfono (V-A7/V-A8).
 */
const mockLog: string[] = [];
let mockOpens = 0;

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => {
    mockOpens += 1;
    const db = {
      execAsync: jest.fn(async (q: string) => void mockLog.push(q.replace(/\s+/g, ' ').trim().slice(0, 60))),
      runAsync: jest.fn(async (q: string) => {
        mockLog.push(q.replace(/\s+/g, ' ').trim().slice(0, 60));
        return { lastInsertRowId: 1, changes: 1 };
      }),
      getFirstAsync: jest.fn(async (q: string) => {
        mockLog.push(q.replace(/\s+/g, ' ').trim().slice(0, 60));
        return null;
      }),
      getAllAsync: jest.fn(async (q: string) => {
        mockLog.push(q.replace(/\s+/g, ' ').trim().slice(0, 60));
        return [];
      }),
      withTransactionAsync: jest.fn(async (fn: () => Promise<void>) => fn()),
      withExclusiveTransactionAsync: jest.fn(async (fn: (t: unknown) => Promise<void>) => {
        mockLog.push('BEGIN EXCLUSIVE');
        await fn(db);
        mockLog.push('COMMIT');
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

import { enqueue, getMany, pending, pendingCount, putAll } from './db';

it('cinco consumidores a la vez: una sola apertura y la migración completa va antes de cualquier consulta de ellos', async () => {
  await Promise.all([
    putAll('client', [{ id: 'c1' }]),
    getMany('client'),
    pending('u1'),
    pendingCount('u1'),
    enqueue({ userId: 'u1', kind: 'payment', payload: { a: 1 } }),
  ]);
  expect(mockOpens).toBe(1);
  const commit = mockLog.indexOf('COMMIT');
  expect(commit).toBeGreaterThan(0);
  const firstConsumer = mockLog.findIndex((q) => /^INSERT OR REPLACE INTO cache|^SELECT json FROM cache|^SELECT \* FROM queue|^SELECT COUNT\(\*\) AS n FROM queue WHERE user_id|^INSERT INTO queue/.test(q));
  expect(firstConsumer).toBeGreaterThan(commit);
  // y todo lo de la migración quedó dentro de la transacción exclusiva
  const begin = mockLog.indexOf('BEGIN EXCLUSIVE');
  expect(mockLog.slice(begin, commit).some((q) => q.startsWith('ALTER TABLE queue ADD COLUMN op_id'))).toBe(true);
});
