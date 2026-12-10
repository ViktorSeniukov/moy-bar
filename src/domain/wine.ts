/**
 * Вино: виды, справочники подписей и чистые помощники для характеристик бутылки.
 * Без React и браузерных API.
 */
import { CATEGORY_COLORS } from './seed';
import type { BarState, IngKey, Score, StockItem, WineInfo, WineSweetness } from './types';

/** Встроенные виды вина (ингредиенты раздела «Вино») в порядке показа. */
export const WINE_KINDS: IngKey[] = ['wine_red', 'wine_white', 'wine_rose', 'wine_orange', 'prosecco'];

/** Цвет жидкости в бутылке по виду вина. */
export const WINE_COLORS: Record<IngKey, string> = {
  wine_red: '#7a1f3d',
  wine_white: '#e3cf73',
  wine_rose: '#e59aa6',
  wine_orange: '#d9883a',
  prosecco: '#efd98a',
};

export const SWEETNESS: Record<WineSweetness, string> = {
  dry: 'Сухое',
  semidry: 'Полусухое',
  semisweet: 'Полусладкое',
  sweet: 'Сладкое',
};

/** Объём стандартной бутылки вина и бокала, мл. */
export const WINE_BOTTLE = 750;
export const WINE_GLASS = 150;

/** Подписи шкал 1–5 (сердечки). */
export const WINE_SCALES: { key: 'body' | 'acid' | 'tannin'; label: string }[] = [
  { key: 'body', label: 'Тело' },
  { key: 'acid', label: 'Кислотность' },
  { key: 'tannin', label: 'Танины' },
];

/** Ингредиент относится к разделу «Вино». */
export function isWine(state: Pick<BarState, 'ing'>, ing: IngKey): boolean {
  return state.ing[ing]?.c === 'wine';
}

/** Собственный ключ объекта (не из прототипа: `toString` и т.п.). */
const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

const str = (v: unknown): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const t = v.trim();
  return t ? t : undefined;
};

const score = (v: unknown): Score | undefined => {
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) return undefined;
  const r = Math.round(n);
  return r >= 1 && r <= 5 ? (r as Score) : undefined;
};

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.').replace('%', '').trim()) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : undefined;
};

/**
 * Приводит характеристики к хранимому виду: обрезает строки, выкидывает пустое,
 * оценки — целые 1–5, год — целый 1800–2100, крепость 0–100. Пусто → undefined.
 * Принимает unknown, чтобы безопасно читать импорт и облако.
 */
export function cleanWineInfo(w: unknown): WineInfo | undefined {
  if (!w || typeof w !== 'object' || Array.isArray(w)) return undefined;
  const x = w as Record<string, unknown>;
  const out: WineInfo = {};
  for (const k of ['desc', 'producer', 'country', 'region', 'grape', 'shade', 'clarity', 'aroma', 'taste', 'temp', 'notes'] as const) {
    const v = str(x[k]);
    if (v) out[k] = v;
  }
  const year = num(x.year);
  if (year !== undefined && Number.isInteger(year) && year >= 1800 && year <= 2100) out.year = year;
  const abv = num(x.abv);
  if (abv !== undefined && abv > 0 && abv <= 100) out.abv = Math.round(abv * 10) / 10;
  if (typeof x.sweet === 'string' && own(SWEETNESS, x.sweet)) out.sweet = x.sweet as WineSweetness;
  for (const k of ['body', 'acid', 'tannin', 'rating'] as const) {
    const v = score(x[k]);
    if (v) out[k] = v;
  }
  if (Array.isArray(x.pair)) {
    const pair = x.pair.map(str).filter((p): p is string => !!p);
    if (pair.length) out.pair = pair;
  }
  if (x.srce === true) out.srce = true;
  return Object.keys(out).length ? out : undefined;
}

/** Текст из поля «С чем пить» → список: по строкам или через «;» (запятые внутри пунктов сохраняются). */
export function parsePairing(text: string): string[] {
  return text
    .split(/[\n;]/)
    .map((p) => p.replace(/^[\s•·\-–—*]+/, '').trim())
    .filter(Boolean);
}

/** Строка под названием на карточке: «Grašac beli · 2024 · Сербия». */
export function wineSubtitle(w?: WineInfo): string {
  if (!w) return '';
  return [w.grape, w.year ? String(w.year) : undefined, w.country].filter(Boolean).join(' · ');
}

/** «Тип» как на карточке: «тихое сухое белое вино» не храним — собираем из вида и сладости. */
export function wineTypeLabel(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing' | 'wine'>): string {
  const kind = state.ing[item.ing]?.n ?? '';
  const sw = item.wine?.sweet ? SWEETNESS[item.wine.sweet].toLowerCase() : '';
  return [kind, sw].filter(Boolean).join(', ');
}

/** Цвет жидкости в бутылке: у вина — по виду, у остального — по разделу. */
export function liquidColor(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing'>): string {
  const i = state.ing[item.ing];
  if (i?.c === 'wine') return (own(WINE_COLORS, item.ing) && WINE_COLORS[item.ing]) || CATEGORY_COLORS.wine;
  return (i && CATEGORY_COLORS[i.c]) ?? CATEGORY_COLORS.fresh;
}

/** Температура подачи без единицы: «10–12 °C» → «10–12». Пользователь вводит только числа, «°C» добавляем сами. */
export function stripTempUnit(t: string): string {
  return t.replace(/\s*°?\s*[CС]\s*$/i, '').trim();
}

/** Температура подачи для показа: «10-12» → «10–12 °C»; старые значения с «°C» не дублируются. Пусто → undefined. */
export function formatServeTemp(t?: string): string | undefined {
  if (!t) return undefined;
  const v = stripTempUnit(t).replace(/(\d)\s*[-–—]\s*(\d)/, '$1–$2');
  return v ? `${v} °C` : undefined;
}
