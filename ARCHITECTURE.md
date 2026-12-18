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
    logic.ts       расчёты: наличие, сверка рецептов, списание, рекомендации, статистика, импорт/миграция
    wine.ts        раздел «Вино»: виды, подписи, cleanWineInfo и помощники карточки вина
    fridge.ts      холодильник: «в холодильнике N ч/дн.», «вскрыта», сроки для начатых бутылок
    glass.ts       склад гостя: бокал по напитку (glassOf), что показывать (guestStock)
    freshIcon.ts   раздел «Фрукты, сиропы и прочее»: картинка позиции (freshIconOf)
    ice.ts         лёд (R6): ингредиент `ice` в граммах, порция по виду рецепта, одноразовая миграция addIce
    logKind.ts     журнал: подпись (logLabel) и цветовой тон (logTone) записи по её типу
    changelog.ts   «Что нового»: разбор коммитов по Conventional Commits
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
    SyncBadge.tsx  статус облака справа от названия: при синхронизации только зелёная точка, иначе точка и текст
    pwa.ts         service worker: регистрация, проверка обновлений, usePwa, версия сборки
  ui/              общие компоненты: Button, Chip, Sheet, Toast, Bottle, FreshIcon, Field…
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
isValidBarState(x: unknown): x is BarState
normalizeBarState(x: unknown): BarState | null                   // shop/log по умолчанию [] + миграция «Вино» (см. ниже)
migrateIngredients(ing: IngredientMap): IngredientMap            // недостающие виды вина, prosecco liq → wine
parseBarState(json: string): BarState | null
```

### domain/wine.ts (раздел «Вино»)
Раздел склада `Category = 'wine'`. Встроенные виды — ингредиенты `WINE_KINDS`:
`wine_red`, `wine_white`, `wine_rose`, `wine_orange`, `prosecco` (просекко раньше лежало в 'liq').
У позиции склада необязательное поле `StockItem.wine?: WineInfo` — характеристики конкретной бутылки
(винодельня, год, регион, сорт, сладость, оттенок, шкалы 1–5 тело/кислотность/танины, аромат, вкус,
температура подачи, крепость, «с чем пить», моя оценка и заметки, флаг `srce`). Вид вина задаётся ингредиентом.
```ts
WINE_KINDS: IngKey[]; WINE_COLORS; SWEETNESS; WINE_BOTTLE = 750; WINE_GLASS = 150; WINE_SCALES
isWine(state, ing): boolean                         // ingredient.c === 'wine'
cleanWineInfo(w: unknown): WineInfo | undefined     // trim, пустое выкидывает, оценки 1–5, год 1800–2100, abv 0–100
parsePairing(text): string[]                        // «С чем пить»: по строкам или «;»
wineSubtitle(w?): string                            // «Grašac beli · 2024 · Сербия»
wineTypeLabel(state, item): string                  // «Белое вино, сухое»
liquidColor(state, item): string                    // цвет жидкости в бутылке
```
`wine.ts` импортирует только `seed.ts` и типы; `logic.ts` и стор импортируют `wine.ts` (циклов нет).

Совместимость: поле `wine` необязательное, старые данные без него валидны; хранится только у позиций,
чей ингредиент из раздела «Вино», и только в очищенном виде (`cleanWineInfo`). В Firestore оно едет внутри
документа `bars/{barId}/stock/{id}` — модель документов прежняя, правила менять не нужно.

Миграция в `normalizeBarState` (localStorage, импорт JSON, `replaceAll` из облака), идемпотентна, вход не мутирует:
- недостающие встроенные виды вина добавляются в `ing`, существующие записи пользователя не перезаписываются;
- `ing.prosecco` с `c: 'liq'` переносится в `c: 'wine'` (название сохраняется);
- `stock[].wine` прогоняется через `cleanWineInfo`, пустое/мусорное поле удаляется.

### domain/fridge.ts (холодильник)
Необязательные поля позиции склада: `fridge` (в холодильнике с, ms), `opened` (вскрыта, ms), `keep` (свой срок, дней 1–3650).
Нет поля — нет отметки. Старые данные валидны; `normalizeBarState` чистит поля через `cleanFridgeFields`.
В Firestore поля едут внутри `bars/{barId}/stock/{id}` — модель документов прежняя, правила менять не нужно.
```ts
SHELF: Record<ShelfKind, { label; days: number | null }>   // пиво 2, игристое 3, белое/розовое 3, красное 5, креплёное 28, вермут 60, крепкое — нет
shelfKind(state, item): ShelfKind | undefined              // встроенные ингредиенты, иначе по словам в названии
defaultKeepDays / keepDays(state, item)                    // keep позиции или по умолчанию
ageText(since, now)                                        // «меньше часа» | «N ч» (< суток) | «N дн.», только целые
fridgeStatus(state, item, now)                             // плашка: text, openedText, level ok|soon|over, note
applyFridge(stock, patches) → { stock, prev }              // patch: undefined — не трогать, null — снять
revertFridge(stock, prev)                                  // отмена по LogEntry.fp
fridgeLogText(item, patch)
canFridge(state, item)      // холодильник — только пиво и вино всех видов (раздел «Вино» или по названию)
canOpen / isWineLike        // «вскрыта» и срок — только вино (не пиво)
looksOpened(state, item)    // вино без отметки, остаток меньше объёма
autoOpenPatches(state, stock, applied, now) // списали из невскрытого вина → opened = now
toFridgePatch(state, item, now)             // ❄: fridge = now; начатое вино — ещё и opened = now
```
`barStore` сам добавляет `autoOpenPatches` при любом списании (Выпил, Приготовил, «Изменить» с меньшим остатком)
в ту же запись журнала — отмена возвращает и остаток, и отметку.
Предупреждение — только для вскрытого вина в холодильнике с остатком; считается от `opened`:
обычный цвет → `soon` за сутки до срока → `over` после срока. Запись журнала хранит прежние значения
в необязательном `LogEntry.fp: FridgePrev[]`, отмена возвращает их.

### domain/ice.ts (лёд, R6)
Лёд — встроенный ингредиент `ice` («Лёд», граммы, раздел `fresh`): обычная позиция склада и обычный обязательный
ингредиент рецепта — без него рецепт недоступен, он попадает в «Докупить» и списывается при «Приготовил».
Старые бары получают лёд одноразовой миграцией `addIce` (`domain/ice.ts`): если в справочнике нет `ice`, он добавляется,
а в рецепты, где «Как готовить» упоминает лёд, кладётся порция по виду (шот 100 г, коктейль и «Другое» 150 г, лонг 200 г).
Признак прошедшей миграции — `ice` в справочнике, поэтому убранный вручную лёд не возвращается; формат данных не меняется.
Где запускается: `parseBarState` (localStorage, импорт JSON — данные целиком) и `cloud.ts` у владельца, когда бар загружен
целиком (`ready`). В `normalizeBarState` её нет: облако присылает бар частями.

### store/barStore.ts
`useBar` — Zustand-стор, состояние = `BarState`, плюс действия:
```ts
applyDeltas(ch: Delta[], txt: string, kind: LogKind, fx?: FridgePatch[]): string | null // id записи журнала, null если ничего не изменилось; fx — заодно поля холодильника
setFridge(id: string, p: Omit<FridgePatch, 'id'>): string | null // лог 'ed', отменяемо; null — ничего не изменилось
undo(logId: string): void
addStockItem(p: { name: string; ing: IngKey; amt: number; size: number; wine?: WineInfo }): string // лог kind 'add', убирает ing из shop
updateStockItem(id: string, p: { name?: string; ing?: IngKey; amt?: number; size?: number; wine?: WineInfo | null }): string | null
  // всегда лог 'ed' «Изменено: имя»; wine: undefined — оставить, null/пустое — удалить;
  // wine хранится (через cleanWineInfo) только если ингредиент из раздела «Вино», при смене на не-вино удаляется
