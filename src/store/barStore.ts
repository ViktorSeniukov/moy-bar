import { create } from 'zustand';
import { createDemoState, createWipedState } from '../domain/demo';
import * as F from '../domain/fridge';
import { addIce } from '../domain/ice';
import * as L from '../domain/logic';
import type { BarState, Delta, FridgePrev, Ingredient, IngKey, LogEntry, LogKind, Recipe, StockItem, WineInfo } from '../domain/types';
import { cleanWineInfo, isWine } from '../domain/wine';
import { r3 } from '../lib/format';
import { uid } from '../lib/id';
import { lsGet, lsSet } from '../lib/storage';

/** Ключ localStorage — тот же, что у первой версии. */
export const STORAGE_KEY = 'homebar.v1';

export interface BarActions {
  /**
   * Применяет изменения и всегда пишет запись в журнал. Возвращает id записи для «Отменить» или null, если ничего не изменилось.
   * `fx` — заодно изменить поля холодильника; отменяется той же записью.
   * Вино без отметки «вскрыта», из которого что-то списали, отмечается вскрытым автоматически (тоже в этой записи).
   */
  applyDeltas(ch: Delta[], txt: string, kind: LogKind, fx?: F.FridgePatch[]): string | null;
  /**
   * Холодильник: убрать/достать (`fridge`), вскрыта (`opened`), свой срок (`keep`, дней); null — снять, undefined — не трогать.
   * Запись 'ed' в журнале, отменяется. Возвращает id записи или null, если ничего не изменилось (тогда без записи).
   */
  setFridge(id: string, p: Omit<F.FridgePatch, 'id'>): string | null;
  /** Отменяет запись журнала (повторная отмена — ничего не делает). */
  undo(logId: string): void;
  /**
   * «Купил новое»: позиция с amt 0, затем +amt (лог 'add', отменяемо), ing убирается из списка покупок. Возвращает id записи журнала.
   * `wine` — характеристики вина: сохраняются через cleanWineInfo и только если ингредиент из раздела «Вино».
   */
  addStockItem(p: { name: string; ing: IngKey; amt: number; size: number; wine?: WineInfo }): string;
  /**
   * «Изменить»: имя/ингредиент/объём/характеристики вина; всегда пишет запись 'ed' «Изменено: имя».
   * Возвращает id записи или null, если остаток не изменился.
   * `wine`: undefined — оставить как есть, null или пустое — удалить; хранится только у вина
   * (при смене ингредиента на не-вино поле удаляется).
   */
  updateStockItem(
    id: string,
    p: { name?: string; ing?: IngKey; amt?: number; size?: number; wine?: WineInfo | null },
  ): string | null;
  /** Удаляет позицию, запись 'del' «Удалено: X» (отмена позицию не возвращает). */
  deleteStockItem(id: string): void;
  /** Новый пользовательский ингредиент, ключ 'c_' + uid(). */
  addIngredient(i: Ingredient): IngKey;
  /** Списывает рецепт ×mult (null, если чего-то не хватает); `pick` — из какой бутылки брать ингредиент в первую очередь. */
  makeRecipe(recipeId: string, mult: number, pick?: L.SourcePick): string | null;
  /** Сохраняет рецепт (с id — изменить, без — добавить), запись 'ed'. */
  saveRecipe(r: Omit<Recipe, 'id'> & { id?: string }): void;
  /** Удаляет рецепт, запись 'del' «Рецепт удалён: X»; нет такого — ничего (отмена рецепт не возвращает). */
  deleteRecipe(id: string): void;
  addToShop(keys: IngKey[]): void;
  removeFromShop(key: IngKey): void;
  /** Полная замена (импорт, облако). */
  replaceAll(s: BarState): void;
  /** Одноразовая миграция под лёд (R6): лёд в справочник и в рецепты, где он упомянут. Без записи в журнал. */
  migrateIce(): void;
  resetDemo(): void;
  /** Склад пуст, демо-рецепты и справочник остаются; журнал — одна запись 'del' «Склад очищен». */
  wipeStock(): void;
}

