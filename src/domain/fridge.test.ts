import { describe, expect, it } from 'vitest';
import { createDemoState } from './demo';
import {
  DAY,
  HOUR,
  ageText,
  applyFridge,
  cleanFridgeFields,
  defaultKeepDays,
  fridgeLogText,
  fridgeStatus,
  revertFridge,
  shelfKind,
  autoOpenPatches,
  canFridge,
  canOpen,
  looksOpened,
  toFridgePatch,
} from './fridge';
import { normalizeBarState } from './logic';
import type { BarState, StockItem } from './types';

const T0 = Date.UTC(2026, 11, 10, 12, 0);
const st: Pick<BarState, 'ing'> = {
  ing: {
    ...createDemoState().ing,
    c_beer: { n: 'Пиво', u: 'мл', c: 'mix' },
    c_port: { n: 'Портвейн', u: 'мл', c: 'wine' },
    c_cava: { n: 'Игристое', u: 'мл', c: 'wine' },
    c_vino: { n: 'Вино', u: 'мл', c: 'wine' },
    c_mez: { n: 'Мескаль', u: 'мл', c: 'strong' },
    c_sir: { n: 'Сироп', u: 'мл', c: 'fresh' },
  },
};
const item = (p: Partial<StockItem>): StockItem => ({ id: 'a', name: 'X', ing: 'wine_white', amt: 400, size: 750, ...p });

describe('shelfKind / defaultKeepDays', () => {
  it('maps built-in ingredients', () => {
    expect(shelfKind(st, item({ ing: 'wine_red' }))).toBe('red');
    expect(shelfKind(st, item({ ing: 'wine_rose' }))).toBe('white');
    expect(shelfKind(st, item({ ing: 'prosecco' }))).toBe('sparkling');
    expect(shelfKind(st, item({ ing: 'verm_r' }))).toBe('vermouth');
    expect(shelfKind(st, item({ ing: 'gin' }))).toBe('strong');
    expect(shelfKind(st, item({ ing: 'campari' }))).toBeUndefined();
  });

  it('guesses custom ingredients by name', () => {
    expect(shelfKind(st, item({ ing: 'c_beer' }))).toBe('beer');
    expect(shelfKind(st, item({ ing: 'c_port' }))).toBe('fortified');
    expect(shelfKind(st, item({ ing: 'c_cava' }))).toBe('sparkling');
    expect(shelfKind(st, item({ ing: 'c_vino', name: 'Vranac crveno' }))).toBe('red');
    expect(shelfKind(st, item({ ing: 'c_vino', name: 'Grašac' }))).toBe('white');
    expect(shelfKind(st, item({ ing: 'c_mez', name: 'Портвейн-бочка' }))).toBe('strong');
    expect(shelfKind(st, item({ ing: 'c_sir' }))).toBeUndefined();
    expect(shelfKind(st, item({ ing: 'c_sir', name: 'Guinness Stout' }))).toBe('beer');
    expect(shelfKind(st, item({ ing: 'missing', name: 'Кава' }))).toBe('sparkling');
  });

  it('gives the roadmap defaults', () => {
    expect(defaultKeepDays(st, item({ ing: 'c_beer' }))).toBe(2);
    expect(defaultKeepDays(st, item({ ing: 'prosecco' }))).toBe(3);
    expect(defaultKeepDays(st, item({ ing: 'wine_white' }))).toBe(3);
    expect(defaultKeepDays(st, item({ ing: 'wine_rose' }))).toBe(3);
    expect(defaultKeepDays(st, item({ ing: 'wine_red' }))).toBe(5);
    expect(defaultKeepDays(st, item({ ing: 'c_port' }))).toBe(28);
    expect(defaultKeepDays(st, item({ ing: 'verm_d' }))).toBe(60);
    expect(defaultKeepDays(st, item({ ing: 'gin' }))).toBeUndefined();
  });
});

describe('ageText', () => {
  it('uses whole hours below a day and whole days after', () => {
    expect(ageText(T0, T0 + 59 * 60_000)).toBe('меньше часа');
    expect(ageText(T0, T0 + HOUR)).toBe('1 ч');
    expect(ageText(T0, T0 + 23.9 * HOUR)).toBe('23 ч');
    expect(ageText(T0, T0 + DAY)).toBe('1 дн.');
    expect(ageText(T0, T0 + 3.7 * DAY)).toBe('3 дн.');
    expect(ageText(T0, T0 - HOUR)).toBe('меньше часа');
  });
});

