import { fmt, r3 } from '../lib/format';
import { DEFAULT_INGREDIENTS } from './seed';
import type { BarState, Delta, Ingredient, IngredientMap, IngKey, LogEntry, Recipe, StockItem } from './types';
import { cleanFridgeFields } from './fridge';
import { addIce } from './ice';
import { WINE_KINDS, cleanWineInfo } from './wine';

const EPS = 1e-9;
const DAY = 864e5;
/** Порог «на исходе»: меньше 20% бутылки. */
export const LOW_RATIO = 0.2;
/** Максимум записей в журнале. */
export const LOG_LIMIT = 500;

/** Сколько всего есть ингредиента (сумма по всем позициям). */
export function have(state: BarState, ing: IngKey): number {
  return state.stock.reduce((a, s) => (s.ing === ing ? a + s.amt : a), 0);
}

/** Описание ингредиента; неизвестный ключ → {n:key, u:'мл', c:'fresh'}. */
export function ingredientOf(state: BarState, key: IngKey): Ingredient {
  return state.ing[key] ?? { n: key, u: 'мл', c: 'fresh' };
}

/** Недостающие обязательные ингредиенты рецепта на mult порций (уникальные, в порядке рецепта). */
export function missing(state: BarState, r: Recipe, mult = 1): IngKey[] {
  return [...new Set(r.items.filter((x) => !x.o && have(state, x.i) + EPS < x.a * mult).map((x) => x.i))];
}

/** Списания для приготовления: по каждому ингредиенту сначала из позиций с меньшим остатком (amt>0). */
/** Выбор бутылки по ингредиенту: из какой позиции склада списывать в первую очередь. */
export type SourcePick = Partial<Record<IngKey, string>>;

/** Позиции склада, из которых можно списать ингредиент (остаток > 0), сначала с меньшим остатком. */
export function stockSources(state: BarState, ing: IngKey): StockItem[] {
  return state.stock.filter((s) => s.ing === ing && s.amt > 0).sort((a, b) => a.amt - b.amt);
}

/**
 * Что спишется при приготовлении. По умолчанию — сначала из позиций с меньшим остатком.
 * Если для ингредиента выбрана бутылка (`pick`), списываем сначала из неё, нехватку добираем из остальных.
 */
export function recipeDeductions(state: BarState, r: Recipe, mult: number, pick: SourcePick = {}): Delta[] {
  const ch: Delta[] = [];
  const left = new Map(state.stock.map((s) => [s.id, s.amt]));
  for (const it of r.items) {
    let need = it.a * mult;
    const all = stockSources(state, it.i);
    const first = all.find((s) => s.id === pick[it.i]);
    const src = first ? [first, ...all.filter((s) => s !== first)] : all;
    for (const s of src) {
      if (need <= 0) break;
      const t = Math.min(left.get(s.id) ?? 0, need);
      if (t <= 0) continue;
      ch.push({ id: s.id, d: -t });
      left.set(s.id, (left.get(s.id) ?? 0) - t);
      need -= t;
    }
  }
  return ch;
}

/** Применяет изменения: остаток ≥0, округление r3; applied — фактически случившиеся изменения. */
export function applyDeltas(stock: StockItem[], ch: Delta[]): { stock: StockItem[]; applied: Delta[] } {
  const next = stock.map((s) => ({ ...s }));
  const applied: Delta[] = [];
  for (const c of ch) {
    const s = next.find((x) => x.id === c.id);
    if (!s) continue;
    const nv = Math.max(0, r3(s.amt + c.d));
    if (nv !== s.amt) applied.push({ id: s.id, d: r3(nv - s.amt) });
    s.amt = nv;
  }
  return { stock: next, applied };
}

/** Откатывает изменения (для «Отменить»): amt - d, не ниже 0. */
export function revertDeltas(stock: StockItem[], ch: Delta[]): StockItem[] {
  const next = stock.map((s) => ({ ...s }));
  for (const c of ch) {
    const s = next.find((x) => x.id === c.id);
    if (s) s.amt = Math.max(0, r3(s.amt - c.d));
  }
  return next;
}

