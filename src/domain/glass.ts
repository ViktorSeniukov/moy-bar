import type { BarState, IngKey, StockItem } from './types';

/** Бокал, в котором гость видит напиток на складе: вместо бутылки с уровнем и миллилитров. */
export type Glass = 'wine' | 'rocks' | 'shot' | 'highball';

/** Подписи бокалов (для подсказки и читалок). */
export const GLASS_NAMES: Record<Glass, string> = {
  wine: 'Винный бокал',
  rocks: 'Рокс',
  shot: 'Стопка',
  highball: 'Хайбол',
};

/** Встроенные напитки, которые пьют стопкой; остальное крепкое — в роксе. */
const SHOT_INGREDIENTS: ReadonlySet<IngKey> = new Set(['vodka', 'tequila', 'jager']);

/**
 * В каком бокале показать позицию гостю. Вино — винный бокал; водка, текила, егермейстер — стопка;
 * миксеры и соки — хайбол; остальной алкоголь (крепкое, ликёры, вермуты, биттеры, свои ингредиенты) — рокс.
 * Фрукты, сиропы и прочее — `null`: гостю не показываем.
 */
export function glassOf(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing'>): Glass | null {
  const c = state.ing[item.ing]?.c;
  if (c === 'wine') return 'wine';
  if (c === 'mix') return 'highball';
  if (c === 'strong' || c === 'liq' || c === 'bit') return SHOT_INGREDIENTS.has(item.ing) ? 'shot' : 'rocks';
  return null;
}

/** Склад гостя: только то, что есть (остаток > 0) и что показывается в бокале. */
export function guestStock(state: Pick<BarState, 'ing' | 'stock'>): StockItem[] {
  return state.stock.filter((s) => s.amt > 0 && glassOf(state, s) !== null);
}
