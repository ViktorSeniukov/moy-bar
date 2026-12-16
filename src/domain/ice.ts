import { DEFAULT_INGREDIENTS } from './seed';
import type { BarState, Recipe, RecipeKind } from './types';

/** Ключ встроенного ингредиента «Лёд» (граммы, раздел «Фрукты, сиропы и прочее»). */
export const ICE = 'ice';

/** Сколько льда кладём в рецепт по умолчанию, г на порцию. */
export const ICE_PER_KIND: Record<RecipeKind, number> = { Шот: 100, Коктейль: 150, Лонг: 200, Другое: 150 };

/** Упоминается ли лёд в тексте «Как готовить»: «лёд», «лед», «льдом», «льда», «льду» (но не «следует»). */
export function mentionsIce(how: string): boolean {
  return /(^|[^а-яё])(л[её]д|льд)/i.test(how);
}

/**
 * Одноразовая миграция под лёд (R6). Если в справочнике ещё нет льда — добавляет его и кладёт лёд
 * в рецепты, где он упоминается в «Как готовить» и которых лёд ещё не касается. Возвращает null,
 * если лёд в справочнике уже есть: так убранный вручную лёд не вернётся. Вход не меняет.
 */
export function addIce(state: BarState): BarState | null {
  if (state.ing[ICE]) return null;
  const [n, u, c] = DEFAULT_INGREDIENTS[ICE];
  const rec = state.rec.map((r): Recipe => {
    if (r.items.some((x) => x.i === ICE) || !mentionsIce(r.how ?? '')) return r;
    return { ...r, items: [...r.items, { i: ICE, a: ICE_PER_KIND[r.kind] ?? ICE_PER_KIND.Другое, o: false }] };
  });
  return { ...state, ing: { ...state.ing, [ICE]: { n, u, c } }, rec };
}
