import { describe, expect, it } from 'vitest';
import { CATEGORY_COLORS } from './seed';
import type { BarState } from './types';
import { WINE_COLORS, WINE_KINDS, cleanWineInfo, isWine, formatServeTemp, liquidColor, parsePairing, stripTempUnit, wineSubtitle, wineTypeLabel } from './wine';
import { createDefaultIngredients } from './demo';

const st: Pick<BarState, 'ing'> = { ing: { ...createDefaultIngredients(), c_x: { n: 'Своё', u: 'мл', c: 'liq' } } };

describe('cleanWineInfo', () => {
  it('rejects garbage', () => {
    for (const v of [undefined, null, 1, 'x', [], [{ grape: 'a' }], true]) expect(cleanWineInfo(v)).toBeUndefined();
    expect(cleanWineInfo({})).toBeUndefined();
    expect(cleanWineInfo({ grape: '  ', pair: ['', ' '], srce: false, body: 0, foo: 'bar' })).toBeUndefined();
  });
  it('trims strings and drops empty ones', () => {
    expect(cleanWineInfo({ grape: '  Grašac beli ', country: '', desc: ' d ', notes: 5 })).toEqual({ grape: 'Grašac beli', desc: 'd' });
  });
  it('clamps scores to integers 1–5', () => {
    expect(cleanWineInfo({ body: 3.4, acid: '4', tannin: 6, rating: 0 })).toEqual({ body: 3, acid: 4 });
    expect(cleanWineInfo({ body: NaN, acid: Infinity, rating: 4.6 })).toEqual({ rating: 5 });
  });
  it('year must be integer 1800–2100, numeric strings ok', () => {
    expect(cleanWineInfo({ year: '2024' })).toEqual({ year: 2024 });
    expect(cleanWineInfo({ year: 1799 })).toBeUndefined();
    expect(cleanWineInfo({ year: 2101 })).toBeUndefined();
    expect(cleanWineInfo({ year: 2020.5 })).toBeUndefined();
  });
  it('abv 0–100, accepts "12,5 %", rounds to 0.1', () => {
    expect(cleanWineInfo({ abv: '12,5 %' })).toEqual({ abv: 12.5 });
    expect(cleanWineInfo({ abv: 13.47 })).toEqual({ abv: 13.5 });
    expect(cleanWineInfo({ abv: 0 })).toBeUndefined();
    expect(cleanWineInfo({ abv: 101 })).toBeUndefined();
    expect(cleanWineInfo({ abv: 'крепкое' })).toBeUndefined();
  });
  it('sweet only from the list, srce only true', () => {
    expect(cleanWineInfo({ sweet: 'dry', srce: true })).toEqual({ sweet: 'dry', srce: true });
    expect(cleanWineInfo({ sweet: 'brut', srce: 'true' })).toBeUndefined();
    expect(cleanWineInfo({ sweet: 'toString' })).toBeUndefined();
  });
  it('pair: trims, drops empty and non-strings', () => {
    expect(cleanWineInfo({ pair: [' Сыр ', '', 3, 'Рыба'] })).toEqual({ pair: ['Сыр', 'Рыба'] });
    expect(cleanWineInfo({ pair: 'Сыр' })).toBeUndefined();
  });
  it('is idempotent and does not mutate input', () => {
    const w = { grape: ' a ', pair: [' b '], body: 2 };
    const once = cleanWineInfo(w);
    expect(w).toEqual({ grape: ' a ', pair: [' b '], body: 2 });
    expect(cleanWineInfo(once)).toEqual(once);
    expect(once!.pair).not.toBe(w.pair);
  });
});

describe('parsePairing', () => {
  it('splits by lines and semicolons, keeps commas, strips bullets', () => {
    expect(parsePairing('• Лёгкие салаты и брускетты\n- Рыбная чорба, дорада; Ризотто\n\n  ')).toEqual([
      'Лёгкие салаты и брускетты',
      'Рыбная чорба, дорада',
      'Ризотто',
    ]);
    expect(parsePairing('')).toEqual([]);
  });
});

describe('wineSubtitle / wineTypeLabel', () => {
  it('joins grape, year, country', () => {
    expect(wineSubtitle({ grape: 'Grašac beli', year: 2024, country: 'Сербия' })).toBe('Grašac beli · 2024 · Сербия');
    expect(wineSubtitle({ country: 'Испания' })).toBe('Испания');
    expect(wineSubtitle(undefined)).toBe('');
  });
  it('type label from kind and sweetness', () => {
    expect(wineTypeLabel(st, { ing: 'wine_white', wine: { sweet: 'dry' } })).toBe('Белое вино, сухое');
    expect(wineTypeLabel(st, { ing: 'wine_red' })).toBe('Красное вино');
  });
});

describe('isWine / liquidColor', () => {
  it('isWine by category', () => {
    for (const k of WINE_KINDS) expect(isWine(st, k)).toBe(true);
    expect(isWine(st, 'gin')).toBe(false);
    expect(isWine(st, 'nope')).toBe(false);
  });
  it('liquidColor: wine by kind, others by category, unknown → fresh', () => {
    expect(liquidColor(st, { ing: 'wine_red' })).toBe(WINE_COLORS.wine_red);
    expect(liquidColor(st, { ing: 'gin' })).toBe(CATEGORY_COLORS.strong);
    expect(liquidColor(st, { ing: 'c_x' })).toBe(CATEGORY_COLORS.liq);
    expect(liquidColor(st, { ing: 'nope' })).toBe(CATEGORY_COLORS.fresh);
    const custom = { ing: { ...st.ing, c_w: { n: 'Херес', u: 'мл' as const, c: 'wine' as const } } };
    expect(liquidColor(custom, { ing: 'c_w' })).toBe(CATEGORY_COLORS.wine);
    const proto = { ing: { ...st.ing, constructor: { n: 'x', u: 'мл' as const, c: 'wine' as const } } };
    expect(liquidColor(proto, { ing: 'constructor' })).toBe(CATEGORY_COLORS.wine);
  });
});

describe('температура подачи', () => {
  it('stripTempUnit убирает «°C» в любом написании', () => {
    expect(stripTempUnit('10–12 °C')).toBe('10–12');
    expect(stripTempUnit('10-12°C')).toBe('10-12');
    expect(stripTempUnit('16 С')).toBe('16');
    expect(stripTempUnit('10-12')).toBe('10-12');
  });
  it('formatServeTemp добавляет «°C» и ставит тире', () => {
    expect(formatServeTemp('10-12')).toBe('10–12 °C');
    expect(formatServeTemp('10 - 12')).toBe('10–12 °C');
    expect(formatServeTemp('10–12 °C')).toBe('10–12 °C');
    expect(formatServeTemp('16')).toBe('16 °C');
    expect(formatServeTemp('')).toBeUndefined();
    expect(formatServeTemp(undefined)).toBeUndefined();
    expect(formatServeTemp('°C')).toBeUndefined();
  });
});
