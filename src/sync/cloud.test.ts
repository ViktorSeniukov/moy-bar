/**
 * Движок облака на поддельном Firebase: проверяем выбор бара, применение снимков
 * без петли записи и формат записей (increment / set / delete).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

type Data = Record<string, unknown>;
interface Ref {
  path: string;
  id: string;
}
interface Op {
  kind: 'set' | 'update' | 'delete';
  path: string;
  data?: Data;
}

const h = vi.hoisted(() => {
  const state = {
    listeners: new Map<string, { next: (s: unknown) => void; err: (e: unknown) => void }>(),
    writes: [] as Op[][],
    authCb: null as ((u: unknown) => void) | null,
    bars: [] as { id: string; data: Data }[],
  };
  return state;
});

vi.mock('firebase/app', () => ({
  getApps: () => [],
  getApp: () => ({}),
  initializeApp: () => ({}),
}));

vi.mock('firebase/auth', () => ({
  getAuth: () => ({}),
  getRedirectResult: () => Promise.resolve(null),
  onAuthStateChanged: (_a: unknown, cb: (u: unknown) => void) => {
    h.authCb = cb;
    return () => {};
  },
  GoogleAuthProvider: class {
    setCustomParameters() {}
  },
  signInWithPopup: () => Promise.resolve(),
  signInWithRedirect: () => Promise.resolve(),
  signOut: () => Promise.resolve(),
}));

vi.mock('firebase/firestore', () => {
  const join = (base: unknown, parts: string[]): string => {
    const p = base && typeof base === 'object' && 'path' in base ? [(base as Ref).path] : [];
    return [...p, ...parts].join('/');
  };
  const mk = (path: string): Ref => ({ path, id: path.split('/').pop() ?? '' });
  const batch = () => {
    const ops: Op[] = [];
    return {
      set: (r: Ref, data: Data) => ops.push({ kind: 'set', path: r.path, data }),
      update: (r: Ref, data: Data) => ops.push({ kind: 'update', path: r.path, data }),
      delete: (r: Ref) => ops.push({ kind: 'delete', path: r.path }),
      commit: () => {
        h.writes.push(ops);
        return Promise.resolve();
      },
    };
  };
  return {
    initializeFirestore: () => ({}),
    getFirestore: () => ({}),
    persistentLocalCache: () => ({}),
    persistentMultipleTabManager: () => ({}),
    collection: (base: unknown, ...parts: string[]) => mk(join(base, parts)),
    doc: (base: unknown, ...parts: string[]) => mk(parts.length ? join(base, parts) : join(base, ['newbar'])),
    query: (r: Ref, ...w: unknown[]) => ({ ...r, w }),
    where: (field: string, op: string, value: unknown) => ({ field, op, value }),
    orderBy: () => ({}),
    limit: () => ({}),
    getDocs: (q: { w?: { field: string; op: string; value: unknown }[] }) => {
      const w = (q.w ?? [])[0];
      const hit = (d: Data) =>
        !w ||
        (w.op === '==' && d[w.field] === w.value) ||
        (w.op === 'array-contains' && Array.isArray(d[w.field]) && (d[w.field] as unknown[]).includes(w.value));
      return Promise.resolve({
        docs: h.bars.filter((b) => hit(b.data)).map((b) => ({ id: b.id, data: () => b.data })),
        metadata: { fromCache: false },
      });
    },
    onSnapshot: (r: Ref, next: (s: unknown) => void, err: (e: unknown) => void) => {
      h.listeners.set(r.path, { next, err });
      return () => h.listeners.delete(r.path);
    },
    writeBatch: batch,
    setDoc: (r: Ref, data: Data) => {
      h.writes.push([{ kind: 'set', path: r.path, data }]);
      return Promise.resolve();
    },
    updateDoc: (r: Ref, data: Data) => {
      h.writes.push([{ kind: 'update', path: r.path, data }]);
      return Promise.resolve();
    },
    increment: (n: number) => ({ inc: n }),
    arrayUnion: (...v: unknown[]) => ({ union: v }),
    arrayRemove: (...v: unknown[]) => ({ remove: v }),
    deleteField: () => ({ del: true }),
  };
});

import { pickState, useBar } from '../store/barStore';
import { initCloud, useCloud } from './cloud';
import type { LogEntry, Recipe, StockItem } from '../domain/types';

const flush = () => new Promise((r) => setTimeout(r, 0));
const docSnap = (data: Data) => ({ exists: () => true, data: () => data });
const qSnap = <T extends { id: string }>(items: T[]) => ({
  docs: items.map((o) => ({ id: o.id, data: () => ({ ...o }) })),
});

/** Справочник облачного бара; лёд уже есть — значит, миграция R6 прошла и писать нечего. */
const ING = { gin: { n: 'Джин', u: 'мл', c: 'strong' }, ice: { n: 'Лёд', u: 'г', c: 'fresh' } };
const OLD_ING = { gin: { n: 'Джин', u: 'мл', c: 'strong' } };
const remoteStock: StockItem[] = [{ size: 700, amt: 500, ing: 'gin', name: 'Beefeater', id: 'S1' } as StockItem];
const remoteRec: Recipe[] = [{ id: 'R1', name: 'Джин', kind: 'Шот', how: '', items: [{ i: 'gin', a: 40, o: false }] }];
const remoteLog: LogEntry[] = [{ id: 'L1', t: 1, k: 'buy', txt: 'Купил', ch: [] }];

