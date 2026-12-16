/**
 * Холодильник: отметка «в холодильнике», «вскрыта» и срок для начатых бутылок.
 * Чистые функции, без React и браузерных API; время передаётся параметром `now` (ms epoch).
 */
import { plural } from '../lib/format';
import type { BarState, FridgePrev, StockItem } from './types';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

/** Вид напитка для срока после вскрытия. */
export type ShelfKind = 'beer' | 'sparkling' | 'white' | 'red' | 'fortified' | 'vermouth' | 'strong';

/** Сроки по умолчанию: подпись и «предупреждать после», дней (null — не предупреждать). Таблица из дорожной карты R2. */
export const SHELF: Record<ShelfKind, { label: string; days: number | null }> = {
  beer: { label: 'Пиво', days: 2 },
  sparkling: { label: 'Игристое', days: 3 },
  white: { label: 'Белое и розовое вино', days: 3 },
  red: { label: 'Красное вино', days: 5 },
  fortified: { label: 'Креплёное и десертное', days: 28 },
  vermouth: { label: 'Вермут', days: 60 },
  strong: { label: 'Крепкий алкоголь', days: null },
};

/** Встроенные ингредиенты с известным видом. */
const BUILTIN: Record<string, ShelfKind> = {
  prosecco: 'sparkling',
  wine_white: 'white',
  wine_rose: 'white',
  wine_orange: 'white',
  wine_red: 'red',
  verm_r: 'vermouth',
  verm_d: 'vermouth',
};

/** Пользовательские ингредиенты и позиции — по словам в названии (порядок важен: игристое раньше цвета). */
const BY_NAME: [RegExp, ShelfKind][] = [
  [/игрист|просекк|prosecco|шампан|champagne|\bcava\b|(^|\s)кава(\s|$)|crémant|креман|ламбруск|lambrusco|брют|\bbrut\b/i, 'sparkling'],
  [/портвейн|\bport(o|wein)?\b|херес|sherry|марсал|marsala|мадер|madeira|десертн|креплён|креплен/i, 'fortified'],
  [/вермут|vermouth/i, 'vermouth'],
  [/пив|\bbeer\b|лагер|\blager\b|(^|\s)эль(\s|$)|\bale\b|стаут|stout|портер|porter|\bipa\b|пилснер|pilsner|weiss|вайс/i, 'beer'],
];

const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** Вид напитка позиции для срока после вскрытия; undefined — не знаем (срок можно задать у позиции). */
export function shelfKind(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing' | 'name'>): ShelfKind | undefined {
  if (own(BUILTIN, item.ing)) return BUILTIN[item.ing];
  const i = own(state.ing, item.ing) ? state.ing[item.ing] : undefined;
  if (i?.c === 'strong') return 'strong';
  const text = `${i?.n ?? ''} ${item.name}`;
  for (const [re, k] of BY_NAME) if (re.test(text)) return k;
  if (i?.c === 'wine') return /красн|\bred\b|rosso|tinto|crveno/i.test(text) ? 'red' : 'white';
  return undefined;
}

/** Срок по умолчанию, дней; undefined — не предупреждать. */
export function defaultKeepDays(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing' | 'name'>): number | undefined {
  const k = shelfKind(state, item);
  return k ? SHELF[k].days ?? undefined : undefined;
}

/** Действующий срок: своё значение позиции или по умолчанию. */
export function keepDays(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing' | 'name' | 'keep'>): number | undefined {
  return item.keep ?? defaultKeepDays(state, item);
}

/** Виды вина (для отметки «вскрыта» и срока). */
const WINE_SHELF: ShelfKind[] = ['sparkling', 'white', 'red', 'fortified'];

/** Вино любого вида: раздел «Вино» или распознано по названию (игристое, портвейн и т.п.). */
export function isWineLike(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing' | 'name'>): boolean {
  if (own(state.ing, item.ing) && state.ing[item.ing].c === 'wine') return true;
  const k = shelfKind(state, item);
  return !!k && WINE_SHELF.includes(k);
}

/** Холодильник — только для пива и вина всех видов. */
export function canFridge(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing' | 'name'>): boolean {
  return isWineLike(state, item) || shelfKind(state, item) === 'beer';
}

