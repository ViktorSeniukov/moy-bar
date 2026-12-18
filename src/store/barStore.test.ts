import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoState } from '../domain/demo';
import { STORAGE_KEY, getBar, pickState, setLogAuthor } from './barStore';
import { useUi } from './uiStore';

const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY)!);
const byIng = (ing: string) => getBar().stock.find((s) => s.ing === ing)!;

beforeEach(() => {
  localStorage.clear();
  getBar().replaceAll(createDemoState());
});

describe('barStore', () => {
  it('applyDeltas logs, persists and can be undone once', () => {
    const gin = byIng('gin');
    const id = getBar().applyDeltas([{ id: gin.id, d: -50 }], 'Выпил 50 мл: Bombay Sapphire', 'use');
    expect(id).not.toBeNull();
    expect(byIng('gin').amt).toBe(400);
    expect(getBar().log[0]).toMatchObject({ k: 'use', txt: 'Выпил 50 мл: Bombay Sapphire', ch: [{ id: gin.id, d: -50 }] });
    expect(stored().stock.find((s: { id: string }) => s.id === gin.id).amt).toBe(400);

    getBar().undo(id!);
    expect(byIng('gin').amt).toBe(450);
    expect(getBar().log[0].u).toBe(1);
    getBar().undo(id!);
    expect(byIng('gin').amt).toBe(450);
  });

  it('applyDeltas returns null but still logs when nothing changed', () => {
    const ap = byIng('aperol');
    expect(getBar().applyDeltas([{ id: ap.id, d: -10 }], 'x', 'use')).toBeNull();
    expect(getBar().log[0].ch).toEqual([]);
  });

  it('undo after clamp restores the actual amount', () => {
    const b = byIng('baileys');
    const id = getBar().applyDeltas([{ id: b.id, d: -500 }], 'x', 'use')!;
    expect(byIng('baileys').amt).toBe(0);
    getBar().undo(id);
    expect(byIng('baileys').amt).toBe(120);
  });

  it('addStockItem logs add, removes from shop, is undoable', () => {
    getBar().addToShop(['tequila', 'tequila', 'mint']);
    expect(getBar().shop).toEqual(['tequila', 'mint']);
    const id = getBar().addStockItem({ name: 'Olmeca', ing: 'tequila', amt: 700, size: 500 });
    const t = byIng('tequila');
    expect(t).toMatchObject({ name: 'Olmeca', amt: 700, size: 700 });
    expect(getBar().log[0]).toMatchObject({ id, k: 'add', txt: 'Купил: Olmeca', ch: [{ id: t.id, d: 700 }] });
    expect(getBar().shop).toEqual(['mint']);
    getBar().undo(id);
    expect(byIng('tequila').amt).toBe(0);
  });

  it('addStockItem forces size 0 for non-мл and defaults the name', () => {
    getBar().addStockItem({ name: ' ', ing: 'mint', amt: 5, size: 300 });
    expect(getBar().stock.find((s) => s.ing === 'mint' && s.name === 'Мята (веточки)')).toMatchObject({ size: 0, amt: 5 });
  });

  it('updateStockItem logs amount change as ed', () => {
    const g = byIng('gin');
    const id = getBar().updateStockItem(g.id, { name: 'Gin', amt: 300 });
    expect(id).not.toBeNull();
    expect(getBar().log[0]).toMatchObject({ k: 'ed', txt: 'Изменено: Gin', ch: [{ id: g.id, d: -150 }] });
    expect(getBar().updateStockItem(g.id, { ing: 'lime' })).toBeNull();
    expect(byIng('lime')).toBeDefined();
    expect(getBar().stock.find((s) => s.id === g.id)!.size).toBe(0);
  });

  it('deleteStockItem logs', () => {
    const g = byIng('gin');
    getBar().deleteStockItem(g.id);
    expect(getBar().stock.some((s) => s.id === g.id)).toBe(false);
    expect(getBar().log[0]).toMatchObject({ k: 'del', txt: 'Удалено: Bombay Sapphire', ch: [] });
  });

  it('удаления пишут del, правки — ed; отмена удаления только помечает запись', () => {
    const g = byIng('gin');
    getBar().updateStockItem(g.id, { name: 'Gin' });
    expect(getBar().log[0].k).toBe('ed');
    const rec = getBar().rec[0]!;
    getBar().saveRecipe({ ...rec, name: rec.name + ' 2' });
    expect(getBar().log[0].k).toBe('ed');
    const r = getBar().rec[0]!;
    getBar().deleteRecipe(r.id);
    expect(getBar().log[0]).toMatchObject({ k: 'del', txt: 'Рецепт удалён: ' + r.name, ch: [] });
    getBar().deleteRecipe('нет-такого');
    expect(getBar().log[0].txt).toBe('Рецепт удалён: ' + r.name);
    getBar().deleteStockItem(g.id);
    const del = getBar().log[0];
    expect(del.k).toBe('del');
    const before = { stock: getBar().stock, rec: getBar().rec };
    getBar().undo(del.id);
    expect(getBar().log[0]).toMatchObject({ id: del.id, k: 'del', u: 1 });
    expect(getBar().stock).toEqual(before.stock);
    expect(getBar().rec).toEqual(before.rec);
    expect(stored().log[0]).toMatchObject({ k: 'del', u: 1 });
  });

  it('makeRecipe deducts and logs, refuses when missing', () => {
    const neg = getBar().rec.find((r) => r.name === 'Негрони')!;
    const id = getBar().makeRecipe(neg.id, 2);
    expect(id).not.toBeNull();
    expect(byIng('gin').amt).toBe(390);
    expect(getBar().log[0]).toMatchObject({ k: 'mk', txt: 'Приготовил: Негрони ×2' });
    const marg = getBar().rec.find((r) => r.name === 'Маргарита')!;
    expect(getBar().makeRecipe(marg.id, 1)).toBeNull();
  });

  it('makeRecipe uses the picked bottle', () => {
    const neg = getBar().rec.find((r) => r.name === 'Негрони')!;
    getBar().addStockItem({ name: 'Второй джин', ing: 'gin', amt: 300, size: 700 });
    const other = getBar().stock.find((s) => s.name === 'Второй джин')!.id;
    const before = byIng('gin').amt;
    expect(getBar().makeRecipe(neg.id, 1, { gin: other })).not.toBeNull();
    expect(getBar().stock.find((s) => s.id === other)!.amt).toBe(270);
    expect(byIng('gin').amt).toBe(before);
  });

  it('saveRecipe adds and edits with log', () => {
    getBar().saveRecipe({ name: 'Тест', kind: 'Шот', how: '', items: [{ i: 'gin', a: 10, o: false }] });
    const r = getBar().rec[getBar().rec.length - 1]!;
    expect(getBar().log[0].txt).toBe('Новый рецепт: Тест');
    getBar().saveRecipe({ ...r, name: 'Тест 2' });
    expect(getBar().rec[getBar().rec.length - 1]).toMatchObject({ id: r.id, name: 'Тест 2' });
    expect(getBar().log[0].txt).toBe('Рецепт изменён: Тест 2');
    getBar().deleteRecipe(r.id);
    expect(getBar().rec.some((x) => x.id === r.id)).toBe(false);
  });

  it('addIngredient creates c_ key', () => {
    const k = getBar().addIngredient({ n: 'Мескаль', u: 'мл', c: 'strong' });
    expect(k).toMatch(/^c_/);
    expect(getBar().ing[k].n).toBe('Мескаль');
  });

  it('log is capped at 500', () => {
    const g = byIng('gin');
    for (let i = 0; i < 510; i++) getBar().applyDeltas([{ id: g.id, d: 1 }], 'x', 'buy');
    expect(getBar().log.length).toBe(500);
  });

  it('wipeStock keeps recipes', () => {
    const n = getBar().rec.length;
    getBar().addToShop(['gin']);
    getBar().wipeStock();
    expect(getBar().stock).toEqual([]);
    expect(getBar().shop).toEqual([]);
    expect(getBar().rec.length).toBe(n);
    expect(getBar().log.map((e) => e.txt)).toEqual(['Склад очищен']);
    expect(getBar().log[0]).toMatchObject({ k: 'del', ch: [] });
    getBar().undo(getBar().log[0].id);
    expect(getBar().log[0].u).toBe(1);
    expect(getBar().stock).toEqual([]);
    expect(stored().stock).toEqual([]);
  });

  it('replaceAll normalizes; stored JSON has only data fields', () => {
    getBar().replaceAll({ ...createDemoState(), shop: undefined as unknown as string[] });
    expect(getBar().shop).toEqual([]);
    expect(Object.keys(stored()).sort()).toEqual(['ing', 'log', 'rec', 'shop', 'stock', 'v']);
  });

  it('persists and reloads through localStorage', async () => {
    const g = byIng('gin');
    getBar().applyDeltas([{ id: g.id, d: -100 }], 'x', 'use');
    vi.resetModules();
    const fresh = await import('./barStore');
    expect(fresh.getBar().stock.find((s) => s.id === g.id)!.amt).toBe(350);
    expect(fresh.getBar().log[0].txt).toBe('x');
  });

  it('loads demo and saves it when storage is empty or broken', async () => {
    localStorage.setItem(STORAGE_KEY, '{broken');
    vi.resetModules();
    const fresh = await import('./barStore');
    expect(fresh.getBar().stock.length).toBe(createDemoState().stock.length);
    expect(stored().stock.length).toBe(createDemoState().stock.length);
  });

  it('loads v1 data without shop/log', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, ing: {}, stock: [], rec: [] }));
    vi.resetModules();
    const fresh = await import('./barStore');
    expect(fresh.getBar().log).toEqual([]);
    expect(fresh.getBar().shop).toEqual([]);
  });
});

