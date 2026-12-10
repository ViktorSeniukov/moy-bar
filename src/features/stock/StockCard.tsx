import { stockLevel } from '../../domain/logic';
import { liquidColor, wineSubtitle } from '../../domain/wine';
import type { Ingredient, StockItem } from '../../domain/types';
import { fmt } from '../../lib/format';
import { openSheet } from '../../app/sheets';
import { useBar } from '../../store/barStore';
import { Bottle, Button, Card, Count, Row, cx } from '../../ui';
import { Hearts } from './Hearts';
import s from './StockCard.module.css';

export function StockCard({ item, ingredient: i }: { item: StockItem; ingredient: Ingredient }) {
  const ingMap = useBar((x) => x.ing);
  const level = stockLevel(item);
  const wine = i.c === 'wine';
  const sub = wine ? wineSubtitle(item.wine) : '';
  const amount =
    item.amt <= 0 ? 'Закончилось' : `${fmt(item.amt)}${item.size ? ' из ' + fmt(item.size) : ''} ${i.u}`;
  const openCard = () => openSheet({ t: 'wine', id: item.id });
  return (
    <Card as="article" className={cx(s.sc, level !== 'ok' && s[level])}>
      <div>
        {item.size ? (
          <Bottle level={item.amt / item.size} color={liquidColor({ ing: ingMap }, item)} />
        ) : (
          <Count value={fmt(item.amt)} unit={i.u} />
        )}
      </div>
      <div className={s.si}>
        <h3 className={s.name}>
          {wine ? (
            <button type="button" className={s.nameBtn} onClick={openCard}>{item.name}</button>
          ) : (
            item.name
          )}
        </h3>
        <span className={s.ing}>
          {i.n}
          {wine && item.wine?.srce && <span className={s.badge}>SrceVino</span>}
        </span>
        {sub && <span className={s.ing}>{sub}</span>}
        {wine && item.wine?.rating && <Hearts className={s.rating} label="Оценка" value={item.wine.rating} />}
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
