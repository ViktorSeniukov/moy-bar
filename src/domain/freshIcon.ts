import type { BarState, IngKey, StockItem } from './types';

/** Картинка позиции в разделе «Фрукты, сиропы и прочее» — вместо бутылки и счётчика. */
export type FreshIcon =
  | 'lemon'
  | 'lime'
  | 'orange'
  | 'berry'
  | 'fruit'
  | 'pineapple'
  | 'capsule'
  | 'syrup'
  | 'bitters'
  | 'sugar'
  | 'ice'
  | 'egg'
  | 'herb'
  | 'spice'
  | 'jar';

/** Подписи картинок (для подсказки и читалок). */
export const FRESH_ICON_NAMES: Record<FreshIcon, string> = {
  lemon: 'Лимон',
  lime: 'Лайм',
  orange: 'Апельсин',
  berry: 'Ягоды',
  fruit: 'Фрукт',
  pineapple: 'Ананас',
  capsule: 'Кофейная капсула',
  syrup: 'Сироп',
  bitters: 'Биттер',
  sugar: 'Сахар',
  ice: 'Лёд',
  egg: 'Яйцо',
  herb: 'Травы',
  spice: 'Специи',
  jar: 'Банка',
};

/** Встроенные ингредиенты с известной картинкой. */
const BY_KEY: Readonly<Record<IngKey, FreshIcon>> = {
  lemon: 'lemon',
  lime: 'lime',
  orange: 'orange',
  syrup: 'syrup',
  mint: 'herb',
  ice: 'ice',
  sugar: 'sugar',
  egg: 'egg',
  berries: 'berry',
  pineapple: 'pineapple',
  apple: 'fruit',
  espresso: 'capsule',
  cinnamon: 'spice',
};

/**
 * Порядок важен: более конкретное — раньше («лаймовый сироп» — сироп, «апельсиновый биттер» — биттер).
 * Короткие слова ограничены границами: «мёд»/«мед» и «лед» — целым словом, «медов…» и «соль…» — с начала слова
 * («солью», но не «Фасоль»; «медовый», но не «комедовый»; «Лед, кубики», но не «Леденцы»).
 */
const BY_NAME: ReadonlyArray<[RegExp, FreshIcon]> = [
  [/биттер|bitter|ангостур/, 'bitters'],
  [/сироп|syrup|гренадин|оршад|(?<![а-яё])м[её]д(?![а-яё])|(?<![а-яё])медов|агав/u, 'syrup'],
  [/сахар|sugar|рафинад/, 'sugar'],
  [/лёд|(?<![а-яё])лед(?![а-яё])|льд|\bice\b/u, 'ice'],
  [/яйц|яйко|белок|желток|egg|аквафаб/, 'egg'],
  [/мят|базилик|розмарин|тимьян|шалфей|кинз|трав|mint|basil|rosemary|thyme/, 'herb'],
  [/кориц|гвоздик|бадьян|анис|кардамон|перец|мускат|ваниль|(?<![а-яё])соль|spice|cinnamon|clove/u, 'spice'],
  [/капсул|эспрессо|кофе|espresso|coffee|nespresso/, 'capsule'],
  [/лайм|lime/, 'lime'],
  [/лимон|lemon/, 'lemon'],
  [/апельсин|грейпфрут|мандарин|цитрус|orange|grapefruit/, 'orange'],
  [/ананас|pineapple/, 'pineapple'],
  [/ягод|малин|клубник|черник|ежевик|смородин|вишн|клюкв|berr/, 'berry'],
  [/фрукт|яблок|груш|персик|абрикос|банан|манго|маракуй|киви|арбуз|дын|виноград|огур|fruit|apple|pear|peach|banana|mango/, 'fruit'],
];

/**
 * Какую картинку показать для позиции: сначала по встроенному ингредиенту,
 * потом по названию ингредиента и позиции; ничего не подошло — общая банка.
 */
export function freshIconOf(state: Pick<BarState, 'ing'>, item: Pick<StockItem, 'ing' | 'name'>): FreshIcon {
  const byKey = BY_KEY[item.ing];
  if (byKey) return byKey;
  const text = `${state.ing[item.ing]?.n ?? ''} ${item.name}`.toLowerCase();
  for (const [re, icon] of BY_NAME) if (re.test(text)) return icon;
  return 'jar';
}
