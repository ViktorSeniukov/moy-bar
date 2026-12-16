import { guestRecipes } from '../../domain/guests';
import { ingredientOf, sortRecipesForList } from '../../domain/logic';
import { GuestPanel } from '../../sync/GuestPanel';
import { useCloud } from '../../sync/cloud';
import { useBar } from '../../store/barStore';
import { openSheet } from '../../app/sheets';
import { useView, type RecipeFilter } from '../../app/view';
import { Button, CardGrid, Chip, ChipRow, DemoNote, EmptyState, Row, SearchInput, Toolbar } from '../../ui';
import { RecipeCard } from './RecipeCard';
import s from './Cocktails.module.css';

const FILTERS: [RecipeFilter, string][] = [['all', 'Все'], ['ok', 'Можно сейчас'], ['one', 'Не хватает одного'], ['shot', 'Шоты']];

/** Барная карта: фильтры, поиск по названию или ингредиенту, карточки рецептов. */
export function CocktailsPage() {
  const guest = useCloud((c) => c.role === 'guest');
  return guest ? <GuestCocktails /> : <OwnerCocktails />;
}

const GUEST_FILTERS: [RecipeFilter, string][] = [['all', 'Все'], ['shot', 'Шоты']];

/** Гость: только то, что можно приготовить сейчас, без кнопок; ниже — блок гостя. */
function GuestCocktails() {
  const st = useBar();
  const { recipeQuery: q, filter, set } = useView();
  const qq = q.trim().toLowerCase();
  const shots = filter === 'shot';
  const list = guestRecipes(st).filter(
    (r) =>
      (!shots || r.kind === 'Шот') &&
      (!qq || `${r.name} ${r.items.map((x) => ingredientOf(st, x.i).n).join(' ')}`.toLowerCase().includes(qq)),
  );
  return (
    <>
      <Toolbar>
        <ChipRow label="Фильтр рецептов">
          {GUEST_FILTERS.map(([k, n]) => (
            <Chip key={k} pressed={k === 'shot' ? shots : !shots} onClick={() => set({ filter: k })}>{n}</Chip>
          ))}
        </ChipRow>
        <Row className={s.tools}>
          <SearchInput className={s.search} placeholder="Название или ингредиент" aria-label="Поиск рецептов" value={q} onChange={(e) => set({ recipeQuery: e.target.value })} />
        </Row>
      </Toolbar>
      <CardGrid className={s.list}>
        {list.length ? list.map((r) => <RecipeCard key={r.id} recipe={r} readOnly />) : <EmptyState title="Ничего не нашлось" text="Сейчас из того, что есть в баре, такое не приготовить." />}
      </CardGrid>
      <GuestPanel />
    </>
  );
}

function OwnerCocktails() {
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
