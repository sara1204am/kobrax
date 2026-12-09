import { fileSizeOf } from './file-size';

describe('fileSizeOf', () => {
  it('devuelve el tamaño cuando existe', () => {
    expect(fileSizeOf({ exists: true, size: 12 }, 't')).toBe(12);
  });
  it('null si no existe, sin avisar', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(fileSizeOf({ exists: false }, 't')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
  it('avisa y devuelve null si existe sin tamaño', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(fileSizeOf({ exists: true }, 't')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});
