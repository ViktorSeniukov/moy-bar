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
    query: (r: Ref) => r,
    where: () => ({}),
    orderBy: () => ({}),
    limit: () => ({}),
    getDocs: () =>
      Promise.resolve({
        docs: h.bars.map((b) => ({ id: b.id, data: () => b.data })),
        metadata: { fromCache: false },
      }),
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

const ING = { gin: { n: 'Джин', u: 'мл', c: 'strong' } };
const remoteStock: StockItem[] = [{ size: 700, amt: 500, ing: 'gin', name: 'Beefeater', id: 'S1' } as StockItem];
const remoteRec: Recipe[] = [{ id: 'R1', name: 'Джин', kind: 'Шот', how: '', items: [{ i: 'gin', a: 40, o: false }] }];
const remoteLog: LogEntry[] = [{ id: 'L1', t: 1, k: 'buy', txt: 'Купил', ch: [] }];

describe('cloud engine (поддельный Firebase)', () => {
  beforeAll(async () => {
    h.bars = [
      { id: 'mine', data: { name: 'Мой бар', owner: 'u1', members: ['a@x.com'] } },
      { id: 'shared', data: { name: 'Бар друга', owner: 'u2', members: ['b@x.com', 'a@x.com'] } },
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

  it('вход: выбирает чужой бар, подписывается и применяет снимки без записи', async () => {
    h.authCb!({ uid: 'u1', email: 'A@x.com' });
    await flush();
    const c = useCloud.getState();
    expect(c.email).toBe('a@x.com');
    expect(c.currentBarId).toBe('shared');
    expect(c.bars.map((b) => b.id)).toEqual(['mine', 'shared']);
    expect(localStorage.getItem('homebar.bar')).toBe('shared');
    expect([...h.listeners.keys()].sort()).toEqual(['bars/shared', 'bars/shared/log', 'bars/shared/rec', 'bars/shared/stock']);

    h.listeners.get('bars/shared')!.next(docSnap({ name: 'Бар друга', owner: 'u2', members: ['b@x.com', 'a@x.com'], ing: ING, shop: ['gin'] }));
    expect(useCloud.getState().status).toBe('loading');
    h.listeners.get('bars/shared/stock')!.next(qSnap(remoteStock));
    h.listeners.get('bars/shared/rec')!.next(qSnap(remoteRec));
    h.listeners.get('bars/shared/log')!.next(qSnap(remoteLog));

    const st = useCloud.getState();
    expect(st.status).toBe('ready');
    expect(st.isOwner).toBe(false);
    expect(st.members).toEqual(['b@x.com', 'a@x.com']);
    const b = pickState(useBar.getState());
    expect(b.stock.map((s) => s.id)).toEqual(['S1']);
    expect(b.shop).toEqual(['gin']);
    expect(h.writes).toEqual([]);
  });

  it('локальное списание — increment; эхо с сервера не пишет снова', async () => {
    const logId = useBar.getState().applyDeltas([{ id: 'S1', d: -40 }], 'Выпил', 'use');
    await flush();
    expect(h.writes).toHaveLength(1);
    const ops = h.writes[0];
    expect(ops).toContainEqual({ kind: 'update', path: 'bars/shared/stock/S1', data: { amt: { inc: -40 } } });
    expect(ops.find((o) => o.path === `bars/shared/log/${logId}`)?.kind).toBe('set');

    // эхо сервера (с другим порядком ключей) — ничего не пишем
    const echoLog = useBar.getState().log.map((l) => ({ ...l }));
    h.listeners.get('bars/shared/stock')!.next(qSnap([{ id: 'S1', name: 'Beefeater', ing: 'gin', amt: 460, size: 700 }]));
    h.listeners.get('bars/shared/log')!.next(qSnap(echoLog));
    await flush();
    expect(h.writes).toHaveLength(1);
  });

  it('чужое изменение на сервере применяется без записи', async () => {
    h.listeners.get('bars/shared/stock')!.next(qSnap([{ id: 'S1', name: 'Beefeater', ing: 'gin', amt: 100, size: 700 }]));
    await flush();
    expect(useBar.getState().stock[0].amt).toBe(100);
    expect(h.writes).toHaveLength(1);
  });

  it('удаление позиции — delete, рецепт — set', async () => {
    useBar.getState().deleteStockItem('S1');
    await flush();
    const ops = h.writes[1];
    expect(ops).toContainEqual({ kind: 'delete', path: 'bars/shared/stock/S1' });
    expect(ops.some((o) => o.path.startsWith('bars/shared/log/') && o.kind === 'set')).toBe(true);
  });

  it('добавление участника проверяет email', async () => {
    const n = h.writes.length;
    expect(await useCloud.getState().addMember('плохой')).toBe(false);
    expect(await useCloud.getState().addMember(' New@X.com ')).toBe(true);
    expect(h.writes[n]).toEqual([{ kind: 'update', path: 'bars/shared', data: { members: { union: ['new@x.com'] } } }]);
  });

  it('permission-denied — сбрасывает выбранный бар и открывает заново', async () => {
    h.listeners.get('bars/shared/stock')!.err({ code: 'permission-denied' });
    await flush();
    // сохранённый бар сброшен → снова выбран чужой ('shared'), подписки пересозданы
    expect(useCloud.getState().status).toBe('loading');
    expect(h.listeners.has('bars/shared/stock')).toBe(true);
  });

  it('другая ошибка — статус error с текстом', () => {
    h.listeners.get('bars/shared/rec')!.err({ code: 'unavailable' });
    expect(useCloud.getState().status).toBe('error');
    expect(useCloud.getState().err).toBe('Связь с облаком потеряна: unavailable');
  });
});
