import { describe, expect, it } from 'vitest';
import { createDemoState } from './demo';
import { ICE, addIce, mentionsIce } from './ice';
import { missing, parseBarState } from './logic';
import type { BarState, Recipe } from './types';

const rec = (name: string, how: string, kind: Recipe['kind'] = 'Коктейль', items: Recipe['items'] = [{ i: 'gin', a: 50, o: false }]): Recipe => ({
  id: name,
  name,
  kind,
  how,
  items,
});

/** Старый бар: без льда в справочнике и рецептах. */
function oldBar(): BarState {
  const d = createDemoState();
  const ing = { ...d.ing };
  delete ing[ICE];
  return {
    ...d,
    ing,
    stock: d.stock.filter((s) => s.ing !== ICE),
    rec: [
      rec('Негрони', 'Перемешать со льдом в олд фешн.'),
      rec('Джин-тоник', 'Хайбол, много льда, джин, тоник.', 'Лонг'),
      rec('Мохито', 'Дроблёный лёд, содовая.', 'Лонг'),
      rec('Б-52', 'Слоями по ложке.', 'Шот'),
      rec('Странный', 'Следует подать сразу.'),
    ],
  };
}

describe('лёд', () => {
  it('упоминание льда в тексте', () => {
    expect(mentionsIce('Перемешать со льдом')).toBe(true);
    expect(mentionsIce('много льда')).toBe(true);
    expect(mentionsIce('Дроблёный лёд')).toBe(true);
    expect(mentionsIce('Лед в стакан')).toBe(true);
    expect(mentionsIce('Следует подать сразу')).toBe(false);
    expect(mentionsIce('процедить в охлаждённое купе')).toBe(false);
  });

  it('миграция: лёд в справочнике и в рецептах, где он упомянут; порция по виду рецепта', () => {
    const next = addIce(oldBar())!;
    expect(next.ing[ICE]).toEqual({ n: 'Лёд', u: 'г', c: 'fresh' });
    const ice = (name: string) => next.rec.find((r) => r.name === name)!.items.find((x) => x.i === ICE);
    expect(ice('Негрони')).toEqual({ i: ICE, a: 150, o: false });
    expect(ice('Джин-тоник')?.a).toBe(200);
    expect(ice('Мохито')?.a).toBe(200);
    expect(ice('Б-52')).toBeUndefined();
    expect(ice('Странный')).toBeUndefined();
  });

  it('миграция одноразовая: лёд уже в справочнике — ничего не меняем, убранный вручную лёд не вернётся', () => {
    const once = addIce(oldBar())!;
    expect(addIce(once)).toBeNull();
    const removed = { ...once, rec: once.rec.map((r) => ({ ...r, items: r.items.filter((x) => x.i !== ICE) })) };
    expect(addIce(removed)).toBeNull();
  });

  it('лёд в рецепте не дублируется', () => {
    const b = oldBar();
    b.rec[0] = rec('Негрони', 'Со льдом.', 'Коктейль', [{ i: ICE, a: 90, o: false }]);
    const ice = addIce(b)!.rec[0].items.filter((x) => x.i === ICE);
    expect(ice).toEqual([{ i: ICE, a: 90, o: false }]);
  });

  it('вход не меняется', () => {
    const b = oldBar();
    const copy = JSON.stringify(b);
    addIce(b);
    expect(JSON.stringify(b)).toBe(copy);
  });

  it('загрузка старых данных и импорт JSON добавляют лёд', () => {
    const s = parseBarState(JSON.stringify(oldBar()))!;
    expect(s.ing[ICE]).toBeDefined();
    expect(s.rec.find((r) => r.name === 'Негрони')!.items.some((x) => x.i === ICE)).toBe(true);
  });

  it('без льда на складе коктейль со льдом недоступен', () => {
    const d = createDemoState();
    const negroni = d.rec.find((r) => r.name === 'Негрони')!;
    expect(missing(d, negroni)).not.toContain(ICE);
    const noIce = { ...d, stock: d.stock.filter((s) => s.ing !== ICE) };
    expect(missing(noIce, negroni)).toContain(ICE);
  });
});