export interface BuyRecommendation {
  ing: IngKey;
  /** Рецепты, которые откроет одна эта покупка. */
  unlocks: string[];
  /** Рецепты, где не хватает ещё одного ингредиента (others). */
  near: { name: string; others: IngKey[] }[];
}

/** «Что открыть одной покупкой»: рецепты, где не хватает 1–2 ингредиентов. Сортировка: unlocks desc, near desc. */
export function buyRecommendations(state: BarState): BuyRecommendation[] {
  const map = new Map<IngKey, BuyRecommendation>();
  for (const r of state.rec) {
    const m = missing(state, r);
    if (!m.length || m.length > 2) continue;
    for (const i of m) {
      let o = map.get(i);
      if (!o) {
        o = { ing: i, unlocks: [], near: [] };
        map.set(i, o);
      }
      if (m.length === 1) o.unlocks.push(r.name);
      else o.near.push({ name: r.name, others: m.filter((x) => x !== i) });
    }
  }
  return [...map.values()].sort((a, b) => b.unlocks.length - a.unlocks.length || b.near.length - a.near.length);
}

/** Уровень позиции: кончилось / на исходе (<20% бутылки) / нормально. */
export function stockLevel(item: StockItem): 'ok' | 'low' | 'out' {
  if (item.amt <= 0) return 'out';
  if (item.size && item.amt / item.size < LOW_RATIO) return 'low';
  return 'ok';
}

/** Позиции, которые кончились или на исходе. */
export function lowStock(state: BarState): StockItem[] {
  return state.stock.filter((s) => stockLevel(s) !== 'ok');
}

/** Можно ли приготовить рецепт сейчас (на одну порцию). */
export function canMake(state: BarState, r: Recipe): boolean {
  return missing(state, r).length === 0;
}

/** Статистика за 30 дней: приготовлено, мл крепкого, любимый рецепт [имя, раз]. */
export function statsLast30(state: BarState, now: number): { made: number; strongMl: number; favorite?: [string, number] } {
  const recent = state.log.filter((e) => !e.u && now - e.t < 30 * DAY);
  const m30 = recent.filter((e) => e.k === 'mk');
  const cnt = new Map<string, number>();
  for (const e of m30) {
    const n = e.txt.replace(/^Приготовил: /, '').replace(/ ×\d+$/, '');
    cnt.set(n, (cnt.get(n) ?? 0) + 1);
  }
  const favorite = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0];
  const strongMl = recent
    .filter((e) => e.k === 'mk' || e.k === 'use')
    .reduce(
      (a, e) =>
        a +
        e.ch.reduce((b, c) => {
          const s = state.stock.find((x) => x.id === c.id);
          if (!s) return b;
          const i = ingredientOf(state, s.ing);
          return b + (i.c === 'strong' && i.u === 'мл' ? -c.d : 0);
        }, 0),
      0,
    );
  return favorite ? { made: m30.length, strongMl, favorite } : { made: m30.length, strongMl };
}

/** Рецепты для списка: по числу недостающих, затем по имени (ru). */
export function sortRecipesForList(state: BarState, recipes: Recipe[]): { r: Recipe; miss: number }[] {
  return recipes
    .map((r) => ({ r, miss: missing(state, r).length }))
    .sort((a, b) => a.miss - b.miss || a.r.name.localeCompare(b.r.name, 'ru'));
}

/* ---------- тексты журнала (как в первой версии) ---------- */

/** «Выпил 50 мл: Bombay Sapphire» (количество ограничено остатком). */
export function drinkLogText(state: BarState, item: StockItem, v: number): string {
  return `Выпил ${fmt(Math.min(v, item.amt))} ${ingredientOf(state, item.ing).u}: ${item.name}`;
}

/** «Купил 700 мл: Bombay Sapphire». */
export function buyLogText(state: BarState, item: StockItem, v: number): string {
  return `Купил ${fmt(v)} ${ingredientOf(state, item.ing).u}: ${item.name}`;
}

