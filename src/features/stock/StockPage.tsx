import { guestStock } from '../../domain/glass';
import { ingredientOf } from '../../domain/logic';
import { CATEGORIES } from '../../domain/seed';
import type { Category, StockItem } from '../../domain/types';
import { useBar } from '../../store/barStore';
import { openSheet } from '../../app/sheets';
import { useView } from '../../app/view';
import { useNow } from '../../lib/useNow';
import { useIsGuest } from '../../sync/useCloud';
import { Button, CardGrid, Chip, ChipRow, DemoNote, EmptyState, GroupHeading, SearchInput, Toolbar } from '../../ui';
import { StockCard } from './StockCard';

/** Склад: поиск, группы по разделам, карточки бутылок. */
export function StockPage() {
  const st = useBar();
  const q = useView((v) => v.stockQuery);
  const onlyFridge = useView((v) => v.stockFridge);
  const setView = useView((v) => v.set);
  const now = useNow();
  const guest = useIsGuest();
  /** Гость видит только то, что есть и что показывается в бокале. */
  const visible = guest ? guestStock(st) : st.stock;
  const inFridge = visible.filter((s) => s.fridge !== undefined).length;
  const qq = q.trim().toLowerCase();
  const hay = (s: StockItem) => {
    const w = s.wine;
    return [s.name, ingredientOf(st, s.ing).n, w?.producer, w?.grape, w?.country, w?.region, w?.year].filter(Boolean).join(' ').toLowerCase();
  };
  const items = visible.filter((s) => (!qq || hay(s).includes(qq)) && (!onlyFridge || s.fridge !== undefined));
  const catOf = (s: StockItem): Category => {
    const c = ingredientOf(st, s.ing).c;
    return c in CATEGORIES ? c : 'fresh';
  };
  const groups = (Object.keys(CATEGORIES) as Category[])
    .map((c) => ({
      c,
      list: items
        .filter((s) => catOf(s) === c)
        .sort((a, b) => Number(b.amt > 0) - Number(a.amt > 0) || a.name.localeCompare(b.name, 'ru')),
    }))
    .filter((g) => g.list.length);

  return (
    <>
      <Toolbar>
        <SearchInput placeholder="Поиск по складу" aria-label="Поиск по складу" value={q} onChange={(e) => setView({ stockQuery: e.target.value })} />
        {!guest && <Button variant="brass" onClick={() => openSheet({ t: 'new' })}>+ Купил новое</Button>}
      </Toolbar>
      {(inFridge > 0 || onlyFridge) && (
        <ChipRow label="Фильтр склада">
          <Chip pressed={!onlyFridge} onClick={() => setView({ stockFridge: false })}>Всё</Chip>
          <Chip pressed={onlyFridge} onClick={() => setView({ stockFridge: true })}>❄ В холодильнике · {inFridge}</Chip>
        </ChipRow>
      )}
      <DemoNote show={!guest && !st.log.length} />
      {groups.length ? (
        groups.map((g) => (
          <section key={g.c} aria-label={CATEGORIES[g.c]}>
            <GroupHeading>{CATEGORIES[g.c]}</GroupHeading>
            <CardGrid>
              {g.list.map((s) => (
                <StockCard key={s.id} item={s} ingredient={ingredientOf(st, s.ing)} now={now} readOnly={guest} />
              ))}
            </CardGrid>
          </section>
        ))
      ) : (
        <EmptyState title="Пусто" text={onlyFridge && !qq ? (guest ? 'В холодильнике ничего нет.' : 'В холодильнике ничего нет — отметьте бутылку кнопкой ❄ на карточке.') : qq ? 'Ничего не нашлось.' : guest ? 'Склад пуст.' : 'Добавьте первую бутылку кнопкой «Купил новое».'} />
      )}
    </>
  );
}