/** Отметка «вскрыта» (и срок для начатой бутылки) — только для вина. */
export function canOpen(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing' | 'name'>): boolean {
  return isWineLike(state, item);
}

/** Начатая бутылка вина без отметки: остаток меньше полного объёма. */
export function looksOpened(state: Pick<BarState, 'ing'>, item: StockItem): boolean {
  return item.opened === undefined && canOpen(state, item) && item.size > 0 && item.amt > 0 && item.amt < item.size;
}

/**
 * Автоотметка «вскрыта»: у вина без отметки, из которого что-то списали (Выпил, Приготовил, Изменить остаток).
 * `applied` — фактические изменения остатков.
 */
export function autoOpenPatches(state: Pick<BarState, 'ing'>, stock: StockItem[], applied: { id: string; d: number }[], now: number): FridgePatch[] {
  const out: FridgePatch[] = [];
  for (const a of applied) {
    if (!(a.d < 0) || out.some((p) => p.id === a.id)) continue;
    const it = stock.find((x) => x.id === a.id);
    if (it && it.opened === undefined && canOpen(state, it)) out.push({ id: a.id, opened: now });
  }
  return out;
}

/** «В холодильник» одним касанием: дата сейчас; начатое вино без отметки заодно отмечается вскрытым. */
export function toFridgePatch(state: Pick<BarState, 'ing'>, item: StockItem, now: number): Omit<FridgePatch, 'id'> {
  return looksOpened(state, item) ? { fridge: now, opened: now } : { fridge: now };
}

/** Сколько прошло, только целые: «меньше часа», «5 ч» (меньше суток), «3 дн.». */
export function ageText(since: number, now: number): string {
  const ms = Math.max(0, now - since);
  if (ms < HOUR) return 'меньше часа';
  if (ms < DAY) return `${Math.floor(ms / HOUR)} ч`;
  return `${Math.floor(ms / DAY)} дн.`;
}

/** «в холодильнике 3 дн.» */
export function fridgeText(since: number, now: number): string {
  return `в холодильнике ${ageText(since, now)}`;
}

export type FridgeLevel = 'ok' | 'soon' | 'over';

export interface FridgeStatus {
  /** «в холодильнике 3 дн.» */
  text: string;
  /** Для вскрытой: «вскрыта 2 дн. назад» / «вскрыта меньше часа назад». */
  openedText?: string;
  /** Срок, дней (если для позиции он есть). */
  keep?: number;
  /** Цвет плашки: обычный → жёлтый за день до срока → красный после срока. Только для вскрытых с остатком. */
  level: FridgeLevel;
  /** Подсказка о сроке: «допить за 2 дн.», «допить сегодня», «срок вышел 1 дн. назад». */
  note?: string;
}

/** Плашка на карточке; undefined — позиция не в холодильнике. Предупреждение — только для вскрытых бутылок с остатком. */
export function fridgeStatus(
  state: Pick<BarState, 'ing'>,
  item: Pick<StockItem, 'ing' | 'name' | 'amt' | 'fridge' | 'opened' | 'keep'>,
  now: number,
): FridgeStatus | undefined {
  if (item.fridge === undefined) return undefined;
  const st: FridgeStatus = { text: fridgeText(item.fridge, now), level: 'ok' };
  if (item.opened === undefined || !canOpen(state, item)) return st;
  st.openedText = `вскрыта ${ageText(item.opened, now)} назад`;
  const keep = keepDays(state, item);
  if (keep === undefined || item.amt <= 0) return st;
  st.keep = keep;
  const left = item.opened + keep * DAY - now; // сколько осталось до срока, мс
  if (left <= 0) {
    st.level = 'over';
    const late = Math.floor(-left / DAY);
    st.note = late >= 1 ? `срок вышел ${late} дн. назад` : 'срок вышел';
  } else {
    st.level = left <= DAY ? 'soon' : 'ok';
    const d = Math.floor(left / DAY);
    st.note = d >= 1 ? `допить за ${d} ${plural(d, ['день', 'дня', 'дней'])}` : 'допить сегодня';
  }
  return st;
}

/** Изменение полей холодильника: undefined — не трогать, null — снять. */
export interface FridgePatch {
  id: string;
  fridge?: number | null;
  opened?: number | null;
  keep?: number | null;
}