describe('barStore: вино', () => {
  const byName = (n: string) => getBar().stock.find((s) => s.name === n)!;

  it('addStockItem stores cleaned wine info for wine ingredients', () => {
    const id = getBar().addStockItem({
      name: 'Мерло', ing: 'wine_red', amt: 750, size: 750,
      wine: { grape: '  Мерло ', year: 2021, body: 7 as never, country: '', pair: [' Сыр ', ''] },
    });
    expect(byName('Мерло').wine).toEqual({ grape: 'Мерло', year: 2021, pair: ['Сыр'] });
    expect(getBar().log[0]).toMatchObject({ id, k: 'add', txt: 'Купил: Мерло' });
  });

  it('addStockItem ignores wine for non-wine ingredients and empty info', () => {
    getBar().addStockItem({ name: 'Olmeca', ing: 'tequila', amt: 700, size: 700, wine: { grape: 'x' } });
    expect('wine' in byName('Olmeca')).toBe(false);
    getBar().addStockItem({ name: 'Пусто', ing: 'wine_rose', amt: 750, size: 750, wine: { grape: ' ' } });
    expect('wine' in byName('Пусто')).toBe(false);
  });

  it('updateStockItem: undefined keeps, object replaces (cleaned), null removes; logs ed', () => {
    const r = byName('Rioja Crianza');
    const before = r.wine;
    getBar().updateStockItem(r.id, { name: 'Rioja' });
    expect(byName('Rioja').wine).toEqual(before);

    const logId = getBar().updateStockItem(r.id, { wine: { ...before, rating: 5, notes: '  отлично ' } });
    expect(logId).toBeNull();
    expect(byName('Rioja').wine).toEqual({ ...before, rating: 5, notes: 'отлично' });
    expect(getBar().log[0]).toMatchObject({ k: 'ed', txt: 'Изменено: Rioja', ch: [] });

    getBar().updateStockItem(r.id, { wine: null });
    expect('wine' in byName('Rioja')).toBe(false);
    expect(getBar().log[0].txt).toBe('Изменено: Rioja');
  });

  it('updateStockItem: empty info removes the field', () => {
    const r = byName('Rioja Crianza');
    getBar().updateStockItem(r.id, { wine: { grape: '' } });
    expect('wine' in byName('Rioja Crianza')).toBe(false);
  });

  it('updateStockItem: switching to non-wine ingredient drops wine, wine→wine keeps it', () => {
    const g = byName('Tanasković Grašac');
    getBar().updateStockItem(g.id, { ing: 'wine_orange' });
    expect(byName('Tanasković Grašac').wine?.producer).toBe('Tanasković');
    getBar().updateStockItem(g.id, { ing: 'verm_d', wine: { grape: 'x' } });
    expect('wine' in byName('Tanasković Grašac')).toBe(false);
  });

  it('wine info is persisted, exported and survives replaceAll', () => {
    const g = byName('Tanasković Grašac');
    const st = stored();
    expect(st.stock.find((s: { id: string }) => s.id === g.id).wine).toEqual(g.wine);
    const exp = JSON.parse(JSON.stringify(pickState(getBar())));
    getBar().wipeStock();
    getBar().replaceAll(exp);
    expect(byName('Tanasković Grašac').wine).toEqual(g.wine);
    expect(getBar().ing.prosecco.c).toBe('wine');
  });

  it('loads old v1 data: adds wine kinds, moves prosecco', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, ing: { prosecco: { n: 'Просекко', u: 'мл', c: 'liq' } }, stock: [], rec: [] }));
    vi.resetModules();
    const fresh = await import('./barStore');
    expect(fresh.getBar().ing.prosecco).toEqual({ n: 'Просекко', u: 'мл', c: 'wine' });
    expect(fresh.getBar().ing.wine_red.c).toBe('wine');
  });
});

