import { describe, expect, it } from 'vitest';
import type { BarState, LogEntry, StockItem } from '../domain/types';
import {
  META_KEY,
  computeOps,
  keepLocalOrder,
  lastWithCollection,
  mergeRemote,
  metaJson,
  stableStringify,
  type LastMap,
} from './diff';

const base = (): BarState => ({
  v: 1,
  ing: { gin: { n: 'Джин', u: 'мл', c: 'strong' }, lime: { n: 'Лайм', u: 'шт', c: 'fresh' } },
  stock: [
    { id: 's1', name: 'Beefeater', ing: 'gin', amt: 700, size: 700 },
    { id: 's2', name: 'Лаймы', ing: 'lime', amt: 4, size: 0 },
  ],
  rec: [{ id: 'r1', name: 'Гимлет', kind: 'Коктейль', how: 'Встряхнуть', items: [{ i: 'gin', a: 50, o: false }] }],
  shop: ['lime'],
  log: [
    { id: 'l2', t: 2000, k: 'use', txt: 'Выпил', ch: [{ id: 's1', d: -50 }] },
    { id: 'l1', t: 1000, k: 'buy', txt: 'Купил', ch: [] },
  ],
});

/** `last`, как его оставили бы снимки сервера для состояния `s`. */
function lastOf(s: BarState): LastMap {
  let last: LastMap = { [META_KEY]: metaJson(s.ing, s.shop) };
  last = lastWithCollection(last, 'stock', s.stock);
  last = lastWithCollection(last, 'rec', s.rec);
  last = lastWithCollection(last, 'log', s.log);
  return last;
}

describe('stableStringify', () => {
  it('не зависит от порядка ключей', () => {
    expect(stableStringify({ b: 1, a: { d: [1, { y: 1, x: 2 }], c: 2 } })).toBe(
      stableStringify({ a: { c: 2, d: [1, { x: 2, y: 1 }] }, b: 1 }),
    );
  });
  it('порядок элементов массива важен', () => {
    expect(stableStringify([1, 2])).not.toBe(stableStringify([2, 1]));
  });
});

