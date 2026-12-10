import type { SelectHTMLAttributes } from 'react';
import { CATEGORIES } from '../domain/seed';
import type { Category, IngKey, IngredientMap } from '../domain/types';

export const NEW_ING = '__new';

/** Список ингредиентов, сгруппированный по разделам склада. */
export function IngredientSelect({ ingredients, withNew, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { ingredients: IngredientMap; withNew?: boolean }) {
  const cats = Object.keys(CATEGORIES) as Category[];
  const catOf = (k: IngKey): Category => (ingredients[k].c in CATEGORIES ? ingredients[k].c : 'fresh');
  return (
    <select {...rest}>
      {cats.map((c) => {
        const keys = Object.keys(ingredients)
          .filter((k) => catOf(k) === c)
          .sort((a, b) => ingredients[a].n.localeCompare(ingredients[b].n, 'ru'));
        if (!keys.length) return null;
        return (
          <optgroup key={c} label={CATEGORIES[c]}>
            {keys.map((k) => (
              <option key={k} value={k}>{ingredients[k].n}</option>
            ))}
          </optgroup>
        );
      })}
      {withNew && <option value={NEW_ING}>+ Новый ингредиент…</option>}
    </select>
  );
}