export type BarStore = BarState & BarActions;

/** Только данные (без действий) — то, что сохраняется и экспортируется. */
export function pickState(s: BarState): BarState {
  return { v: 1, ing: s.ing, stock: s.stock, rec: s.rec, shop: s.shop, log: s.log };
}

/** Читает состояние из localStorage; при отсутствии/порче — демо (и сохраняет его). */
export function loadBarState(): BarState {
  const raw = lsGet(STORAGE_KEY);
  if (raw) {
    const s = L.parseBarState(raw);
    if (s) return s;
  }
  const d = createDemoState();
  saveBarState(d);
  return d;
}

/** Пишет состояние в localStorage (формат первой версии). */
export function saveBarState(s: BarState): void {
  lsSet(STORAGE_KEY, JSON.stringify(pickState(s)));
}

/** Автор новых записей журнала (имя из Google); null — не писать поле `by` (локальный режим). */
let logAuthor: string | undefined;

/** Задаёт автора новых записей журнала; вызывает облако при входе/выходе. Пробелы обрезаются, длина — до 60 символов. */
export function setLogAuthor(name: string | null): void {
  logAuthor = name == null ? undefined : L.cleanLogAuthor(name);
}

function entry(k: LogKind, txt: string, ch: Delta[], fp?: FridgePrev[]): LogEntry {
  const e: LogEntry = { id: uid(), t: Date.now(), k, txt, ch };
  if (fp?.length) e.fp = fp;
  if (logAuthor) e.by = logAuthor;
  return e;
}

function pushLog(log: LogEntry[], e: LogEntry): LogEntry[] {
  return [e, ...log].slice(0, L.LOG_LIMIT);
}

