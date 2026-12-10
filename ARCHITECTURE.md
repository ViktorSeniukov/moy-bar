# Мой бар — архитектура

PWA для домашнего бара: склад, барная карта со сверкой ингредиентов, «что докупить», журнал с отменой,
синхронизация через Firebase. Vite + React 19 + TypeScript, Zustand, CSS Modules, Vitest, vite-plugin-pwa.

Эталон поведения и внешнего вида — первая версия в одном файле: `/home/claude/homebar/index.html`.
Переносим 1:1: те же экраны, тексты, цвета, шрифты (Yeseva One + Manrope), формат данных и ключ localStorage.

## Структура

```
src/
  domain/          чистая логика, без React и без браузерных API
    types.ts       типы (готово)
    seed.ts        справочники и демо-данные (готово)
    logic.ts       расчёты: наличие, сверка рецептов, списание, рекомендации, статистика
    demo.ts        createDemoState(), createEmptyStock()
    *.test.ts
  lib/
    id.ts          uid()
    format.ts      fmt(), r3(), parseNum(), formatDate()
    storage.ts     безопасные lsGet/lsSet/lsRemove (try/catch)
  store/
    barStore.ts    Zustand-стор бара (BarState + действия), сохранение в localStorage
    uiStore.ts     тосты
    *.test.ts
  sync/            облако — опционально, приложение работает и без него
    firebaseConfig.ts
    cloud.ts       движок: вход, выбор/создание бара, подписки, diff-запись
    useCloud.ts    React-хук состояния облака
    SyncCard.tsx   блок «Синхронизация» в журнале
    SyncBadge.tsx  плашка статуса в шапке
  ui/              общие компоненты: Button, Chip, Sheet, Toast, Bottle, Field…
  features/
    stock/         Склад + листы «Выпил», «Купил», «Купил новое», «Изменить»
    cocktails/     Коктейли + листы «Приготовил», «Рецепт»
    shopping/      Докупить
    journal/       Журнал, статистика, данные (экспорт/импорт/сброс)
  app/
    App.tsx, Header.tsx, Tabs.tsx, useHashRoute.ts
  styles/
    tokens.css     цвета (light-dark), шрифты, базовые стили
  main.tsx
```

## Контракты между частями

### domain/logic.ts (чистые функции)
```ts
have(state: BarState, ing: IngKey): number
ingredientOf(state: BarState, key: IngKey): Ingredient            // неизвестный ключ → {n:key,u:'мл',c:'fresh'}
missing(state: BarState, r: Recipe, mult?: number): IngKey[]      // уникальные, только не-опциональные
stockSources(state: BarState, ing: IngKey): StockItem[]            // позиции с остатком > 0, по возрастанию остатка
recipeDeductions(state: BarState, r: Recipe, mult: number, pick?: SourcePick): Delta[]
  // сначала из выбранной бутылки (pick[ing] = StockItem.id), затем из позиций с меньшим остатком
applyDeltas(stock: StockItem[], ch: Delta[]): { stock: StockItem[]; applied: Delta[] } // clamp ≥0, r3, applied = фактические
revertDeltas(stock: StockItem[], ch: Delta[]): StockItem[]
buyRecommendations(state): { ing: IngKey; unlocks: string[]; near: { name: string; others: IngKey[] }[] }[]
  // рецепты, где не хватает 1–2 ингредиентов; сортировка: unlocks.length desc, near.length desc
lowStock(state): StockItem[]                                      // amt<=0 или size && amt/size<0.2
stockLevel(item): 'ok'|'low'|'out'
statsLast30(state, now: number): { made: number; strongMl: number; favorite?: [string, number] }
sortRecipesForList(state, recipes): {r: Recipe; miss: number}[] // по числу недостающих, затем по имени (ru)
```

### store/barStore.ts
`useBar` — Zustand-стор, состояние = `BarState`, плюс действия:
```ts
applyDeltas(ch: Delta[], txt: string, kind: LogKind): string | null // id записи журнала, null если ничего не изменилось
undo(logId: string): void
addStockItem(p: { name: string; ing: IngKey; amt: number; size: number }): string // лог kind 'add', убирает ing из shop
updateStockItem(id: string, p: { name?: string; ing?: IngKey; amt?: number; size?: number }): string | null
deleteStockItem(id: string): void
addIngredient(i: Ingredient): IngKey                               // ключ 'c_' + uid()
makeRecipe(recipeId: string, mult: number, pick?: SourcePick): string | null
saveRecipe(r: Omit<Recipe, 'id'> & { id?: string }): void
deleteRecipe(id: string): void
addToShop(keys: IngKey[]): void
removeFromShop(key: IngKey): void
replaceAll(s: BarState): void       // импорт и данные из облака
resetDemo(): void
wipeStock(): void                   // склад пуст, рецепты и справочник остаются
```
Сохранение: localStorage `homebar.v1`, тот же JSON, что у первой версии. Журнал ≤ 500 записей.
Облако подписывается на стор (`useBar.subscribe`) и само решает, что записать.

### store/uiStore.ts
```ts
useUi: { toast: { text: string; undoId?: string; key: number } | null; showToast(text, undoId?): void; hideToast(): void }
```

### sync/
`initCloud()` вызывается из main.tsx. Внутри iframe (превью claude.ai) и не по http(s) облако выключено
(`status: 'off'`). Firebase-проект `moy-bar` уже настроен: Firestore (eur3), правила, Google-вход.

Модель в Firestore:
- `bars/{barId}`: `{ name, owner: uid, members: string[] (email в нижнем регистре), ing, shop, created }`
- `bars/{barId}/stock/{id}`, `bars/{barId}/rec/{id}`, `bars/{barId}/log/{id}` (подписка на последние 200)

Запись — diff по стабильному JSON против последнего известного серверного состояния; изменение только `amt`
у позиции склада пишется как `increment(delta)`, чтобы одновременные списания не терялись.
Правила доступа менять нельзя (они опубликованы): создание бара — сначала документ бара, потом подколлекции.

## Правила кода
- Строгий TypeScript, без `any`. Именованные экспорты. Компоненты — функции.
- Стили — CSS Modules рядом с компонентом; общие токены — CSS-переменные из `styles/tokens.css`.
- Весь текст интерфейса на русском, как в эталоне.
- Логика — в `domain/` и покрыта тестами; компоненты тонкие.
- Пользовательские данные выводить только как текст (React это делает), без `dangerouslySetInnerHTML`.