describe('fridgeStatus', () => {
  it('is undefined outside the fridge', () => {
    expect(fridgeStatus(st, item({ opened: T0 }), T0 + 9 * DAY)).toBeUndefined();
  });

  it('closed bottles only show the age', () => {
    expect(fridgeStatus(st, item({ fridge: T0 }), T0 + 9 * DAY)).toEqual({ text: 'в холодильнике 9 дн.', level: 'ok' });
  });

  it('counts the warning from opening: normal → soon a day before → over', () => {
    const it0 = item({ ing: 'wine_red', fridge: T0 - 10 * DAY, opened: T0 });
    expect(fridgeStatus(st, it0, T0 + 2 * DAY)).toMatchObject({ level: 'ok', keep: 5, note: 'допить за 3 дня', openedText: 'вскрыта 2 дн. назад' });
    expect(fridgeStatus(st, it0, T0 + 4.5 * DAY)).toMatchObject({ level: 'soon', note: 'допить сегодня' });
    expect(fridgeStatus(st, it0, T0 + 4 * DAY)).toMatchObject({ level: 'soon', note: 'допить за 1 день' });
    expect(fridgeStatus(st, it0, T0 + 5 * DAY)).toMatchObject({ level: 'over', note: 'срок вышел' });
    expect(fridgeStatus(st, it0, T0 + 7.5 * DAY)).toMatchObject({ level: 'over', note: 'срок вышел 2 дн. назад' });
  });

  it('white and rosé warn after 3 days', () => {
    const w = item({ fridge: T0, opened: T0 });
    expect(fridgeStatus(st, w, T0 + 1.5 * DAY)).toMatchObject({ level: 'ok', keep: 3 });
    expect(fridgeStatus(st, w, T0 + 2.5 * DAY)).toMatchObject({ level: 'soon' });
    expect(fridgeStatus(st, w, T0 + 3 * DAY)).toMatchObject({ level: 'over' });
  });

  it('uses the item override and skips strong spirits and empty bottles', () => {
    expect(fridgeStatus(st, item({ fridge: T0, opened: T0, keep: 10 }), T0 + 6 * DAY)).toMatchObject({ level: 'ok', keep: 10 });
    const gin = fridgeStatus(st, item({ ing: 'gin', fridge: T0, opened: T0 }), T0 + 400 * DAY);
    expect(gin).toMatchObject({ level: 'ok' });
    expect(gin?.note).toBeUndefined();
    expect(fridgeStatus(st, item({ amt: 0, fridge: T0, opened: T0 }), T0 + 30 * DAY)).toMatchObject({ level: 'ok' });
  });
});

describe('applyFridge / revertFridge', () => {
  const stock = [item({ id: 'a' }), item({ id: 'b', fridge: T0, keep: 4 })];

  it('sets and clears fields, returns previous values of changed items only', () => {
    const { stock: s, prev } = applyFridge(stock, [{ id: 'a', fridge: T0 + 1 }, { id: 'b', fridge: null, keep: null, opened: undefined }]);
    expect(s[0]).toMatchObject({ fridge: T0 + 1 });
    expect(s[1]).not.toHaveProperty('fridge');
    expect(s[1]).not.toHaveProperty('keep');
    expect(prev).toEqual([{ id: 'a' }, { id: 'b', fridge: T0, keep: 4 }]);
    expect(revertFridge(s, prev)).toEqual(stock);
  });

  it('does nothing when values are the same or invalid', () => {
    const r = applyFridge(stock, [{ id: 'b', fridge: T0, keep: 4 }, { id: 'zzz', fridge: 1 }]);
    expect(r.prev).toEqual([]);
    expect(r.stock).toBe(stock);
    const bad = applyFridge(stock, [{ id: 'a', keep: 0 }]);
    expect(bad.prev).toEqual([]);
  });

  it('revert ignores garbage', () => {
    expect(revertFridge(stock, undefined)).toBe(stock);
    expect(revertFridge(stock, [null, 5, { id: 'a', fridge: 'x' }])).toEqual(stock);
  });
});

