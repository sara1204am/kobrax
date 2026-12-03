/** V-A12 (parte unitaria): las reglas excluyen todos los dominios en `cloud-backup` Y `device-transfer`, y el plugin no pisa nada ajeno. */
const plugin = require('./with-backup-rules');
const { buildDataExtractionRules, buildFullBackupContent, resolveWrite, applyManifestAttributes, MARKER, DOMAINS, DEVICE_DOMAINS } = plugin;

describe('with-backup-rules', () => {
  it('data_extraction_rules excluye todos los dominios en cloud-backup y en device-transfer', () => {
    const xml = buildDataExtractionRules();
    const cloud = /<cloud-backup>([\s\S]*?)<\/cloud-backup>/.exec(xml)[1];
    const transfer = /<device-transfer>([\s\S]*?)<\/device-transfer>/.exec(xml)[1];
    for (const d of [...DOMAINS, ...DEVICE_DOMAINS]) {
      expect(cloud).toContain(`<exclude domain="${d}" path="." />`);
      expect(transfer).toContain(`<exclude domain="${d}" path="." />`);
    }
    expect(xml).not.toContain('<include');
  });

  // El lint de release no conoce los dominios `device_*` que Android sí documenta: sin esto la compilación de release falla.
  it('data_extraction_rules silencia solo esa comprobación de lint, sin quitar exclusiones', () => {
    expect(buildDataExtractionRules()).toContain(
      '<data-extraction-rules xmlns:tools="http://schemas.android.com/tools" tools:ignore="FullBackupContent">',
    );
  });

  it('full_backup_content (Android ≤ 11) excluye todos los dominios', () => {
    const xml = buildFullBackupContent();
    for (const d of DOMAINS) expect(xml).toContain(`<exclude domain="${d}" path="." />`);
    expect(xml).not.toContain('device_'); // el formato antiguo no los define
    expect(xml).not.toContain('<include');
  });

  it('cubre la base, sus archivos auxiliares, las fotos y SecureStore por dominio (file/database/sharedpref)', () => {
    expect(DOMAINS).toEqual(expect.arrayContaining(['file', 'database', 'sharedpref']));
  });

  it('el manifiesto referencia ambos recursos y no toca allowBackup', () => {
    const app = applyManifestAttributes({ $: { 'android:allowBackup': 'true' } });
    expect(app.$['android:dataExtractionRules']).toBe('@xml/data_extraction_rules');
    expect(app.$['android:fullBackupContent']).toBe('@xml/full_backup_content');
    expect(app.$['android:allowBackup']).toBe('true');
  });

  it('es idempotente y no pisa un atributo que apunta a otro recurso', () => {
    const once = applyManifestAttributes({ $: {} });
    expect(() => applyManifestAttributes(once)).not.toThrow();
    expect(() => applyManifestAttributes({ $: { 'android:fullBackupContent': '@xml/otro' } })).toThrow(/no se sobrescribe/);
  });

  it('reescribe su propio XML pero no uno ajeno', () => {
    const gen = buildDataExtractionRules();
    expect(resolveWrite(null, gen, 'x')).toBe(gen);
    expect(resolveWrite(`${MARKER}\n<viejo/>`, gen, 'x')).toBe(gen);
    expect(() => resolveWrite('<data-extraction-rules/>', gen, 'x')).toThrow(/no lo generó este plugin/);
  });
});
