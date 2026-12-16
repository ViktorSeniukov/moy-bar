import { describe, expect, it } from 'vitest';
import { cleanGuestName, guestLabel, guestRecipes, guestStats, mergeGuests, normEmail, GUEST_NAME_MAX } from './guests';
import type { BarState } from './types';

describe('гости', () => {
  it('normEmail: нижний регистр, пробелы, отказ для не-email и «/»', () => {
    expect(normEmail('  Anna@Mail.COM ')).toBe('anna@mail.com');
    expect(normEmail('anna')).toBeNull();
    expect(normEmail('a/b@x.com')).toBeNull();
    expect(normEmail('')).toBeNull();
  });

  it('cleanGuestName: пробелы, длина, пустое → null', () => {
    expect(cleanGuestName('  Анна   Петровна ')).toBe('Анна Петровна');
    expect(cleanGuestName('   ')).toBeNull();
    expect(cleanGuestName(undefined)).toBeNull();
    expect(cleanGuestName('x'.repeat(100))).toHaveLength(GUEST_NAME_MAX);
  });

  it('guestLabel: своё имя важнее имени от владельца, затем email', () => {
    expect(guestLabel({ email: 'a@x.com', name: 'Аня', own: 'Анна' })).toBe('Анна');
    expect(guestLabel({ email: 'a@x.com', name: 'Аня' })).toBe('Аня');
    expect(guestLabel({ email: 'a@x.com' })).toBe('a@x.com');
  });

  it('mergeGuests: порядок из бара, имена из документов, мусор отбрасывается', () => {
    const r = mergeGuests(['b@x.com', 'a@x.com', 'b@x.com', 5], [
      { email: 'a@x.com', name: '  Аня ', own: '' },
      { email: 'z@x.com', name: 'Лишний' },
    ]);
    expect(r).toEqual([{ email: 'b@x.com' }, { email: 'a@x.com', name: 'Аня' }]);
    expect(mergeGuests(undefined, [])).toEqual([]);
  });

  it('guestRecipes: только то, что можно приготовить сейчас', () => {
    const st: BarState = {
      v: 1,
      ing: { gin: { n: 'Джин', u: 'мл', c: 'strong' }, ton: { n: 'Тоник', u: 'мл', c: 'mix' } },
      stock: [{ id: 'S1', name: 'Джин', ing: 'gin', amt: 500, size: 700 }],
      rec: [
        { id: 'R2', name: 'Джин-тоник', kind: 'Лонг', how: '', items: [{ i: 'gin', a: 50, o: false }, { i: 'ton', a: 150, o: false }] },
        { id: 'R1', name: 'Джин', kind: 'Шот', how: '', items: [{ i: 'gin', a: 40, o: false }] },
        { id: 'R3', name: 'Джин с лаймом', kind: 'Шот', how: '', items: [{ i: 'gin', a: 40, o: false }, { i: 'ton', a: 5, o: true }] },
      ],
      shop: [],
      log: [],
    } as BarState;
    expect(guestRecipes(st).map((r) => r.id)).toEqual(['R1', 'R3']);
  });

  it('guestStats: коктейли отдельно от шотов, вина — разные и в наличии', () => {
    const st = {
      v: 1,
      ing: { gin: { n: 'Джин', u: 'мл', c: 'strong' }, wr: { n: 'Красное вино', u: 'мл', c: 'wine' } },
      stock: [
        { id: 'S1', name: 'Джин', ing: 'gin', amt: 500, size: 700 },
        { id: 'W1', name: 'Merlot', ing: 'wr', amt: 750, size: 750 },
        { id: 'W2', name: ' merlot ', ing: 'wr', amt: 300, size: 750 },
        { id: 'W3', name: 'Pinot', ing: 'wr', amt: 0, size: 750 },
        { id: 'W4', name: 'Rioja', ing: 'wr', amt: 100, size: 750 },
      ],
      rec: [
        { id: 'R1', name: 'Шот джина', kind: 'Шот', how: '', items: [{ i: 'gin', a: 40, o: false }] },
        { id: 'R2', name: 'Мартини', kind: 'Коктейль', how: '', items: [{ i: 'gin', a: 60, o: false }] },
        { id: 'R3', name: 'Лонг', kind: 'Лонг', how: '', items: [{ i: 'gin', a: 50, o: false }] },
        { id: 'R4', name: 'Много джина', kind: 'Коктейль', how: '', items: [{ i: 'gin', a: 900, o: false }] },
      ],
      shop: [],
      log: [],
    } as unknown as BarState;
    expect(guestStats(st)).toEqual({ cocktails: 2, shots: 1, wines: 2 });
  });
});
