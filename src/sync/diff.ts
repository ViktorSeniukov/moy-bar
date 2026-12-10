/**
 * Чистая часть синхронизации: стабильный JSON, вычисление операций записи
 * относительно последнего известного серверного состояния и помощники для снимков.
 * Без Firebase и браузерных API — покрыто тестами.
 */
import type { BarState, IngKey, IngredientMap, LogEntry, Recipe, StockItem } from '../domain/types';

export type CollName = 'stock' | 'rec' | 'log';

/** Данные бара, которые синхронизируются. */
export type SyncData = Pick<BarState, 'ing' | 'shop' | 'stock' | 'rec' | 'log'>;

/** Последнее известное серверное состояние: `meta` и `coll/id` → стабильный JSON. */
export type LastMap = Record<string, string>;

export type JsonObject = { [k: string]: JsonValue };
export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject;

export type SyncOp =
  | { type: 'update-meta'; data: { ing: IngredientMap; shop: IngKey[] } }
  | { type: 'set'; coll: CollName; id: string; data: JsonObject }
  | { type: 'increment'; coll: 'stock'; id: string; delta: number }
  | { type: 'delete'; coll: 'stock' | 'rec'; id: string };

export const META_KEY = 'meta';

const r3 = (n: number): number => Math.round(n * 1000) / 1000;

/** JSON с отсортированными ключами объектов — не зависит от порядка полей. */
export function stableStringify(v: unknown): string {
  return JSON.stringify(v, (_k, val: unknown) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      const src = val as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(src).sort()) out[key] = src[key];
      return out;
    }
    return val;
  });
}

/** Глубокая копия без `undefined` (Firestore их не принимает). */
export function clean<T>(o: T): T {
  return JSON.parse(JSON.stringify(o)) as T;
}

export function metaJson(ing: IngredientMap, shop: IngKey[]): string {
  return stableStringify({ ing, shop });
}

const key = (c: CollName, id: string): string => `${c}/${id}`;

function itemsOf(state: SyncData, c: CollName, logLimit: number): { id: string }[] {
  if (c === 'log') return state.log.slice(0, logLimit);
  return c === 'stock' ? state.stock : state.rec;
}

/**
 * Что записать в облако, чтобы оно совпало с `state`.
 * Изменение только `amt` у позиции склада — `increment`, чтобы одновременные списания складывались.
 * Удаления — только для склада и рецептов; журнал не удаляется никогда.
 */
export function computeOps(
  state: SyncData,
  last: LastMap,
  logLimit: number,
): { ops: SyncOp[]; last: LastMap } {
  const next: LastMap = { ...last };
  const ops: SyncOp[] = [];

  const m = metaJson(state.ing, state.shop);
  if (m !== next[META_KEY]) {
    ops.push({ type: 'update-meta', data: { ing: clean(state.ing), shop: clean(state.shop) } });
    next[META_KEY] = m;
  }

  for (const c of ['stock', 'rec', 'log'] as const) {
    const seen = new Set<string>();
    for (const o of itemsOf(state, c, logLimit)) {
      const k = key(c, o.id);
      const j = stableStringify(o);
      const prev = next[k];
      seen.add(k);
      if (j === prev) continue;
      if (c === 'stock' && prev !== undefined) {
        const p = JSON.parse(prev) as StockItem;
        const cur = o as StockItem;
        if (stableStringify({ ...p, amt: cur.amt }) === j) {
          ops.push({ type: 'increment', coll: 'stock', id: o.id, delta: r3(cur.amt - p.amt) });
          next[k] = j;
          continue;
        }
      }
      ops.push({ type: 'set', coll: c, id: o.id, data: clean(o) as unknown as JsonObject });
      next[k] = j;
    }
    if (c !== 'log') {
      const prefix = c + '/';
      for (const k of Object.keys(next)) {
        if (k.startsWith(prefix) && !seen.has(k)) {
          ops.push({ type: 'delete', coll: c, id: k.slice(prefix.length) });
          delete next[k];
        }
      }
    }
  }
  return { ops, last: next };
}

/** Заменить в `last` все ключи коллекции на пришедшие с сервера. */
export function lastWithCollection(last: LastMap, c: CollName, items: readonly { id: string }[]): LastMap {
  const prefix = c + '/';
  const next: LastMap = {};
  for (const [k, v] of Object.entries(last)) if (!k.startsWith(prefix)) next[k] = v;
  for (const o of items) next[key(c, o.id)] = stableStringify(o);
  return next;
}

/**
 * Удалённые элементы в порядке, привычном пользователю: сначала в локальном порядке,
 * новые — в конце (в порядке сервера).
 */
export function keepLocalOrder<T extends { id: string }>(local: readonly T[], remote: readonly T[]): T[] {
  const pos = new Map<string, number>();
  local.forEach((o, i) => pos.set(o.id, i));
  const known = remote.filter((o) => pos.has(o.id)).sort((a, b) => pos.get(a.id)! - pos.get(b.id)!);
  const fresh = remote.filter((o) => !pos.has(o.id));
  return [...known, ...fresh];
}

export function sortLog(log: readonly LogEntry[]): LogEntry[] {
  return [...log].sort((a, b) => b.t - a.t);
}

/** Собрать новое состояние из текущего и пришедших частей; `null`, если ничего не поменялось. */
export function mergeRemote(cur: BarState, patch: Partial<SyncData>): BarState | null {
  const next: BarState = {
    v: 1,
    ing: patch.ing ?? cur.ing,
    shop: patch.shop ?? cur.shop,
    stock: patch.stock ? keepLocalOrder<StockItem>(cur.stock, patch.stock) : cur.stock,
    rec: patch.rec ? keepLocalOrder<Recipe>(cur.rec, patch.rec) : cur.rec,
    log: patch.log ? sortLog(patch.log) : cur.log,
  };
  const same = (['ing', 'shop', 'stock', 'rec', 'log'] as const).every(
    (f) => next[f] === cur[f] || stableStringify(next[f]) === stableStringify(cur[f]),
  );
  return same ? null : next;
}