export const useBar = create<BarStore>()((set, get) => {
  /** Общая часть apply(): изменения + запись журнала. */
  const apply = (
    base: BarState,
    ch: Delta[],
    txt: string,
    kind: LogKind,
    fx: F.FridgePatch[] = [],
  ): { patch: Partial<BarState>; id: string | null } => {
    const { stock: s1, applied } = L.applyDeltas(base.stock, ch);
    // вино, из которого что-то списали, само отмечается вскрытым
    const auto = F.autoOpenPatches(base, s1, applied, Date.now()).filter((a) => !fx.some((p) => p.id === a.id && p.opened !== undefined));
    const { stock, prev } = F.applyFridge(s1, [...fx, ...auto]);
    const e = entry(kind, txt, applied, prev);
    return { patch: { stock, log: pushLog(base.log, e) }, id: applied.length || prev.length ? e.id : null };
  };

  return {
    ...loadBarState(),

    applyDeltas(ch, txt, kind, fx) {
      const { patch, id } = apply(get(), ch, txt, kind, fx);
      set(patch);
      return id;
    },

    setFridge(id, p) {
      const s = get();
      const cur = s.stock.find((x) => x.id === id);
      if (!cur) return null;
      const { stock, prev } = F.applyFridge(s.stock, [{ ...p, id }]);
      if (!prev.length) return null;
      const e = entry('ed', F.fridgeLogText(cur, p), [], prev);
      set({ stock, log: pushLog(s.log, e) });
      return e.id;
    },

    undo(logId) {
      const s = get();
      const e = s.log.find((x) => x.id === logId);
      if (!e || e.u) return;
      set({
        stock: F.revertFridge(L.revertDeltas(s.stock, e.ch), e.fp),
        log: s.log.map((x) => (x.id === logId ? { ...x, u: 1 as const } : x)),
      });
    },

    addStockItem({ name, ing, amt, size, wine }) {
      const s = get();
      const ml = L.ingredientOf(s, ing).u === 'мл';
      const nm = name.trim() || L.ingredientOf(s, ing).n;
      const item: StockItem = { id: uid(), name: nm, ing, amt: 0, size: ml ? Math.max(size || 0, amt) : 0 };
      const w = isWine(s, ing) ? cleanWineInfo(wine) : undefined;
      if (w) item.wine = w;
      const base: BarState = { ...s, stock: [...s.stock, item] };
      const { stock, applied } = L.applyDeltas(base.stock, [{ id: item.id, d: amt }]);
      const e = entry('add', `Купил: ${nm}`, applied);
      set({ stock, log: pushLog(s.log, e), shop: s.shop.filter((x) => x !== ing) });
      return e.id;
    },

    updateStockItem(id, p) {
      const s = get();
      const cur = s.stock.find((x) => x.id === id);
      if (!cur) return null;
      const ing = p.ing ?? cur.ing;
      const name = p.name?.trim() || cur.name;
      const size = L.ingredientOf(s, ing).u === 'мл' ? Math.max(0, p.size ?? cur.size) : 0;
      const w = !isWine(s, ing) ? undefined : p.wine === undefined ? cleanWineInfo(cur.wine) : cleanWineInfo(p.wine);
      const next: StockItem = { ...cur, name, ing, size };
      if (w) next.wine = w;
      else delete next.wine;
      const stock = s.stock.map((x) => (x.id === id ? next : x));
      const d = p.amt === undefined ? 0 : r3(Math.max(0, p.amt) - cur.amt);
      const { patch, id: logId } = apply({ ...s, stock }, d ? [{ id, d }] : [], `Изменено: ${name}`, 'ed');
      set(patch);
      return logId;
    },

    deleteStockItem(id) {
      const s = get();
      const cur = s.stock.find((x) => x.id === id);
      if (!cur) return;
      set({ stock: s.stock.filter((x) => x.id !== id), log: pushLog(s.log, entry('del', 'Удалено: ' + cur.name, [])) });
    },

    addIngredient(i) {
      const k = 'c_' + uid();
      set({ ing: { ...get().ing, [k]: { n: i.n.trim(), u: i.u, c: i.c } } });
      return k;
    },

    makeRecipe(recipeId, mult, pick) {
      const s = get();
      const r = s.rec.find((x) => x.id === recipeId);
      if (!r || !(mult > 0) || L.missing(s, r, mult).length) return null;
      const { patch, id } = apply(s, L.recipeDeductions(s, r, mult, pick), L.makeLogText(r, mult), 'mk');
      set(patch);
      return id;
    },

    saveRecipe(r) {
      const s = get();
      const exists = r.id !== undefined && s.rec.some((x) => x.id === r.id);
      const rec: Recipe = { id: exists && r.id ? r.id : uid(), name: r.name, kind: r.kind, how: r.how, items: r.items };
      set({
        rec: exists ? s.rec.map((x) => (x.id === rec.id ? rec : x)) : [...s.rec, rec],
        log: pushLog(s.log, entry('ed', (exists ? 'Рецепт изменён: ' : 'Новый рецепт: ') + rec.name, [])),
      });
    },

    deleteRecipe(id) {
      const s = get();
      const cur = s.rec.find((x) => x.id === id);
      if (!cur) return;
      set({ rec: s.rec.filter((x) => x.id !== id), log: pushLog(s.log, entry('del', 'Рецепт удалён: ' + cur.name, [])) });
    },

    addToShop(keys) {
      const shop = [...get().shop];
      for (const k of keys) if (k && !shop.includes(k)) shop.push(k);
      set({ shop });
    },

    removeFromShop(key) {
      set({ shop: get().shop.filter((k) => k !== key) });
    },

    replaceAll(next) {
      const n = L.normalizeBarState(next);
      if (n) set(pickState(n));
    },

    migrateIce() {
      const n = addIce(pickState(get()));
      if (n) set(pickState(n));
    },

    resetDemo() {
      set(createDemoState());
    },

    wipeStock() {
      set(createWipedState());
    },
  };
});

/** Сохраняем после каждого изменения данных. */
useBar.subscribe((s, prev) => {
  if (s.stock !== prev.stock || s.rec !== prev.rec || s.ing !== prev.ing || s.shop !== prev.shop || s.log !== prev.log) {
    saveBarState(s);
  }
});

/** Текущее состояние стора вне React. */
export function getBar(): BarStore {
  return useBar.getState();
}