describe('cleanFridgeFields and migration', () => {
  it('drops invalid values and keeps valid ones', () => {
    expect(cleanFridgeFields(item({ fridge: -1, opened: NaN, keep: 2.6 }))).toEqual(item({ keep: 3 }));
    const ok = item({ fridge: T0 });
    expect(cleanFridgeFields(ok)).toEqual(ok);
    const plain = item({});
    expect(cleanFridgeFields(plain)).toBe(plain);
  });

  it('normalizeBarState keeps old data valid and cleans fridge fields', () => {
    const d = createDemoState();
    const raw = JSON.parse(JSON.stringify(d));
    raw.stock[0].fridge = T0;
    raw.stock[0].keep = 'много';
    raw.log = [{ id: 'l', t: T0, k: 'ed', txt: 'x', ch: [], fp: [{ id: raw.stock[0].id }] }];
    const n = normalizeBarState(raw)!;
    expect(n.stock[0].fridge).toBe(T0);
    expect(n.stock[0]).not.toHaveProperty('keep');
    expect(n.log[0].fp).toEqual([{ id: raw.stock[0].id }]);
    expect(normalizeBarState(JSON.parse(JSON.stringify(d)))!.stock).toEqual(d.stock);
  });
});

describe('fridgeLogText / suggestOpened', () => {
  it('describes what changed', () => {
    expect(fridgeLogText(item({ name: 'Rioja' }), { fridge: T0 })).toBe('В холодильник: Rioja');
    expect(fridgeLogText(item({ name: 'Rioja', fridge: T0 }), { fridge: null })).toBe('Из холодильника: Rioja');
    expect(fridgeLogText(item({ name: 'Rioja' }), { fridge: T0, opened: T0, keep: 4 })).toBe('Холодильник: Rioja — убрали, вскрыта, срок 4 дн.');
    expect(fridgeLogText(item({ name: 'Rioja', keep: 4, opened: T0 }), { keep: null, opened: null })).toBe('Холодильник: Rioja — не вскрыта, срок по умолчанию');
  });

  it('opened + fridge in one tap reads naturally', () => {
    expect(fridgeLogText(item({ name: 'Grašac' }), { fridge: T0, opened: T0 })).toBe('В холодильник: Grašac, вскрыта');
  });
});

describe('what can go to the fridge / be opened', () => {
  it('fridge: beer and every kind of wine only', () => {
    for (const ing of ['wine_red', 'wine_white', 'wine_rose', 'wine_orange', 'prosecco', 'c_port', 'c_cava', 'c_vino', 'c_beer'])
      expect(canFridge(st, item({ ing })), ing).toBe(true);
    for (const ing of ['gin', 'c_mez', 'c_sir', 'campari', 'verm_r', 'tonic', 'lime'])
      expect(canFridge(st, item({ ing })), ing).toBe(false);
    expect(canFridge(st, item({ ing: 'c_sir', name: 'Портвейн домашний' }))).toBe(true);
  });

  it('opened: wine only (not beer)', () => {
    expect(canOpen(st, item({ ing: 'wine_white' }))).toBe(true);
    expect(canOpen(st, item({ ing: 'c_port' }))).toBe(true);
    expect(canOpen(st, item({ ing: 'c_beer' }))).toBe(false);
    expect(canOpen(st, item({ ing: 'gin' }))).toBe(false);
  });

  it('beer in the fridge shows only the age, even with an old opened mark', () => {
    expect(fridgeStatus(st, item({ ing: 'c_beer', fridge: T0, opened: T0 }), T0 + 9 * DAY)).toEqual({ text: 'в холодильнике 9 дн.', level: 'ok' });
  });

  it('looksOpened / toFridgePatch: a started wine bottle is marked opened when put in the fridge', () => {
    expect(looksOpened(st, item({ amt: 600 }))).toBe(true);
    expect(looksOpened(st, item({ amt: 750 }))).toBe(false);
    expect(looksOpened(st, item({ amt: 600, opened: T0 }))).toBe(false);
    expect(looksOpened(st, item({ ing: 'c_beer', amt: 200, size: 500 }))).toBe(false);
    expect(toFridgePatch(st, item({ amt: 600 }), T0)).toEqual({ fridge: T0, opened: T0 });
    expect(toFridgePatch(st, item({ amt: 750 }), T0)).toEqual({ fridge: T0 });
  });

  it('autoOpenPatches: any write-off from unopened wine', () => {
    const stock = [item({ id: 'w' }), item({ id: 'o', opened: 1 }), item({ id: 'g', ing: 'gin' }), item({ id: 'b', ing: 'c_beer' })];
    const ch = [{ id: 'w', d: -150 }, { id: 'w', d: -10 }, { id: 'o', d: -50 }, { id: 'g', d: -50 }, { id: 'b', d: -330 }];
    expect(autoOpenPatches(st, stock, ch, T0)).toEqual([{ id: 'w', opened: T0 }]);
    expect(autoOpenPatches(st, stock, [{ id: 'w', d: 750 }], T0)).toEqual([]);
  });
});
