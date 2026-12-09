import { displayBehavior } from './notification-behavior';

describe('displayBehavior', () => {
  it('un aviso ajeno no se muestra ni en banner ni en la lista', () => {
    const b = displayBehavior(false);
    expect(b.shouldShowBanner).toBe(false);
    expect(b.shouldShowList).toBe(false);
    expect('shouldShowAlert' in b).toBe(false);
  });
  it('un aviso propio se muestra en ambos', () => {
    const b = displayBehavior(true);
    expect(b.shouldShowBanner && b.shouldShowList).toBe(true);
  });
});
