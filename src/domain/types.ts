/** Раздел склада, в котором показывается ингредиент. */
export type Category = 'strong' | 'wine' | 'liq' | 'bit' | 'mix' | 'fresh';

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
  /** Характеристики вина (только у позиций из раздела «Вино»). Необязательное — старые данные без него валидны. */
  wine?: WineInfo;
  /** В холодильнике с (ms epoch). Необязательное — нет поля, значит не в холодильнике. */
  fridge?: number;
  /** Вскрыта (ms epoch). От этой даты считается срок для начатой бутылки. */
  opened?: number;
  /** Своё «предупреждать после», дней (1–3650); нет поля — по умолчанию для вида напитка. */
  keep?: number;
}

/** Сладость вина. */
export type WineSweetness = 'dry' | 'semidry' | 'semisweet' | 'sweet';

/** Оценка 1–5 (сердечки на карточке). */
export type Score = 1 | 2 | 3 | 4 | 5;

/**
 * Характеристики конкретной бутылки вина — как на карточке SrceVino.
 * Все поля необязательные; пустые строки и пустые массивы не храним.
 * Вид вина (красное/белое/…) задаётся ингредиентом позиции, здесь — только детали.
 */
export interface WineInfo {
  desc?: string; // описание (винодельня, сорт — текст сверху карточки)
  producer?: string; // винодельня, напр. Tanasković
  year?: number; // год урожая
  country?: string;
  region?: string; // напр. Fruška Gora, Srem
  grape?: string; // сорт, напр. Grašac beli
  sweet?: WineSweetness;
  shade?: string; // оттенок: «светло-соломенный с зеленоватым переливом»
  clarity?: string; // прозрачность
  body?: Score; // тело
  acid?: Score; // кислотность
  tannin?: Score; // танины
  aroma?: string;
  taste?: string;
  temp?: string; // температура подачи без единицы: «10–12» (°C добавляется при показе; старые значения с «°C» тоже валидны)
  abv?: number; // крепость, % vol
  pair?: string[]; // рекомендации по сочетанию
  rating?: Score; // моя оценка
  notes?: string; // мои заметки
  srce?: true; // привёз SrceVino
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

/**
 * Тип записи журнала: buy — купил, use — выпил, mk — коктейль, ed — правка, add — новая позиция,
 * del — удаление (позиции склада, рецепта, «Склад очищен»). 'del' добавлен в R3: старые записи об удалениях
 * остаются 'ed' и не переписываются. Из облака/импорта может прийти и незнакомый тип — подписи и цвета
 * берите из domain/logKind.ts, он это переносит.
 */
export type LogKind = 'buy' | 'use' | 'mk' | 'ed' | 'add' | 'del';

export interface LogEntry {
  id: string;
  t: number; // ms epoch
  k: LogKind;
  txt: string;
  ch: Delta[];
  u?: 1; // отменено
  /** Прежние значения полей холодильника (fridge/opened/keep) у изменённых позиций — для отмены. Необязательное. */
  fp?: FridgePrev[];
  /** Автор действия — имя из Google (или email). Необязательное: старые записи и локальный режим без него. */
  by?: string;
}

/** Поля холодильника позиции до изменения; отсутствующее поле — его не было. */
export interface FridgePrev {
  id: string; // StockItem.id
  fridge?: number;
  opened?: number;
  keep?: number;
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