describe('barStore: автор записей журнала', () => {
  afterEach(() => setLogAuthor(null));

  it('после setLogAuthor новые записи получают by (обрезано), отмена его не меняет', () => {
    setLogAuthor('  Виктор  ');
    const gin = byIng('gin');
    const id = getBar().applyDeltas([{ id: gin.id, d: -50 }], 'x', 'use')!;
    expect(getBar().log[0].by).toBe('Виктор');
    getBar().deleteStockItem(byIng('aperol').id);
    expect(getBar().log[0]).toMatchObject({ txt: expect.stringMatching(/^Удалено/), by: 'Виктор' });
    setLogAuthor('Другой');
    getBar().undo(id);
    expect(getBar().log.find((e) => e.id === id)).toMatchObject({ u: 1, by: 'Виктор' });
    expect(stored().log[1].by).toBe('Виктор');
  });

  it('длинное имя обрезается до 60 символов', () => {
    setLogAuthor('a'.repeat(100));
    getBar().applyDeltas([], 'x', 'ed');
    expect(getBar().log[0].by).toBe('a'.repeat(60));
  });

  it('после setLogAuthor(null) поле by не пишется', () => {
    setLogAuthor('Виктор');
    setLogAuthor(null);
    getBar().applyDeltas([{ id: byIng('gin').id, d: -10 }], 'x', 'use');
    expect('by' in getBar().log[0]).toBe(false);
  });
});

