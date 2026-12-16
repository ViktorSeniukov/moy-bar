import { describe, expect, it } from 'vitest';
import { createDemoState } from './demo';
import { glassOf, guestStock } from './glass';

describe('бокалы гостя', () => {
  const st = createDemoState();
  const g = (ing: string) => glassOf(st, { ing });

  it('вино и просекко — винный бокал', () => {
    expect(g('wine_red')).toBe('wine');
    expect(g('prosecco')).toBe('wine');
  });

  it('водка, текила, егермейстер — стопка; остальной алкоголь — рокс', () => {
    expect(g('vodka')).toBe('shot');
    expect(g('tequila')).toBe('shot');
    expect(g('jager')).toBe('shot');
    expect(g('whisky')).toBe('rocks');
    expect(g('gin')).toBe('rocks');
    expect(g('campari')).toBe('rocks');
    expect(g('angostura')).toBe('rocks');
  });

  it('миксеры и соки — хайбол; фрукты и сиропы не показываем', () => {
    expect(g('tonic')).toBe('highball');
    expect(g('cranberry')).toBe('highball');
    expect(g('lime')).toBeNull();
    expect(g('syrup')).toBeNull();
  });

  it('свой крепкий ингредиент — рокс, неизвестный — не показываем', () => {
    const s = { ...st, ing: { ...st.ing, c_rak: { n: 'Ракия', u: 'мл' as const, c: 'strong' as const } } };
    expect(glassOf(s, { ing: 'c_rak' })).toBe('rocks');
    expect(glassOf(s, { ing: 'nope' })).toBeNull();
  });

  it('склад гостя: без закончившегося и без фруктов и сиропов', () => {
    const list = guestStock(st);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((x) => x.amt > 0)).toBe(true);
    expect(list.some((x) => x.ing === 'aperol')).toBe(false);
    expect(list.some((x) => x.ing === 'lime' || x.ing === 'syrup')).toBe(false);
    expect(list.some((x) => x.ing === 'tonic')).toBe(true);
  });
});
