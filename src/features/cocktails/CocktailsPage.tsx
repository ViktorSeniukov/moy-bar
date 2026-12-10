import { ingredientOf, sortRecipesForList } from '../../domain/logic';
import { useBar } from '../../store/barStore';
import { openSheet } from '../../app/sheets';
import { useView, type RecipeFilter } from '../../app/view';
import { Button, CardGrid, Chip, ChipRow, DemoNote, EmptyState, Row, SearchInput, Toolbar } from '../../ui';
import { RecipeCard } from './RecipeCard';
import s from './Cocktails.module.css';

const FILTERS: [RecipeFilter, string][] = [['all', 'Все'], ['ok', 'Можно сейчас'], ['one', 'Не хватает одного'], ['shot', 'Шоты']];

/** Барная карта: фильтры, поиск по названию или ингредиенту, карточки рецептов. */
export function CocktailsPage() {
  const st = useBar();
  const { recipeQuery: q, filter, set } = useView();
  const qq = q.trim().toLowerCase();
  const found = st.rec.filter(
    (r) => !qq || `${r.name} ${r.items.map((x) => ingredientOf(st, x.i).n).join(' ')}`.toLowerCase().includes(qq),
  );
  const list = sortRecipesForList(st, found).filter(
    ({ r, miss }) => filter === 'all' || (filter === 'ok' && !miss) || (filter === 'one' && miss === 1) || (filter === 'shot' && r.kind === 'Шот'),
  );
  return (
    <>
      <Toolbar>
        <ChipRow label="Фильтр рецептов">
          {FILTERS.map(([k, n]) => (
            <Chip key={k} pressed={filter === k} onClick={() => set({ filter: k })}>{n}</Chip>
          ))}
        </ChipRow>
        <Row className={s.tools}>
          <SearchInput className={s.search} placeholder="Название или ингредиент" aria-label="Поиск рецептов" value={q} onChange={(e) => set({ recipeQuery: e.target.value })} />
          <Button variant="brass" onClick={() => openSheet({ t: 'recipe' })}>+ Рецепт</Button>
        </Row>
      </Toolbar>
      <DemoNote show={!st.log.length} />
      <CardGrid className={s.list}>
        {list.length ? list.map(({ r }) => <RecipeCard key={r.id} recipe={r} />) : <EmptyState title="Ничего не нашлось" text="Смените фильтр или добавьте свой рецепт." />}
      </CardGrid>
    </>
  );
}