describe('uiStore', () => {
  it('shows toasts with incrementing key and hides', () => {
    useUi.getState().showToast('a', 'id1');
    const k1 = useUi.getState().toast!.key;
    expect(useUi.getState().toast).toMatchObject({ text: 'a', undoId: 'id1' });
    useUi.getState().showToast('b');
    expect(useUi.getState().toast!.key).toBe(k1 + 1);
    expect(useUi.getState().toast!.undoId).toBeUndefined();
    useUi.getState().hideToast();
    expect(useUi.getState().toast).toBeNull();
  });
});

describe('barStore: холодильник', () => {
  it('setFridge puts in, logs and undoes', () => {
    const w = byIng('wine_red');
    const id = getBar().setFridge(w.id, { fridge: 1_800_000_000_000 })!;
    expect(id).not.toBeNull();
    expect(byIng('wine_red').fridge).toBe(1_800_000_000_000);
    expect(getBar().log[0]).toMatchObject({ id, k: 'ed', txt: 'В холодильник: Rioja Crianza', ch: [], fp: [{ id: w.id }] });
    expect(stored().stock.find((s: { id: string }) => s.id === w.id).fridge).toBe(1_800_000_000_000);
    expect(getBar().setFridge(w.id, { fridge: 1_800_000_000_000 })).toBeNull();
    getBar().undo(id);
    expect(byIng('wine_red')).not.toHaveProperty('fridge');
    expect(getBar().log[0].u).toBe(1);
  });

  it('applyDeltas can mark opened in the same undoable entry', () => {
    const w = byIng('wine_white');
    const id = getBar().applyDeltas([{ id: w.id, d: -150 }], 'Выпил', 'use', [{ id: w.id, opened: 1_800_000_000_000 }])!;
    expect(byIng('wine_white')).toMatchObject({ amt: 600, opened: 1_800_000_000_000 });
    getBar().undo(id);
    expect(byIng('wine_white').amt).toBe(750);
    expect(byIng('wine_white')).not.toHaveProperty('opened');
  });

  it('updateStockItem keeps fridge fields', () => {
    const w = byIng('wine_red');
    getBar().setFridge(w.id, { fridge: 1_800_000_000_000, keep: 7 });
    getBar().updateStockItem(w.id, { name: 'Rioja' });
    expect(byIng('wine_red')).toMatchObject({ name: 'Rioja', fridge: 1_800_000_000_000, keep: 7 });
  });
});

describe('barStore: автоотметка «вскрыта»', () => {
  it('any write-off from wine marks it opened in the same undoable entry', () => {
    const w = byIng('wine_white');
    const id = getBar().applyDeltas([{ id: w.id, d: -150 }], 'Выпил', 'use')!;
    expect(byIng('wine_white').opened).toEqual(expect.any(Number));
    expect(getBar().log[0].fp).toEqual([{ id: w.id }]);
    getBar().undo(id);
    expect(byIng('wine_white')).toMatchObject({ amt: 750 });
    expect(byIng('wine_white')).not.toHaveProperty('opened');
  });

  it('lowering the amount in «Изменить» also marks wine opened; spirits are not marked', () => {
    const w = byIng('wine_white');
    getBar().updateStockItem(w.id, { amt: 600 });
    expect(byIng('wine_white')).toMatchObject({ amt: 600, opened: expect.any(Number) });
    const gin = byIng('gin');
    getBar().applyDeltas([{ id: gin.id, d: -50 }], 'Выпил', 'use');
    expect(byIng('gin')).not.toHaveProperty('opened');
  });

  it('making a cocktail with wine marks it opened', () => {
    const sangria = getBar().rec.find((r) => r.name === 'Сангрия')!;
    getBar().makeRecipe(sangria.id, 1);
    expect(byIng('wine_red').opened).toEqual(expect.any(Number));
  });
});
