import { stockLevel } from '../../domain/logic';
import { CATEGORY_COLORS } from '../../domain/seed';
import type { Ingredient, StockItem } from '../../domain/types';
import { fmt } from '../../lib/format';
import { openSheet } from '../../app/sheets';
import { Bottle, Button, Card, Count, Row, cx } from '../../ui';
import s from './StockCard.module.css';

export function StockCard({ item, ingredient: i }: { item: StockItem; ingredient: Ingredient }) {
  const level = stockLevel(item);
  const amount =
    item.amt <= 0 ? 'Закончилось' : `${fmt(item.amt)}${item.size ? ' из ' + fmt(item.size) : ''} ${i.u}`;
  return (
    <Card as="article" className={cx(s.sc, level !== 'ok' && s[level])}>
      <div>
        {item.size ? (
          <Bottle level={item.amt / item.size} color={CATEGORY_COLORS[i.c] ?? '#9bbf5a'} />
        ) : (
          <Count value={fmt(item.amt)} unit={i.u} />
        )}
      </div>
      <div className={s.si}>
        <h3 className={s.name}>{item.name}</h3>
        <span className={s.ing}>{i.n}</span>
        <span className={s.amt}>{amount}</span>
        <Row>
          <Button size="sm" disabled={item.amt <= 0} onClick={() => openSheet({ t: 'use', id: item.id })}>Выпил</Button>
          <Button size="sm" variant="ghost" onClick={() => openSheet({ t: 'buy', id: item.id })}>Купил</Button>
          <Button size="sm" variant="ghost" icon aria-label={`Изменить: ${item.name}`} onClick={() => openSheet({ t: 'edit', id: item.id })}>✎</Button>
        </Row>
      </div>
    </Card>
  );
}
