/** V-A5 · el verificador reporta fotos faltantes, huérfanas y filas ilegibles, sin borrar ni mover nada y sin PII en el reporte. */
jest.mock('expo-file-system/legacy', () => ({ documentDirectory: 'file:///data/files/', getInfoAsync: jest.fn(), readDirectoryAsync: jest.fn() }));
jest.mock('./at-rest', () => ({ getKey: jest.fn(async () => new Uint8Array(32)) }));
jest.mock('./db', () => ({ queuePayloadsForVerification: jest.fn(async () => []) }));

import { verifyLocalData, type VerifyDeps } from './db-verify';

const DIR = 'file:///data/files/queue-photos/';
function deps(over: Partial<VerifyDeps>): VerifyDeps {
  return {
    payloads: async () => [],
    fileExists: async () => true,
    listPhotoFiles: async () => [],
    photoDir: () => DIR,
    hasKey: async () => true,
    ...over,
  };
}

describe('verifyLocalData', () => {
  it('todo en su lugar: cero faltantes, cero huérfanas', async () => {
    const r = await verifyLocalData(
      deps({
        payloads: async () => [JSON.stringify({ kind: 'payment', photo: { uri: `${DIR}a.jpg` } }), JSON.stringify({ kind: 'visit', photo: { uri: `${DIR}b.jpg` } })],
        listPhotoFiles: async () => [`${DIR}a.jpg`, `${DIR}b.jpg`],
      }),
    );
    expect(r).toEqual({ queueRows: 2, unreadable: 0, referenced: 2, missing: 0, orphans: 0, keyPresent: true });
  });

  it('una foto referenciada que ya no existe se cuenta como faltante; una foto sin fila, como huérfana', async () => {
    const r = await verifyLocalData(
      deps({
        payloads: async () => [JSON.stringify({ photo: { uri: `${DIR}a.jpg` } })],
        fileExists: async () => false,
        listPhotoFiles: async () => [`${DIR}a.jpg`, `${DIR}sobrante.jpg`],
      }),
    );
    expect(r).toMatchObject({ referenced: 1, missing: 1, orphans: 1 });
  });

  it('filas ilegibles (sin llave / corruptas) se cuentan y NO se tocan; sin llave se reporta', async () => {
    const r = await verifyLocalData(deps({ payloads: async () => [null, 'no-es-json', '{"ok":1}'], hasKey: async () => false }));
    expect(r).toMatchObject({ queueRows: 3, unreadable: 2, keyPresent: false });
  });

  it('con filas ilegibles NO se afirma que haya huérfanas (null): si se perdió la llave, todas las fotos parecerían huérfanas y borrarlas destruiría evidencia', async () => {
    const r = await verifyLocalData(deps({ payloads: async () => [null], listPhotoFiles: async () => [`${DIR}a.jpg`, `${DIR}b.jpg`] }));
    expect(r.orphans).toBeNull();
  });

  it('encuentra rutas anidadas (uploaded, listas) y el reporte lleva solo números', async () => {
    const r = await verifyLocalData(deps({ payloads: async () => [JSON.stringify({ items: [{ photo: { uri: `${DIR}x.jpg` } }], nota: 'Ana Pérez 70012345' })] }));
    expect(r.referenced).toBe(1);
    expect(Object.values(r).every((v) => typeof v === 'number' || typeof v === 'boolean' || v === null)).toBe(true);
    expect(JSON.stringify(r)).not.toContain('Ana');
  });

  it('sin carpeta de fotos (null) no inventa huérfanas', async () => {
    const r = await verifyLocalData(deps({ listPhotoFiles: async () => null }));
    expect(r.orphans).toBe(0);
  });
});
