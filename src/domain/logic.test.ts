import { describe, expect, it } from 'vitest';
import { createDemoState, createWipedState } from './demo';
import {
  applyDeltas, buyRecommendations, have, ingredientOf, isValidBarState, lowStock, missing, normalizeBarState,
  parseBarState, recipeDeductions, revertDeltas, sortRecipesForList, statsLast30, stockLevel, drinkLogText,
} from './logic';
import type { BarState, Recipe, StockItem } from './types';

const item = (id: string, ing: string, amt: number, size = 700): StockItem => ({ id, name: id, ing, amt, size });

function base(stock: StockItem[], rec: Recipe[] = []): BarState {
  const d = createDemoState();
  return { ...d, stock, rec, log: [] };
}

const negroni: Recipe = {
  id: 'r1', name: 'Негрони', kind: 'Коктейль', how: '',
  items: [{ i: 'gin', a: 30, o: false }, { i: 'campari', a: 30, o: false }, { i: 'orange', a: 0.25, o: true }],
};

describe('have / ingredientOf', () => {
  it('sums all bottles of an ingredient', () => {
    expect(have(base([item('a', 'gin', 100), item('b', 'gin', 50), item('c', 'vodka', 5)]), 'gin')).toBe(150);
  });
  it('falls back for unknown keys', () => {
    expect(ingredientOf(base([]), 'zzz')).toEqual({ n: 'zzz', u: 'мл', c: 'fresh' });
  });
});

describe('missing', () => {
  it('ignores optional items', () => {
    const s = base([item('g', 'gin', 30), item('c', 'campari', 30)]);
    expect(missing(s, negroni)).toEqual([]);
  });
  it('respects multiplier', () => {
    const s = base([item('g', 'gin', 50), item('c', 'campari', 100)]);
    expect(missing(s, negroni, 1)).toEqual([]);
    expect(missing(s, negroni, 2)).toEqual(['gin']);
  });
  it('returns unique keys', () => {
    const r: Recipe = { ...negroni, items: [{ i: 'gin', a: 30, o: false }, { i: 'gin', a: 10, o: false }] };
    expect(missing(base([]), r)).toEqual(['gin']);
  });
});

describe('recipeDeductions', () => {
  it('takes from the smallest bottle first, skipping empty ones', () => {
    const s = base([item('big', 'gin', 450), item('small', 'gin', 20), item('empty', 'gin', 0), item('c', 'campari', 400)]);
    expect(recipeDeductions(s, negroni, 2)).toEqual([
      { id: 'small', d: -20 }, { id: 'big', d: -40 }, { id: 'c', d: -60 },
    ]);
  });
  it('takes from the picked bottle first', () => {
    const s = base([item('beluga', 'gin', 300), item('cheap', 'gin', 100), item('c', 'campari', 400)]);
    expect(recipeDeductions(s, negroni, 1, { gin: 'beluga' })).toEqual([{ id: 'beluga', d: -30 }, { id: 'c', d: -30 }]);
  });
  it('tops up from other bottles when the picked one runs short', () => {
    const s = base([item('beluga', 'gin', 20), item('cheap', 'gin', 100), item('c', 'campari', 400)]);
    expect(recipeDeductions(s, negroni, 1, { gin: 'beluga' })).toEqual([
      { id: 'beluga', d: -20 }, { id: 'cheap', d: -10 }, { id: 'c', d: -30 },
    ]);
  });
  it('ignores an unknown or empty pick', () => {
    const s = base([item('a', 'gin', 300), item('b', 'gin', 100), item('e', 'gin', 0), item('c', 'campari', 400)]);
    expect(recipeDeductions(s, negroni, 1, { gin: 'e' })[0]).toEqual({ id: 'b', d: -30 });
    expect(recipeDeductions(s, negroni, 1, { gin: 'nope' })[0]).toEqual({ id: 'b', d: -30 });
  });
  it('does not overdraw a bottle when an ingredient repeats', () => {
    const r: Recipe = { ...negroni, items: [{ i: 'gin', a: 30, o: false }, { i: 'gin', a: 30, o: false }] };
    const s = base([item('a', 'gin', 40), item('b', 'gin', 100)]);
    expect(recipeDeductions(s, r, 1)).toEqual([{ id: 'a', d: -30 }, { id: 'a', d: -10 }, { id: 'b', d: -20 }]);
  });
});

describe('applyDeltas / revertDeltas', () => {
  it('clamps at 0 and reports actual deltas', () => {
    const stock = [item('a', 'gin', 30), item('b', 'lime', 1, 0)];
    const { stock: next, applied } = applyDeltas(stock, [{ id: 'a', d: -50 }, { id: 'b', d: 0.1234 }, { id: 'x', d: 5 }]);
    expect(next.map((s) => s.amt)).toEqual([0, 1.123]);
    expect(applied).toEqual([{ id: 'a', d: -30 }, { id: 'b', d: 0.123 }]);
    expect(stock[0].amt).toBe(30); // immutable
  });
  it('skips no-op changes', () => {
    expect(applyDeltas([item('a', 'gin', 0)], [{ id: 'a', d: -5 }]).applied).toEqual([]);
  });
  it('reverts', () => {
    expect(revertDeltas([item('a', 'gin', 0)], [{ id: 'a', d: -30 }])[0].amt).toBe(30);
  });
});