/** «Приготовил: Негрони» / «Приготовил: Негрони ×2». */
export function makeLogText(r: Recipe, mult: number): string {
  return `Приготовил: ${r.name}${mult > 1 ? ' ×' + mult : ''}`;
}

/* ---------- импорт ---------- */

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

/**
 * Проверка формата (как в первой версии): объект с массивами stock, rec и объектом ing.
 * shop/log могут отсутствовать — их заполняет normalizeBarState.
 */
export function isValidBarState(x: unknown): x is BarState {
  return isObj(x) && Array.isArray(x.stock) && Array.isArray(x.rec) && isObj(x.ing);
}

/**
 * Миграция справочника под раздел «Вино» (идемпотентна, вход не меняет):
 * недостающие встроенные виды вина добавляются, пользовательские записи не перезаписываются;
 * `prosecco` из старого раздела 'liq' переезжает в 'wine' (название сохраняется).
 */
export function migrateIngredients(ing: IngredientMap): IngredientMap {
  const next: IngredientMap = { ...ing };
  for (const k of WINE_KINDS) {
    const cur = next[k];
    if (!cur) {
      const [n, u, c] = DEFAULT_INGREDIENTS[k];
      next[k] = { n, u, c };
    } else if (k === 'prosecco' && isObj(cur) && cur.c === 'liq') {
      next[k] = { ...cur, c: 'wine' };
    }
  }
  return next;
}

/** Позиция склада: поле `wine` приводится через cleanWineInfo, пустое — удаляется; поля холодильника — через cleanFridgeFields. */
function migrateStockItem(s: StockItem): StockItem {
  if (!isObj(s)) return s;
  const f = cleanFridgeFields(s);
  if (!('wine' in f)) return f;
  const { wine, ...rest } = f;
  const w = cleanWineInfo(wine);
  return w ? { ...rest, wine: w } : rest;
}

/** Максимальная длина имени автора записи журнала. */
export const LOG_AUTHOR_MAX = 60;

/** Имя автора записи журнала: обрезка пробелов и длины; пустое или не строка — undefined. */
export function cleanLogAuthor(x: unknown): string | undefined {
  if (typeof x !== 'string') return undefined;
  const v = x.trim().slice(0, LOG_AUTHOR_MAX).trim();
  return v || undefined;
}

/** Запись журнала: некорректное поле `by` отбрасывается (сама запись остаётся). */
function migrateLogEntry(e: LogEntry): LogEntry {
  if (!isObj(e) || !('by' in e)) return e;
  const { by, ...rest } = e;
  const v = cleanLogAuthor(by);
  return v ? { ...rest, by: v } : rest;
}

/**
 * Приводит импортированные/загруженные данные к BarState (shop/log по умолчанию []), null если формат не тот.
 * Используется при чтении localStorage, импорте JSON и данных из облака; заодно мигрирует данные
 * под раздел «Вино» (см. migrateIngredients, cleanWineInfo). Идемпотентна, вход не мутирует.
 */
export function normalizeBarState(x: unknown): BarState | null {
  if (!isValidBarState(x)) return null;
  const raw = x as unknown as Record<string, unknown>;
  return {
    ...x,
    v: 1,
    ing: migrateIngredients(x.ing),
    stock: x.stock.map(migrateStockItem),
    shop: Array.isArray(raw.shop) ? (raw.shop as IngKey[]) : [],
    log: Array.isArray(raw.log) ? (raw.log as BarState['log']).map(migrateLogEntry) : [],
  };
}

/**
 * Разбор полного состояния (localStorage, резервная копия JSON); null, если не JSON или не тот формат.
 * Данные здесь целиком, поэтому заодно — одноразовая миграция под лёд (addIce). В облаке её делает cloud.ts,
 * когда бар загружен полностью: normalizeBarState видит и частичные данные, туда миграцию класть нельзя.
 */
export function parseBarState(json: string): BarState | null {
  try {
    const s = normalizeBarState(JSON.parse(json));
    return s && (addIce(s) ?? s);
  } catch {
    return null;
  }
}
