import { describe, expect, it } from 'vitest';
import { createDefaultIngredients, createDemoState } from './demo';
import { freshIconOf, type FreshIcon } from './freshIcon';
import type { IngredientMap } from './types';

const ing: IngredientMap = {
  ...createDefaultIngredients(),
  c_1: { n: 'Малина', u: 'г', c: 'fresh' },
  c_2: { n: 'Апельсиновый биттер', u: 'мл', c: 'fresh' },
  c_3: { n: 'Лаймовый сироп', u: 'мл', c: 'fresh' },
  c_4: { n: 'Базилик', u: 'шт', c: 'fresh' },
  c_5: { n: 'Яблоко', u: 'шт', c: 'fresh' },
  c_6: { n: 'Белок', u: 'шт', c: 'fresh' },
  c_7: { n: 'Палочки корицы', u: 'шт', c: 'fresh' },
  c_8: { n: 'Тростниковый сахар', u: 'г', c: 'fresh' },
  c_9: { n: 'Грейпфрут', u: 'шт', c: 'fresh' },
  c_10: { n: 'Оливки', u: 'шт', c: 'fresh' },
  c_11: { n: 'Колотый лед', u: 'г', c: 'fresh' },
  c_12: { n: 'Капсулы Nespresso', u: 'шт', c: 'fresh' },
  c_13: { n: 'Консервированный ананас', u: 'г', c: 'fresh' },
};
const icon = (key: string, name = '') => freshIconOf({ ing }, { ing: key, name });

describe('freshIconOf', () => {
  it('встроенные ингредиенты — по ключу', () => {
    const cases: [string, FreshIcon][] = [
      ['lemon', 'lemon'], ['lime', 'lime'], ['orange', 'orange'], ['syrup', 'syrup'], ['mint', 'herb'], ['ice', 'ice'],
      ['sugar', 'sugar'], ['egg', 'egg'], ['berries', 'berry'], ['pineapple', 'pineapple'], ['cinnamon', 'spice'], ['espresso', 'capsule'], ['apple', 'fruit'],
    ];
    for (const [k, want] of cases) expect(icon(k), k).toBe(want);
  });

  it('свои ингредиенты — по названию, конкретное раньше общего', () => {
    expect(icon('c_1')).toBe('berry');
    expect(icon('c_2')).toBe('bitters');
    expect(icon('c_3')).toBe('syrup');
    expect(icon('c_4')).toBe('herb');
    expect(icon('c_5')).toBe('fruit');
    expect(icon('c_6')).toBe('egg');
    expect(icon('c_7')).toBe('spice');
    expect(icon('c_8')).toBe('sugar');
    expect(icon('c_9')).toBe('orange');
    expect(icon('c_11')).toBe('ice');
    expect(icon('c_12')).toBe('capsule');
    expect(icon('c_13')).toBe('pineapple');
  });

  it('иначе — по названию позиции, ничего не подошло — банка', () => {
    expect(icon('cream', 'Клубника замороженная')).toBe('berry');
    expect(icon('c_10', 'Оливки Kalamata')).toBe('jar');
    expect(icon('cream', 'Сливки 33%')).toBe('jar');
    expect(icon('unknown_key', '')).toBe('jar');
  });

  it('мёд, соль и лёд — по границам слова', () => {
    expect(icon('cream', 'Мед липовый')).toBe('syrup');
    expect(icon('cream', 'Мёд')).toBe('syrup');
    expect(icon('cream', 'Медовый сироп')).toBe('syrup');
    expect(icon('cream', 'Морская соль')).toBe('spice');
    expect(icon('cream', 'Фасоль')).toBe('jar');
    expect(icon('cream', 'Медведь')).toBe('jar');
    expect(icon('cream', 'Комедовый')).toBe('jar');
    expect(icon('cream', 'Лед, кубики')).toBe('ice');
    expect(icon('cream', 'Лед-кубики')).toBe('ice');
    expect(icon('cream', 'Леденцы')).toBe('jar');
  });

  it('в демо в разделе «Фрукты, сиропы и прочее» есть все виды, кроме биттера', () => {
    const d = createDemoState();
    const kinds = new Set(d.stock.filter((s) => d.ing[s.ing]?.c === 'fresh').map((s) => freshIconOf(d, s)));
    for (const k of ['lemon', 'lime', 'orange', 'berry', 'fruit', 'pineapple', 'capsule', 'syrup', 'sugar', 'ice', 'egg', 'herb', 'spice', 'jar'] as FreshIcon[]) {
      expect(kinds.has(k), k).toBe(true);
    }
  });
});
