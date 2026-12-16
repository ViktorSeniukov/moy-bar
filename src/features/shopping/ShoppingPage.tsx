import { buyRecommendations, ingredientOf, lowStock } from '../../domain/logic';
import type { IngKey } from '../../domain/types';
import { fmt } from '../../lib/format';
import { useBar } from '../../store/barStore';
import { openSheet } from '../../app/sheets';
import { toast } from '../../app/notify';
import { Button, Card, CardGrid, CardTitle, Column, EmptyState, GroupHeading, ListRow, Muted, Row, TwoColumns } from '../../ui';
import s from './Shopping.module.css';

/** «Купил» по ингредиенту: долить в самую пустую позицию или завести новую. */
function bought(k: IngKey) {
  const ex = useBar.getState().stock.filter((x) => x.ing === k).sort((a, b) => a.amt - b.amt)[0];
  openSheet(ex ? { t: 'buy', id: ex.id } : { t: 'new', pre: k });
}

function toShop(keys: IngKey[]) {
  useBar.getState().addToShop(keys);
  toast('Добавлено в список покупок');
}

/** Докупить: список покупок сверху, ниже — что открыть одной покупкой и что на исходе. */
export function ShoppingPage() {
  const st = useBar();
  const recs = buyRecommendations(st);
  const lows = lowStock(st);
  const name = (k: IngKey) => ingredientOf(st, k).n;

  const copy = () => {
    const text = 'Купить:\n' + st.shop.map((k) => '— ' + name(k)).join('\n');
    navigator.clipboard.writeText(text).then(() => toast('Список скопирован'), () => toast('Не удалось скопировать'));
  };

  return (
    <>
      <Card className={s.list}>
        <Row className={s.head}>
          <CardTitle>Список покупок</CardTitle>
          {st.shop.length > 0 && <Button size="sm" variant="ghost" onClick={copy}>Скопировать</Button>}
        </Row>
        {st.shop.length ? (
          st.shop.map((k) => (
            <ListRow key={k}>
              <b>{name(k)}</b>
              <Row>
                <Button size="sm" onClick={() => bought(k)}>Купил</Button>
                <Button size="sm" variant="ghost" onClick={() => useBar.getState().removeFromShop(k)}>Убрать</Button>
              </Row>
            </ListRow>
          ))
        ) : (
          <Muted as="p">Пока пусто. Добавляйте сюда из рецептов и подсказок ниже.</Muted>
        )}
      </Card>
      <TwoColumns>
        <section>
          <GroupHeading first>Что открыть одной покупкой</GroupHeading>
          <CardGrid single>
            {recs.length ? (
              recs.map((o) => (
                <Card as="article" key={o.ing} className={s.need}>
                  <div>
                    <h3>{name(o.ing)}</h3>
                    {o.unlocks.length > 0 && (
                      <p><b>Сразу откроет:</b> {o.unlocks.join(', ')}</p>
                    )}
                    {o.near.length > 0 && (
                      <Muted as="p">На шаг ближе: {o.near.map((n) => `${n.name} (ещё ${n.others.map(name).join(', ')})`).join('; ')}</Muted>
                    )}
                    <Row className={s.actions}>
                      {st.shop.includes(o.ing) ? (
                        <Muted className={s.inList}>В списке покупок</Muted>
                      ) : (
                        <Button size="sm" variant="ghost" onClick={() => toShop([o.ing])}>В список</Button>
                      )}
                      <Button size="sm" onClick={() => bought(o.ing)}>Купил</Button>
                    </Row>
                  </div>
                  <div className={s.big} aria-label={`откроет ${o.unlocks.length}`}>
                    +{o.unlocks.length}
                    <small>{o.unlocks.length === 1 ? 'рецепт' : 'рецептов'}</small>
                  </div>
                </Card>
              ))
            ) : (
              <EmptyState title="Всё есть" text="Каждый рецепт либо уже доступен, либо требует больше двух покупок." />
            )}
          </CardGrid>
        </section>
        <Column>
          <Card>
            <CardTitle>На исходе</CardTitle>
            {lows.length ? (
              lows.map((x) => (
                <ListRow key={x.id}>
                  <span>
                    <b>{x.name}</b>
                    <br />
                    <Muted small>{x.amt <= 0 ? 'закончилось' : `осталось ${fmt(x.amt)} ${ingredientOf(st, x.ing).u}`}</Muted>
                  </span>
                  {st.shop.includes(x.ing) ? (
                    <Muted small>в списке</Muted>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => toShop([x.ing])}>В список</Button>
                  )}
                </ListRow>
              ))
            ) : (
              <Muted as="p">Всего хватает.</Muted>
            )}
          </Card>
        </Column>
      </TwoColumns>
    </>
  );
}