deleteStockItem(id: string): void                                 // лог 'del' «Удалено: имя»
addIngredient(i: Ingredient): IngKey                               // ключ 'c_' + uid()
makeRecipe(recipeId: string, mult: number, pick?: SourcePick): string | null
saveRecipe(r: Omit<Recipe, 'id'> & { id?: string }): void
deleteRecipe(id: string): void                                    // лог 'del' «Рецепт удалён: имя»; нет рецепта — ничего
addToShop(keys: IngKey[]): void
removeFromShop(key: IngKey): void
replaceAll(s: BarState): void       // импорт и данные из облака
resetDemo(): void
wipeStock(): void                   // склад пуст, рецепты и справочник остаются; журнал — одна запись 'del' «Склад очищен»
```
Типы записей журнала (`LogKind`): `buy` — купил, `use` — выпил, `mk` — коктейль, `ed` — правка
(позиции, рецепта, холодильника), `add` — новая позиция, `del` — удаление (позиции, рецепта, «Склад очищен»).
`del` появился в R3: записи об удалениях, сделанные раньше, остаются `ed` и не переписываются; импорт и облако
тип записи не проверяют, поэтому старые клиенты и данные совместимы. Записи `del` без изменений остатков
(`ch: []`), отмена только помечает их отменёнными; в статистику (`statsLast30`) они не входят.
Подпись и цвет записи — `domain/logKind.ts`: `logLabel(k)` («Купил», …, «Удаление», незнакомый тип — «Запись»)
и `logTone({ k, u })` → `plus` (buy/add) · `minus` (use/mk) · `edit` (ed) · `del` · `off` (отменённая) · `other` (незнакомый).
Сохранение: localStorage `homebar.v1`, тот же JSON, что у первой версии. Журнал ≤ 500 записей.
Облако подписывается на стор (`useBar.subscribe`) и само решает, что записать.

### store/uiStore.ts
```ts
useUi: { toast: { text: string; undoId?: string; key: number } | null; showToast(text, undoId?): void; hideToast(): void }
```

### sync/
`initCloud()` вызывается из main.tsx. Внутри iframe (превью claude.ai) и не по http(s) облако выключено
(`status: 'off'`). Firebase-проект `moy-bar` уже настроен: Firestore (eur3), правила, Google-вход.

Конфиг Firebase в репозитории не хранится: `firebaseConfig.ts` читает переменные `VITE_FIREBASE_*`
(`readFirebaseConfig`). Локально — `.env.local` по образцу `.env.example`, в GitHub Actions — секреты
репозитория с теми же именами (без них деплой падает). Если обязательных переменных нет, облако выключено
(`status: 'off'`), приложение работает локально.

Модель в Firestore:
- `bars/{barId}`: `{ name, owner: uid, ownerEmail?, guests?: string[] (email гостей в нижнем регистре), ing, shop, created }`;
  старое поле `members` в документах остаётся, но доступа больше не даёт и приложением не читается
- `bars/{barId}/guests/{email}`: `{ name? (от владельца), own? (сам гость), added }`, имена ≤ 40 символов
- `bars/{barId}/stock/{id}`, `bars/{barId}/rec/{id}`, `bars/{barId}/log/{id}` (подписка на последние 200)

Запись — diff по стабильному JSON против последнего известного серверного состояния; изменение только `amt`
у позиции склада пишется как `increment(delta)`, чтобы одновременные списания не терялись.
Роли (R1): **владелец** (`owner == uid`) — полный доступ; **гость** (email в `guests`) — читает бар, `stock`, `rec`
и свой `guests/{email}`, пишет только своё имя `own`; журнал гостю закрыт. Бары не создаются и не удаляются из приложения:
вошедший без бара видит «Нет доступа» (`status: 'noaccess'`). Запросы: `where('owner','==',uid)` и
`where('guests','array-contains',email)`; у гостя один бар.
Интерфейс гостя: вкладки «Склад» (только просмотр: напиток в бокале без остатка и миллилитров — винный бокал, рокс,
стопка или хайбол по `domain/glass.ts`; закончившееся, фрукты и сиропы скрыты; карточка вина без «Изменить»), «Коктейли» (только доступные,
без кнопок) и «Журнал» (вместо журнала — блок «Вы в гостях»: имя, синхронизация, обновления, выход); «Докупить» скрыта,
листы с изменениями (`SheetHost`) гостю не открываются.
Гость в облако ничего не пишет (`push` только для владельца), на журнал не подписан. Пока он гость, его собственные
локальные данные лежат в `localStorage['homebar.guestBackup']` и возвращаются при выходе или потере доступа.
Автор записи журнала — `LogEntry.by` (имя из Google, иначе email), задаётся `setLogAuthor()` из облака.

Правила доступа — `firestore.rules` в репозитории (источник правды), тесты — `rules-tests/` на эмуляторе
(`npm run test:rules`, нужна Java и доступ к загрузке эмулятора). В консоль Firebase правила публикуются вручную,
после подтверждения владельца.

### Обновления PWA (sync/pwa.ts)
vite-plugin-pwa в режиме `registerType: 'prompt'`: новая версия скачивается в фоне и ждёт.
Установленная PWA обычно разворачивается из фона без перезагрузки, и браузер сам `sw.js` не перепроверяет,
поэтому `registration.update()` вызывается при возврате в приложение (`visibilitychange`, не чаще раза в минуту)
и раз в 30 минут, пока оно открыто. Когда версия готова — `usePwa.available`, плашка `app/UpdateBanner`
«Доступна новая версия» с кнопками «Обновить» (SKIP_WAITING + перезагрузка) и «Позже».
Перезагрузка только по кнопке, чтобы не потерять ввод. Версия сборки (`__APP_COMMIT__`, `__APP_BUILT__`
из `define` в vite.config.ts) и кнопка «Проверить обновления» — в «Журнал» → «Данные».
«Что нового»: при сборке `vite.config.ts` кладёт последние 150 коммитов (`__APP_CHANGELOG__`: хэш, дата, заголовок),
`domain/changelog.ts` оставляет `feat`/`fix`/`perf` по Conventional Commits и группирует по дням (лист `changes`,
кнопка в «Данных»). При запуске `noteVersion()` сравнивает версию с `localStorage['homebar.seenVersion']`
(отдельный ключ, `homebar.v1` не трогает) и, если есть новые записи, показывает плашку «Приложение обновлено».
В деплое `fetch-depth: 0`, иначе история пустая.
GitHub Pages отдаёт файлы с `max-age=600`, поэтому до ~10 минут после деплоя CDN может ещё отдавать старый `sw.js`.

## Правила кода
- Строгий TypeScript, без `any`. Именованные экспорты. Компоненты — функции.
- Стили — CSS Modules рядом с компонентом; общие токены — CSS-переменные из `styles/tokens.css`.
- Весь текст интерфейса на русском, как в эталоне.
- Логика — в `domain/` и покрыта тестами; компоненты тонкие.
- Пользовательские данные выводить только как текст (React это делает), без `dangerouslySetInnerHTML`.