describe('stock levels', () => {
  it('classifies', () => {
    expect(stockLevel(item('a', 'gin', 0))).toBe('out');
    expect(stockLevel(item('a', 'gin', 100))).toBe('low');
    expect(stockLevel(item('a', 'gin', 140))).toBe('ok');
    expect(stockLevel(item('a', 'lime', 1, 0))).toBe('ok');
  });
  it('lowStock on demo: Aperol (0) and Baileys (120/700)', () => {
    expect(lowStock(createDemoState()).map((s) => s.name).sort()).toEqual(['Aperol', 'Baileys']);
  });
});

describe('buyRecommendations (demo)', () => {
  const recs = buyRecommendations(createDemoState());
  it('tequila unlocks Маргарита and brings Палома closer', () => {
    const t = recs.find((r) => r.ing === 'tequila')!;
    expect(t.unlocks).toContain('Маргарита');
    expect(t.near).toContainEqual({ name: 'Палома', others: ['grapefruit'] });
  });
  it('is sorted by unlocks then near', () => {
    for (let i = 1; i < recs.length; i++) {
      const a = recs[i - 1], b = recs[i];
      expect(a.unlocks.length > b.unlocks.length || (a.unlocks.length === b.unlocks.length && a.near.length >= b.near.length)).toBe(true);
    }
  });
});

describe('sortRecipesForList', () => {
  it('orders by missing count then name', () => {
    const s = createDemoState();
    const list = sortRecipesForList(s, s.rec);
    expect(list[0].miss).toBe(0);
    for (let i = 1; i < list.length; i++) expect(list[i].miss).toBeGreaterThanOrEqual(list[i - 1].miss);
  });
});

describe('statsLast30', () => {
  it('counts made, strong ml and favorite', () => {
    const now = 1_000 * 864e5;
    const s = base([item('g', 'gin', 100), item('c', 'campari', 100), item('l', 'lime', 1, 0)]);
    s.log = [
      { id: '1', t: now - 1000, k: 'mk', txt: 'Приготовил: Негрони ×2', ch: [{ id: 'g', d: -60 }, { id: 'c', d: -60 }] },
      { id: '2', t: now - 2000, k: 'mk', txt: 'Приготовил: Негрони', ch: [{ id: 'g', d: -30 }] },
      { id: '3', t: now - 3000, k: 'mk', txt: 'Приготовил: Дайкири', ch: [{ id: 'l', d: -1 }] },
      { id: '4', t: now - 4000, k: 'mk', txt: 'Приготовил: Дайкири', ch: [], u: 1 },
      { id: '5', t: now - 5000, k: 'use', txt: 'Выпил 50 мл: g', ch: [{ id: 'g', d: -50 }] },
      { id: '6', t: now - 31 * 864e5, k: 'mk', txt: 'Приготовил: Дайкири', ch: [{ id: 'g', d: -500 }] },
      { id: '7', t: now - 6000, k: 'buy', txt: 'Купил', ch: [{ id: 'g', d: 700 }] },
    ];
    expect(statsLast30(s, now)).toEqual({ made: 3, strongMl: 140, favorite: ['Негрони', 2] });
  });
  it('no favorite when nothing made', () => {
    expect(statsLast30(base([]), Date.now())).toEqual({ made: 0, strongMl: 0 });
  });
});

describe('import validation', () => {
  it('accepts v1 objects and fills shop/log', () => {
    const n = normalizeBarState({ stock: [], rec: [], ing: {} });
    expect(n).toEqual({ v: 1, stock: [], rec: [], ing: {}, shop: [], log: [] });
  });
  it('rejects bad data', () => {
    expect(isValidBarState(null)).toBe(false);
    expect(isValidBarState({ stock: [], rec: {}, ing: {} })).toBe(false);
    expect(isValidBarState({ stock: [], rec: [], ing: null })).toBe(false);
    expect(parseBarState('not json')).toBeNull();
    expect(parseBarState('[1]')).toBeNull();
    expect(parseBarState(JSON.stringify(createDemoState()))).not.toBeNull();
  });
});

describe('demo / wipe / texts', () => {
  it('wiped state keeps recipes and dictionary', () => {
    const w = createWipedState();
    expect(w.stock).toEqual([]);
    expect(w.rec.length).toBe(createDemoState().rec.length);
    expect(w.ing.gin.n).toBe('Джин');
    expect(w.log.map((e) => e.txt)).toEqual(['Склад очищен']);
  });
  it('use text', () => {
    const s = createDemoState();
    const g = s.stock.find((x) => x.ing === 'gin')!;
    expect(drinkLogText(s, g, 50)).toBe('Выпил 50 мл: Bombay Sapphire');
    expect(drinkLogText(s, g, 9999)).toBe('Выпил 450 мл: Bombay Sapphire');
  });
});
