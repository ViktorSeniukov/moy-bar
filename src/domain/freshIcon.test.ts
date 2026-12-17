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
  it('built-in ingredients by key', () => {
    const cases: [string, FreshIcon][] = [
      ['lemon', 'lemon'], ['lime', 'lime'], ['orange', 'orange'], ['syrup', 'syrup'], ['mint', 'herb'], ['ice', 'ice'],
      ['sugar', 'sugar'], ['egg', 'egg'], ['berries', 'berry'], ['pineapple', 'pineapple'], ['cinnamon', 'spice'], ['espresso', 'capsule'], ['apple', 'fruit'],
    ];
    for (const [k, want] of cases) expect(icon(k), k).toBe(want);
  });

  it('custom ingredients by name, specific before general', () => {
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

  it('falls back to the item name, then to a jar', () => {
    expect(icon('cream', 'Клубника замороженная')).toBe('berry');
    expect(icon('c_10', 'Оливки Kalamata')).toBe('jar');
    expect(icon('cream', 'Сливки 33%')).toBe('jar');
    expect(icon('unknown_key', '')).toBe('jar');
  });

  it('every icon kind except bitters is present in the demo fresh section', () => {
    const d = createDemoState();
    const kinds = new Set(d.stock.filter((s) => d.ing[s.ing]?.c === 'fresh').map((s) => freshIconOf(d, s)));
    for (const k of ['lemon', 'lime', 'orange', 'berry', 'fruit', 'pineapple', 'capsule', 'syrup', 'sugar', 'ice', 'egg', 'herb', 'spice', 'jar'] as FreshIcon[]) {
      expect(kinds.has(k), k).toBe(true);
    }
  });
});
