import { describe, expect, it } from 'vitest';
import { createDemoState, createWipedState } from './demo';
import {
  applyDeltas, buyRecommendations, have, ingredientOf, isValidBarState, lowStock, missing, normalizeBarState,
  parseBarState, recipeDeductions, revertDeltas, sortRecipesForList, statsLast30, stockLevel, drinkLogText,
} from './logic';
import { DEFAULT_INGREDIENTS } from './seed';
import type { BarState, Recipe, StockItem } from './types';
import { WINE_KINDS } from './wine';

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
      { id: '8', t: now - 7000, k: 'del', txt: 'Удалено: Негрони', ch: [{ id: 'g', d: -100 }] },
      { id: '9', t: now - 8000, k: 'del', txt: 'Склад очищен', ch: [] },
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
    expect(n).toMatchObject({ v: 1, stock: [], rec: [], shop: [], log: [] });
    expect(Object.keys(n!.ing).sort()).toEqual([...WINE_KINDS].sort());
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

describe('импорт журнала: тип записи', () => {
  it('принимает del и незнакомый тип как есть, старые ed не переписывает', () => {
    const log = [
      { id: 'a', t: 1, k: 'del', txt: 'Склад очищен', ch: [] },
      { id: 'b', t: 2, k: 'ed', txt: 'Удалено: X', ch: [] },
      { id: 'c', t: 3, k: 'zzz', txt: 'из будущего', ch: [] },
    ];
    const n = parseBarState(JSON.stringify({ stock: [], rec: [], ing: {}, log }))!;
    expect(n.log).toEqual(log);
  });
});