describe('cloud engine (поддельный Firebase)', () => {
  beforeAll(async () => {
    h.bars = [
      { id: 'mine', data: { name: 'Мой бар', owner: 'u1', ownerEmail: 'a@x.com', members: ['a@x.com', 'old@x.com'], guests: ['g@x.com'] } },
      { id: 'other', data: { name: 'Бар друга', owner: 'u2', members: ['b@x.com', 'a@x.com'] } },
    ];
    initCloud();
    initCloud(); // идемпотентно
    await flush();
    await flush();
  });
  afterAll(() => {
    localStorage.clear();
  });

  it('после загрузки ждёт входа', () => {
    expect(h.authCb).toBeTypeOf('function');
    h.authCb!(null);
    expect(useCloud.getState().status).toBe('signedout');
  });

  it('владелец: открывает свой бар (не тот, где он лишь бывший участник), подписки и снимки без записи', async () => {
    h.authCb!({ uid: 'u1', email: 'A@x.com', displayName: 'Виктор' });
    await flush();
    const c = useCloud.getState();
    expect(c.email).toBe('a@x.com');
    expect(c.currentBarId).toBe('mine');
    expect(c.role).toBe('owner');
    expect(c.bars.map((b) => b.id)).toEqual(['mine']);
    expect(localStorage.getItem('homebar.bar')).toBe('mine');
    expect([...h.listeners.keys()].sort()).toEqual(['bars/mine', 'bars/mine/guests', 'bars/mine/log', 'bars/mine/rec', 'bars/mine/stock']);

    h.listeners.get('bars/mine')!.next(docSnap({ ...h.bars[0].data, ing: ING, shop: ['gin'] }));
    expect(useCloud.getState().status).toBe('loading');
    h.listeners.get('bars/mine/stock')!.next(qSnap(remoteStock));
    h.listeners.get('bars/mine/rec')!.next(qSnap(remoteRec));
    h.listeners.get('bars/mine/log')!.next(qSnap(remoteLog));
    h.listeners.get('bars/mine/guests')!.next(qSnap([{ id: 'g@x.com', name: 'Аня', own: 'Анна' }]));

    const st = useCloud.getState();
    expect(st.status).toBe('ready');
    expect(st.isOwner).toBe(true);
    expect(st.guests).toEqual([{ email: 'g@x.com', name: 'Аня', own: 'Анна' }]);
    const b = pickState(useBar.getState());
    expect(b.stock.map((s) => s.id)).toEqual(['S1']);
    expect(b.shop).toEqual(['gin']);
    expect(h.writes).toEqual([]);
  });

  it('локальное списание — increment и автор в журнале; эхо с сервера не пишет снова', async () => {
    const logId = useBar.getState().applyDeltas([{ id: 'S1', d: -40 }], 'Выпил', 'use');
    await flush();
    expect(h.writes).toHaveLength(1);
    const ops = h.writes[0];
    expect(ops).toContainEqual({ kind: 'update', path: 'bars/mine/stock/S1', data: { amt: { inc: -40 } } });
    const logOp = ops.find((o) => o.path === `bars/mine/log/${logId}`);
    expect(logOp?.kind).toBe('set');
    expect(logOp?.data?.by).toBe('Виктор');

    const echoLog = useBar.getState().log.map((l) => ({ ...l }));
    h.listeners.get('bars/mine/stock')!.next(qSnap([{ id: 'S1', name: 'Beefeater', ing: 'gin', amt: 460, size: 700 }]));
    h.listeners.get('bars/mine/log')!.next(qSnap(echoLog));
    await flush();
    expect(h.writes).toHaveLength(1);
  });

  it('удаление позиции — delete', async () => {
    useBar.getState().deleteStockItem('S1');
    await flush();
    expect(h.writes[1]).toContainEqual({ kind: 'delete', path: 'bars/mine/stock/S1' });
  });

  it('гости: пригласить (проверка email), переименовать, убрать', async () => {
    const c = useCloud.getState();
    const n = h.writes.length;
    expect(await c.addGuest('плохой')).toBe(false);
    expect(await c.addGuest('a@x.com')).toBe(false); // это сам владелец
    expect(await c.addGuest(' New@X.com ', '  Петя ')).toBe(true);
    expect(h.writes[n]).toEqual([
      { kind: 'set', path: 'bars/mine/guests/new@x.com', data: { added: expect.any(Number), name: 'Петя' } },
      { kind: 'update', path: 'bars/mine', data: { guests: { union: ['new@x.com'] } } },
    ]);
    expect(await c.renameGuest('new@x.com', '')).toBe(true);
    expect(h.writes[n + 1]).toEqual([{ kind: 'set', path: 'bars/mine/guests/new@x.com', data: { name: { del: true } } }]);
    expect(await c.removeGuest('new@x.com')).toBe(true);
    expect(h.writes[n + 2]).toEqual([
      { kind: 'update', path: 'bars/mine', data: { guests: { remove: ['new@x.com'] } } },
      { kind: 'delete', path: 'bars/mine/guests/new@x.com' },
    ]);
    expect(await c.setMyName('Я')).toBe(false); // владелец — не гость
  });

  it('другая ошибка — статус error с текстом', () => {
    h.listeners.get('bars/mine/rec')!.err({ code: 'unavailable' });
    expect(useCloud.getState().status).toBe('error');
    expect(useCloud.getState().err).toBe('Связь с облаком потеряна: unavailable');
  });

  it('гость: только чтение, без журнала; свои локальные данные отложены', async () => {
    h.authCb!(null);
    useBar.getState().replaceAll({ v: 1, ing: ING, stock: [], rec: [], shop: [], log: remoteLog } as never);
    const n = h.writes.length;
    h.authCb!({ uid: 'u3', email: 'g@x.com', displayName: 'Аня' });
    await flush();
    const c = useCloud.getState();
    expect(c.role).toBe('guest');
    expect(c.currentBarId).toBe('mine');
    expect(localStorage.getItem('homebar.guestBackup')).toContain('L1');
    expect(useBar.getState().log).toEqual([]);
    expect([...h.listeners.keys()].sort()).toEqual(['bars/mine', 'bars/mine/guests/g@x.com', 'bars/mine/rec', 'bars/mine/stock']);

    h.listeners.get('bars/mine')!.next(docSnap({ ...h.bars[0].data, ing: ING, shop: [] }));
    h.listeners.get('bars/mine/stock')!.next(qSnap(remoteStock));
    h.listeners.get('bars/mine/rec')!.next(qSnap(remoteRec));
    h.listeners.get('bars/mine/guests/g@x.com')!.next(docSnap({ name: 'Аня' }));
    expect(useCloud.getState().status).toBe('ready');
    expect(useCloud.getState().me).toEqual({ name: 'Аня' });
    expect(useCloud.getState().guests).toEqual([]);

    // гость ничего не пишет в облако, даже если стор изменился
    useBar.getState().applyDeltas([{ id: 'S1', d: -10 }], 'Выпил', 'use');
    await flush();
    expect(h.writes).toHaveLength(n);
    expect(useBar.getState().log[0].by).toBeUndefined();

    expect(await useCloud.getState().setMyName(' Анна ')).toBe(true);
    expect(h.writes[n]).toEqual([{ kind: 'update', path: 'bars/mine/guests/g@x.com', data: { own: 'Анна' } }]);
  });

  it('гостя убрали: permission-denied → «Нет доступа», свои данные возвращены', async () => {
    h.bars[0].data = { ...h.bars[0].data, guests: [] };
    for (let i = 0; i < 3; i++) {
      h.listeners.get('bars/mine')?.err({ code: 'permission-denied' });
      await flush();
    }
    expect(useCloud.getState().status).toBe('noaccess');
    expect(localStorage.getItem('homebar.guestBackup')).toBeNull();
    expect(useBar.getState().log.map((l) => l.id)).toEqual(['L1']);
  });

  it('не приглашённый: «Нет доступа», бар не создаётся', async () => {
    h.authCb!(null);
    const n = h.writes.length;
    h.authCb!({ uid: 'u9', email: 'stranger@x.com' });
    await flush();
    expect(useCloud.getState().status).toBe('noaccess');
    expect(h.writes).toHaveLength(n);
    h.authCb!(null);
    expect(useCloud.getState().status).toBe('signedout');
  });

  it('лёд (R6): владелец один раз добавляет лёд в справочник и рецепты, когда бар загружен целиком', async () => {
    h.bars[0].data = { ...h.bars[0].data, guests: ['g@x.com'] };
    h.authCb!({ uid: 'u1', email: 'a@x.com', displayName: 'Виктор' });
    await flush();
    const n = h.writes.length;
    const rec: Recipe[] = [
      ...remoteRec,
      { id: 'R2', name: 'Джин-тоник', kind: 'Лонг', how: 'Хайбол, много льда.', items: [{ i: 'gin', a: 50, o: false }] },
    ];
    h.listeners.get('bars/mine')!.next(docSnap({ ...h.bars[0].data, ing: OLD_ING, shop: [] }));
    h.listeners.get('bars/mine/stock')!.next(qSnap(remoteStock));
    await flush();
    expect(h.writes).toHaveLength(n); // бар ещё не целиком — ничего не трогаем
    h.listeners.get('bars/mine/rec')!.next(qSnap(rec));
    h.listeners.get('bars/mine/log')!.next(qSnap(remoteLog));
    await flush();
    expect(useCloud.getState().status).toBe('ready');
    expect(h.writes).toHaveLength(n + 1);
    const ops = h.writes[n];
    const meta = ops.find((o) => o.path === 'bars/mine');
    expect(meta?.kind).toBe('update');
    expect((meta?.data as { ing: Record<string, unknown> }).ing.ice).toEqual({ n: 'Лёд', u: 'г', c: 'fresh' });
    const r2 = ops.find((o) => o.path === 'bars/mine/rec/R2');
    expect(r2?.kind).toBe('set');
    expect((r2?.data as unknown as Recipe).items).toContainEqual({ i: 'ice', a: 200, o: false });
    expect(ops.some((o) => o.path === 'bars/mine/rec/R1')).toBe(false);
    h.authCb!(null);
  });
});
