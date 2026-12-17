import { FRESH_ICON_NAMES, freshIconOf } from '../../domain/freshIcon';
import { canFridge, fridgeStatus, toFridgePatch } from '../../domain/fridge';
import { GLASS_NAMES, glassOf } from '../../domain/glass';
import { stockLevel } from '../../domain/logic';
import { liquidColor, wineSubtitle } from '../../domain/wine';
import type { Ingredient, StockItem } from '../../domain/types';
import { fmt } from '../../lib/format';
import { openSheet } from '../../app/sheets';
import { toast } from '../../app/notify';
import { useBar } from '../../store/barStore';
import { Bottle, Button, Card, Count, FreshIcon, Glass, Row, cx } from '../../ui';
import { Hearts } from './Hearts';
import s from './StockCard.module.css';

/** `readOnly` — для гостя: напиток в бокале, без остатка и уровня; холодильник виден, кнопок действий нет; карточка вина открывается. */
export function StockCard({ item, ingredient: i, now, readOnly = false }: { item: StockItem; ingredient: Ingredient; now: number; readOnly?: boolean }) {
  const ingMap = useBar((x) => x.ing);
  const fridge = fridgeStatus({ ing: ingMap }, item, now);
  const openFridge = () => openSheet({ t: 'fridge', id: item.id });
  const toFridge = () => {
    const bar = useBar.getState();
    const logId = bar.setFridge(item.id, toFridgePatch(bar, item, Date.now()));
    if (logId) toast(useBar.getState().log[0].txt, logId);
  };
  const level = readOnly ? 'ok' : stockLevel(item);
  const glass = readOnly ? glassOf({ ing: ingMap }, item) : null;
  const wine = i.c === 'wine';
  const fresh = i.c === 'fresh' ? freshIconOf({ ing: ingMap }, item) : null;
  const sub = wine ? wineSubtitle(item.wine) : '';
  const amount =
    item.amt <= 0 ? 'Закончилось' : `${fmt(item.amt)}${item.size ? ' из ' + fmt(item.size) : ''} ${i.u}`;
  const openCard = () => openSheet({ t: 'wine', id: item.id });
  return (
    <Card as="article" className={cx(s.sc, level !== 'ok' && s[level])}>
      <div>
        {glass ? (
          <span role="img" aria-label={GLASS_NAMES[glass]} title={GLASS_NAMES[glass]}>
            <Glass kind={glass} color={liquidColor({ ing: ingMap }, item)} />
          </span>
        ) : fresh ? (
          <span role="img" aria-label={FRESH_ICON_NAMES[fresh]} title={FRESH_ICON_NAMES[fresh]}>
            <FreshIcon kind={fresh} />
          </span>
        ) : item.size ? (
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
        {!readOnly && <span className={s.amt}>{amount}</span>}
        {fridge && readOnly && (
          <span className={cx(s.fridge, fridge.level !== 'ok' && s[fridge.level])}>
            <span aria-hidden="true">❄</span> {fridge.text}
            {fridge.openedText && <span className={s.fridgeSub}>{fridge.openedText}{fridge.note ? ` · ${fridge.note}` : ''}</span>}
          </span>
        )}
        {fridge && !readOnly && (
          <button
            type="button"
            className={cx(s.fridge, fridge.level !== 'ok' && s[fridge.level])}
            onClick={openFridge}
            aria-label={`Холодильник: ${[fridge.text, fridge.openedText, fridge.note].filter(Boolean).join(', ')}. Изменить`}
          >
            <span aria-hidden="true">❄</span> {fridge.text}
            {fridge.openedText && <span className={s.fridgeSub}>{fridge.openedText}{fridge.note ? ` · ${fridge.note}` : ''}</span>}
          </button>
        )}
        {!readOnly && (
          <Row>
            <Button size="sm" disabled={item.amt <= 0} onClick={() => openSheet({ t: 'use', id: item.id })}>Выпил</Button>
            <Button size="sm" variant="ghost" onClick={() => openSheet({ t: 'buy', id: item.id })}>Купил</Button>
            {!fridge && canFridge({ ing: ingMap }, item) && (
              <Button size="sm" variant="ghost" icon aria-label={`В холодильник: ${item.name}`} title="В холодильник" onClick={toFridge}>❄</Button>
            )}
            <Button size="sm" variant="ghost" icon aria-label={`Изменить: ${item.name}`} onClick={() => openSheet({ t: 'edit', id: item.id })}>✎</Button>
          </Row>
        )}
      </div>
    </Card>
  );
}