describe('normalizeBarState: автор записи журнала (by)', () => {
  const withLog = (log: unknown[]) => ({ stock: [], rec: [], ing: {}, log });
  it('keeps valid by and old entries without it', () => {
    const n = normalizeBarState(withLog([
      { id: 'a', t: 1, k: 'buy', txt: 'x', ch: [], by: 'Виктор' },
      { id: 'b', t: 2, k: 'ed', txt: 'y', ch: [] },
    ]))!;
    expect(n.log[0].by).toBe('Виктор');
    expect('by' in n.log[1]).toBe(false);
    expect(n.log[1]).toEqual({ id: 'b', t: 2, k: 'ed', txt: 'y', ch: [] });
  });
  it('drops garbage by but keeps the entry and the state', () => {
    const json = JSON.stringify(withLog([
      { id: 'a', t: 1, k: 'buy', txt: 'x', ch: [], by: 42 },
      { id: 'b', t: 1, k: 'buy', txt: 'x', ch: [], by: '   ' },
      { id: 'c', t: 1, k: 'buy', txt: 'x', ch: [], by: null },
      { id: 'd', t: 1, k: 'buy', txt: 'x', ch: [], by: { n: 1 } },
      { id: 'e', t: 1, k: 'buy', txt: 'x', ch: [], by: '  Аня ' + 'я'.repeat(100) },
    ]));
    const n = parseBarState(json)!;
    expect(n).not.toBeNull();
    expect(n.log).toHaveLength(5);
    for (const e of n.log.slice(0, 4)) expect('by' in e).toBe(false);
    expect(n.log[4].by).toBe(('Аня ' + 'я'.repeat(100)).slice(0, 60));
    expect(normalizeBarState(JSON.parse(JSON.stringify(n)))).toEqual(n);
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

describe('normalizeBarState: миграция «Вино»', () => {
  /** Старый v1-экспорт: без вин, просекко в ликёрах. */
  const oldV1 = () => ({
    v: 1,
    ing: {
      gin: { n: 'Джин', u: 'мл', c: 'strong' },
      prosecco: { n: 'Моё просекко', u: 'мл', c: 'liq' },
      wine_red: { n: 'Красное (моё)', u: 'мл', c: 'mix' },
    },
    stock: [{ id: 'a', name: 'Bombay', ing: 'gin', amt: 100, size: 700 }],
    rec: [],
    shop: ['gin'],
    log: [],
  });

  it('adds missing built-in wines without overwriting user entries', () => {
    const n = normalizeBarState(oldV1())!;
    for (const k of WINE_KINDS) expect(n.ing[k]).toBeDefined();
    const [wn, wu, wc] = DEFAULT_INGREDIENTS.wine_white;
    expect(n.ing.wine_white).toEqual({ n: wn, u: wu, c: wc });
    expect(n.ing.wine_red).toEqual({ n: 'Красное (моё)', u: 'мл', c: 'mix' });
    expect(n.ing.gin).toEqual({ n: 'Джин', u: 'мл', c: 'strong' });
    expect(n.stock).toEqual(oldV1().stock);
    expect(n.shop).toEqual(['gin']);
  });

  it('moves prosecco from liq to wine keeping its name', () => {
    expect(normalizeBarState(oldV1())!.ing.prosecco).toEqual({ n: 'Моё просекко', u: 'мл', c: 'wine' });
  });

  it('does not touch prosecco in other user categories', () => {
    const x = oldV1();
    x.ing.prosecco.c = 'mix';
    expect(normalizeBarState(x)!.ing.prosecco.c).toBe('mix');
  });

  it('is idempotent and does not mutate input', () => {
    const x = {
      ...oldV1(),
      stock: [{ id: 'w', name: 'Вино', ing: 'wine_red', amt: 750, size: 750, wine: { year: '2020', grape: '  Мерло ', body: 9 } }],
    };
    const snap = JSON.parse(JSON.stringify(x));
    const once = normalizeBarState(x)!;
    expect(x).toEqual(snap);
    const twice = normalizeBarState(once)!;
    expect(twice).toEqual(once);
    expect(normalizeBarState(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });

  it('cleans garbage wine fields and drops empty ones', () => {
    const x = {
      ...oldV1(),
      stock: [
        { id: 'a', name: 'A', ing: 'wine_red', amt: 1, size: 750, wine: { year: '2020', grape: '  Мерло ', body: 9, acid: 2.6, srce: 'yes', pair: ['', ' Сыр '] } },
        { id: 'b', name: 'B', ing: 'wine_red', amt: 1, size: 750, wine: 'мусор' },
        { id: 'c', name: 'C', ing: 'wine_red', amt: 1, size: 750, wine: { grape: '   ' } },
      ],
    };
    const n = normalizeBarState(x)!;
    expect(n.stock[0].wine).toEqual({ year: 2020, grape: 'Мерло', acid: 3, pair: ['Сыр'] });
    expect('wine' in n.stock[1]).toBe(false);
    expect('wine' in n.stock[2]).toBe(false);
  });

  it('demo state survives normalize unchanged', () => {
    const d = createDemoState();
    expect(normalizeBarState(JSON.parse(JSON.stringify(d)))).toEqual(d);
  });
});

describe('demo: вино', () => {
  it('has wines with info and a sangria recipe', () => {
    const d = createDemoState();
    const g = d.stock.find((x) => x.name === 'Tanasković Grašac')!;
    expect(g).toMatchObject({ ing: 'wine_white', amt: 750, size: 750 });
    expect(g.wine).toMatchObject({ producer: 'Tanasković', year: 2024, grape: 'Grašac beli', srce: true, body: 3 });
    expect(g.wine!.pair).toHaveLength(5);
    expect(d.stock.find((x) => x.name === 'Rioja Crianza')!.wine).toMatchObject({ tannin: 4, abv: 13.5 });
    expect(d.stock.filter((x) => x.ing !== 'wine_red' && x.ing !== 'wine_white').every((x) => !('wine' in x))).toBe(true);
    expect(d.ing.prosecco.c).toBe('wine');
    const sangria = d.rec.find((r) => r.name === 'Сангрия')!;
    expect(sangria.items.map((i) => i.i)).toEqual(['wine_red', 'triple', 'orange', 'soda', 'ice']);
    expect(missing(d, sangria)).toEqual([]);
    expect(d.rec.find((r) => r.name === 'Апероль шприц')!.items.some((i) => i.i === 'prosecco')).toBe(true);
  });
  it('demo wine objects are not shared between states', () => {
    const a = createDemoState().stock.find((x) => x.wine?.pair)!;
    const b = createDemoState().stock.find((x) => x.wine?.pair)!;
    expect(a.wine).not.toBe(b.wine);
    expect(a.wine!.pair).not.toBe(b.wine!.pair);
  });
});
