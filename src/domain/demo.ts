import { uid } from '../lib/id';
import { DEFAULT_INGREDIENTS, DEMO_RECIPES, DEMO_STOCK } from './seed';
import { cleanWineInfo } from './wine';
import type { BarState, IngredientMap, Recipe, StockItem } from './types';

/** Встроенный справочник ингредиентов. */
export function createDefaultIngredients(): IngredientMap {
  const ing: IngredientMap = {};
  for (const [k, [n, u, c]] of Object.entries(DEFAULT_INGREDIENTS)) ing[k] = { n, u, c };
  return ing;
}

/** Демо-рецепты с новыми id. */
export function createDemoRecipes(): Recipe[] {
  return DEMO_RECIPES.map(([name, kind, items, how]) => ({
    id: uid(),
    name,
    kind,
    how,
    items: items.map(([i, a, o]) => ({ i, a, o: !!o })),
  }));
}

/** Полное демо-состояние (как demo() в первой версии). */
export function createDemoState(): BarState {
  const stock: StockItem[] = DEMO_STOCK.map(([name, ing, amt, size, wine]) => {
    const w = cleanWineInfo(wine); // свежая копия, без общих ссылок на справочник
    return w ? { id: uid(), name, ing, amt, size, wine: w } : { id: uid(), name, ing, amt, size };
  });
  return { v: 1, ing: createDefaultIngredients(), stock, rec: createDemoRecipes(), shop: [], log: [] };
}

/** «Очистить склад»: склад и список покупок пусты, демо-рецепты и справочник остаются, одна запись в журнале. */
export function createWipedState(now: number = Date.now()): BarState {
  const d = createDemoState();
  return { v: 1, ing: d.ing, stock: [], rec: d.rec, shop: [], log: [{ id: uid(), t: now, k: 'del', txt: 'Склад очищен', ch: [] }] };
}

/** Синоним createWipedState (имя из ARCHITECTURE.md). */
export const createEmptyStock = createWipedState;
