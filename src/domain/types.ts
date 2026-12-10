/** Раздел склада, в котором показывается ингредиент. */
export type Category = 'strong' | 'liq' | 'bit' | 'mix' | 'fresh';

export type Unit = 'мл' | 'шт' | 'г';

/** Ключ ингредиента: встроенный (`gin`) или пользовательский (`c_xxxx`). */
export type IngKey = string;

/** Справочник ингредиентов: что это, в чём меряется, где лежит. */
export interface Ingredient {
  n: string; // название
  u: Unit;
  c: Category;
}
export type IngredientMap = Record<IngKey, Ingredient>;

/** Конкретная позиция на складе: бутылка, пачка лаймов и т.п. */
export interface StockItem {
  id: string;
  name: string; // бренд / своё название
  ing: IngKey;
  amt: number; // сколько есть сейчас, в единицах ингредиента
  size: number; // объём полной бутылки в мл; 0 — без шкалы (штучное)
}

export type RecipeKind = 'Коктейль' | 'Лонг' | 'Шот' | 'Другое';

export interface RecipeItem {
  i: IngKey;
  a: number; // количество на одну порцию
  o: boolean; // по желанию (гарнир) — не блокирует приготовление
}

export interface Recipe {
  id: string;
  name: string;
  kind: RecipeKind;
  how: string;
  items: RecipeItem[];
}

/** Изменение остатка одной позиции; хранится в журнале для отмены. */
export interface Delta {
  id: string; // StockItem.id
  d: number;
}

export type LogKind = 'buy' | 'use' | 'mk' | 'ed' | 'add';

export interface LogEntry {
  id: string;
  t: number; // ms epoch
  k: LogKind;
  txt: string;
  ch: Delta[];
  u?: 1; // отменено
}

/** Всё состояние бара. Совместимо с форматом экспорта первой версии (v:1). */
export interface BarState {
  v: 1;
  ing: IngredientMap;
  stock: StockItem[];
  rec: Recipe[];
  shop: IngKey[];
  log: LogEntry[];
}