const FIELDS = ['fridge', 'opened', 'keep'] as const;

const time = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : undefined;

/** Срок, дней: целое 1–3650. */
export function cleanKeep(v: unknown): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  const n = Math.round(v);
  return n >= 1 && n <= 3650 ? n : undefined;
}

/** Позиция с проверенными полями холодильника: мусор удаляется, вход не меняется. */
export function cleanFridgeFields<T extends Partial<Pick<StockItem, 'fridge' | 'opened' | 'keep'>>>(s: T): T {
  if (!FIELDS.some((k) => k in s)) return s;
  const next = { ...s };
  const v = { fridge: time(s.fridge), opened: time(s.opened), keep: cleanKeep(s.keep) };
  for (const k of FIELDS) {
    if (v[k] === undefined) delete next[k];
    else next[k] = v[k];
  }
  return next;
}

const prevOf = (s: StockItem): FridgePrev => {
  const p: FridgePrev = { id: s.id };
  for (const k of FIELDS) if (s[k] !== undefined) p[k] = s[k];
  return p;
};

const sameFields = (a: Partial<StockItem>, b: Partial<StockItem>) => FIELDS.every((k) => a[k] === b[k]);

/**
 * Применяет изменения холодильника. `prev` — прежние значения только у реально изменённых позиций (для журнала и отмены).
 */
export function applyFridge(stock: StockItem[], patches: FridgePatch[]): { stock: StockItem[]; prev: FridgePrev[] } {
  const prev: FridgePrev[] = [];
  const next = stock.map((s) => {
    const ps = patches.filter((p) => p.id === s.id);
    if (!ps.length) return s;
    const n: StockItem = { ...s };
    for (const p of ps) {
      for (const k of FIELDS) {
        const v = p[k];
        if (v === undefined) continue;
        const c = v === null ? undefined : k === 'keep' ? cleanKeep(v) : time(v);
        if (c === undefined) delete n[k];
        else n[k] = c;
      }
    }
    if (sameFields(n, s)) return s;
    prev.push(prevOf(s));
    return n;
  });
  return { stock: prev.length ? next : stock, prev };
}

/** Возвращает поля холодильника к прежним значениям из журнала (безопасно к мусору из импорта/облака). */
export function revertFridge(stock: StockItem[], prev: unknown): StockItem[] {
  if (!Array.isArray(prev) || !prev.length) return stock;
  const byId = new Map<string, Record<string, unknown>>();
  for (const p of prev) if (p && typeof p === 'object' && typeof (p as FridgePrev).id === 'string') byId.set((p as FridgePrev).id, p);
  return stock.map((s) => {
    const p = byId.get(s.id);
    if (!p) return s;
    const n: StockItem = { ...s };
    for (const k of FIELDS) delete n[k];
    return cleanFridgeFields({ ...n, fridge: p.fridge, opened: p.opened, keep: p.keep } as StockItem);
  });
}

/** Текст записи журнала: «Холодильник: Rioja — убрана, вскрыта, срок 4 дн.». */
export function fridgeLogText(item: Pick<StockItem, 'name' | 'fridge' | 'opened' | 'keep'>, p: Omit<FridgePatch, 'id'>): string {
  const parts: string[] = [];
  if (p.fridge !== undefined && (p.fridge === null) !== (item.fridge === undefined)) parts.push(p.fridge === null ? 'достали' : 'убрали');
  if (p.opened !== undefined && (p.opened === null) !== (item.opened === undefined)) parts.push(p.opened === null ? 'не вскрыта' : 'вскрыта');
  if (p.keep !== undefined && (p.keep ?? undefined) !== item.keep) parts.push(p.keep === null ? 'срок по умолчанию' : `срок ${p.keep} дн.`);
  if (parts.length === 1 && parts[0] === 'убрали') return `В холодильник: ${item.name}`;
  if (parts.join() === 'убрали,вскрыта') return `В холодильник: ${item.name}, вскрыта`;
  if (parts.length === 1 && parts[0] === 'достали') return `Из холодильника: ${item.name}`;
  return `Холодильник: ${item.name}${parts.length ? ' — ' + parts.join(', ') : ''}`;
}
