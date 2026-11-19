/**
 * Reglas de repo de la base local (F16 · P0-A, V-A11). Son pruebas de **búsqueda estática**: fallan si alguien reintroduce un
 * camino que descarte la cola, sube la versión del esquema sin migración o filtra herramientas de prueba a la app.
 */
import fs from 'fs';
import path from 'path';
import { BASELINE_VERSION, LATEST_VERSION, MIGRATIONS } from './db-migrations';
import { SCHEMA_VERSION } from './db';

const ROOT = path.join(__dirname, '..');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'android' || e.name === 'ios' || e.name === '.expo') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js)$/.test(e.name)) out.push(p);
  }
  return out;
}
const norm = (s: string) => s.replace(/\r\n/g, '\n');
const isTestFile = (p: string) => /\.test\.(ts|tsx|js)$/.test(p) || p.includes(`${path.sep}__testing__${path.sep}`);
const productionFiles = () => [...walk(path.join(ROOT, 'src')), ...walk(path.join(ROOT, 'app'))].filter((p) => !isTestFile(p));
const rel = (p: string) => path.relative(ROOT, p).split(path.sep).join('/');

describe('versión de esquema y migraciones', () => {
  it('SCHEMA_VERSION es la de la última migración: no se puede subir a mano sin migración', () => {
    expect(SCHEMA_VERSION).toBe(LATEST_VERSION);
    const src = norm(fs.readFileSync(path.join(ROOT, 'src/db.ts'), 'utf8'));
    expect(src).toMatch(/export const SCHEMA_VERSION = LATEST_VERSION;/);
  });

  it('las migraciones son 4, 5, 6… sin huecos ni repetidos', () => {
    const versions = MIGRATIONS.map((m) => m.version);
    expect(versions).toEqual(versions.map((_, i) => BASELINE_VERSION + 1 + i));
  });

  it('cada migración registrada tiene su prueba declarada aquí (agregar una migración obliga a actualizar esta lista y a escribir su prueba)', () => {
    // Si esto falla: se agregó una migración. Escribe su prueba en db-migrations.test.ts (con una base v(N-1) real) y súmala aquí.
    expect(MIGRATIONS.map((m) => m.name)).toEqual(['outbox-columns']);
  });
});

describe('ningún camino de producción descarta la cola', () => {
  const FORBIDDEN = /DELETE\s+FROM\s+(queue|meta)\b|DROP\s+TABLE\s+(IF\s+EXISTS\s+)?(queue|meta)\b|DELETE\s+FROM\s+queue/i;

  it('`DELETE FROM queue/meta` y `DROP TABLE` solo aparecen en dequeue() y en resetForTests() de db.ts', () => {
    const hits: string[] = [];
    for (const f of productionFiles()) {
      const lines = norm(fs.readFileSync(f, 'utf8')).split('\n');
      lines.forEach((line, i) => {
        if (!FORBIDDEN.test(line)) return;
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // comentarios
        hits.push(`${rel(f)}:${i + 1}:${line.trim()}`);
      });
    }
    const allowed = [
      "await db.runAsync('DELETE FROM queue WHERE id = ?', [id]);", // dequeue(): salió bien
      "await db.execAsync('DELETE FROM cache; DELETE FROM queue; DELETE FROM meta;');", // resetForTests(): solo jest
    ];
    const unexpected = hits.filter((h) => !h.startsWith('src/db.ts:') || !allowed.some((a) => h.endsWith(a)));
    expect(unexpected).toEqual([]);
    expect(hits).toHaveLength(allowed.length);
  });

  it('resetForTests se niega a correr fuera de jest y ningún código de producción lo importa', () => {
    const db = norm(fs.readFileSync(path.join(ROOT, 'src/db.ts'), 'utf8'));
    expect(db).toMatch(/export async function resetForTests\(\)[^{]*\{\s*if \(process\.env\.NODE_ENV !== 'test'\) throw/);
    const users = productionFiles().filter((f) => rel(f) !== 'src/db.ts' && /\bresetForTests\b/.test(fs.readFileSync(f, 'utf8')));
    expect(users.map(rel)).toEqual([]);
  });

  it('el adaptador de SQLite de pruebas (node:sqlite) no entra en la app', () => {
    const importsTesting = /(from\s+|require\()\s*['"][^'"]*(__testing__|node:sqlite)[^'"]*['"]/;
    const users = productionFiles().filter((f) => importsTesting.test(fs.readFileSync(f, 'utf8')));
    expect(users.map(rel)).toEqual([]);
  });

  it('en el migrador, la única sentencia que borra algo es el caché de un esquema de desarrollo viejo', () => {
    const src = norm(fs.readFileSync(path.join(ROOT, 'src/db-migrations.ts'), 'utf8'));
    const deletes = [...src.matchAll(/DELETE FROM (\w+)/g)].map((m) => m[1]);
    expect(deletes.every((t) => t === 'cache')).toBe(true);
  });
});