describe('computeOps', () => {
  it('ничего не пишет, если совпадает с последним серверным', () => {
    const s = base();
    const { ops, last } = computeOps(s, lastOf(s), 200);
    expect(ops).toEqual([]);
    expect(last).toEqual(lastOf(s));
  });

  it('не зависит от порядка ключей в данных сервера', () => {
    const s = base();
    const remoteStock: StockItem[] = s.stock.map((o) => ({ size: o.size, amt: o.amt, ing: o.ing, name: o.name, id: o.id }));
    const last = lastWithCollection(lastOf(s), 'stock', remoteStock);
    const shuffledIng = { lime: s.ing.lime, gin: s.ing.gin };
    expect(computeOps({ ...s, ing: shuffledIng }, last, 200).ops).toEqual([]);
  });

  it('изменение только amt — increment с правильной дельтой', () => {
    const s = base();
    const last = lastOf(s);
    s.stock[0] = { ...s.stock[0], amt: 649.9 };
    const r = computeOps(s, last, 200);
    expect(r.ops).toEqual([{ type: 'increment', coll: 'stock', id: 's1', delta: -50.1 }]);
    expect(r.last['stock/s1']).toBe(stableStringify(s.stock[0]));
    // повторный вызов — уже нечего писать
    expect(computeOps(s, r.last, 200).ops).toEqual([]);
  });

  it('изменение других полей — set', () => {
    const s = base();
    const last = lastOf(s);
    s.stock[0] = { ...s.stock[0], name: 'Tanqueray', amt: 100 };
    const { ops } = computeOps(s, last, 200);
    expect(ops).toEqual([{ type: 'set', coll: 'stock', id: 's1', data: s.stock[0] }]);
  });

  it('новая позиция — set', () => {
    const s = base();
    const last = lastOf(s);
    const n: StockItem = { id: 's3', name: 'Тоник', ing: 'tonic', amt: 1000, size: 1000 };
    s.stock.push(n);
    expect(computeOps(s, last, 200).ops).toEqual([{ type: 'set', coll: 'stock', id: 's3', data: n }]);
  });

  it('удалённые позиции и рецепты — delete', () => {
    const s = base();
    const last = lastOf(s);
    s.stock = s.stock.filter((o) => o.id !== 's2');
    s.rec = [];
    const r = computeOps(s, last, 200);
    expect(r.ops).toEqual([
      { type: 'delete', coll: 'stock', id: 's2' },
      { type: 'delete', coll: 'rec', id: 'r1' },
    ]);
    expect(r.last['stock/s2']).toBeUndefined();
    expect(r.last['rec/r1']).toBeUndefined();
  });

  it('журнал никогда не удаляется', () => {
    const s = base();
    const last = lastOf(s);
    s.log = [];
    const r = computeOps(s, last, 200);
    expect(r.ops).toEqual([]);
    expect(r.last['log/l1']).toBeDefined();
  });

  it('журнал — только последние N записей', () => {
    const s = base();
    const last = lastOf(s);
    const fresh: LogEntry[] = [3, 4, 5].map((n) => ({ id: 'n' + n, t: 10000 - n, k: 'ed', txt: 't' + n, ch: [] }));
    s.log = [...fresh, ...s.log];
    const r = computeOps(s, last, 2);
    expect(r.ops).toEqual([
      { type: 'set', coll: 'log', id: 'n3', data: fresh[0] },
      { type: 'set', coll: 'log', id: 'n4', data: fresh[1] },
    ]);
  });

  it('отмена в журнале — set', () => {
    const s = base();
    const last = lastOf(s);
    s.log[0] = { ...s.log[0], u: 1 };
    expect(computeOps(s, last, 200).ops).toEqual([{ type: 'set', coll: 'log', id: 'l2', data: s.log[0] }]);
  });

  it('изменение ing или shop — update-meta', () => {
    const s = base();
    const last = lastOf(s);
    s.shop = [];
    const r = computeOps(s, last, 200);
    expect(r.ops).toEqual([{ type: 'update-meta', data: { ing: s.ing, shop: [] } }]);
    expect(r.last[META_KEY]).toBe(metaJson(s.ing, []));

    const s2 = base();
    s2.ing = { ...s2.ing, c_x: { n: 'Своё', u: 'г', c: 'mix' } };
    expect(computeOps(s2, last, 200).ops.map((o) => o.type)).toEqual(['update-meta']);
  });

  it('пустой last (новый бар) — всё пишется через set, без increment', () => {
    const s = base();
    const { ops } = computeOps(s, {}, 200);
    expect(ops.map((o) => o.type)).toEqual(['update-meta', 'set', 'set', 'set', 'set', 'set']);
  });

  it('не меняет входной last', () => {
    const s = base();
    const last = lastOf(s);
    const copy = { ...last };
    s.stock = [];
    computeOps(s, last, 200);
    expect(last).toEqual(copy);
  });

  it('undefined-поля не считаются изменением', () => {
    const s = base();
    const last = lastOf(s);
    s.log[0] = { ...s.log[0], u: undefined };
    const { ops } = computeOps(s, last, 200);
    // stableStringify тоже выбрасывает undefined — значит, записывать нечего
    expect(ops).toEqual([]);
  });
});

describe('снимки и отсутствие петли записи', () => {
  it('применение удалённого состояния не порождает записей', () => {
    const local = base();
    // на сервере кто-то выпил и поменял порядок/ключи
    const remoteStock: StockItem[] = [
      { size: 0, amt: 3, ing: 'lime', name: 'Лаймы', id: 's2' },
      { size: 700, amt: 650, ing: 'gin', name: 'Beefeater', id: 's1' },
    ];
    const last = lastWithCollection(lastOf(local), 'stock', remoteStock);
    const merged = mergeRemote(local, { stock: remoteStock });
    expect(merged).not.toBeNull();
    expect(merged!.stock.map((o) => o.id)).toEqual(['s1', 's2']); // локальный порядок сохранён
    expect(computeOps(merged!, last, 200).ops).toEqual([]);
  });

  it('mergeRemote возвращает null, если ничего не поменялось', () => {
    const s = base();
    const reordered = [...s.stock].reverse();
    expect(mergeRemote(s, { stock: reordered, shop: [...s.shop] })).toBeNull();
  });

  it('журнал с сервера сортируется по времени, новые сверху', () => {
    const s = base();
    const merged = mergeRemote(s, { log: [...s.log].reverse() });
    expect(merged).toBeNull();
    const extra: LogEntry = { id: 'l3', t: 3000, k: 'ed', txt: 'x', ch: [] };
    expect(mergeRemote(s, { log: [s.log[1], extra, s.log[0]] })!.log.map((l) => l.id)).toEqual(['l3', 'l2', 'l1']);
  });

  it('keepLocalOrder: известные — в локальном порядке, новые — в конце', () => {
    const a = (id: string) => ({ id });
    expect(keepLocalOrder([a('x'), a('y'), a('z')], [a('n'), a('z'), a('x')]).map((o) => o.id)).toEqual(['x', 'z', 'n']);
  });
});
