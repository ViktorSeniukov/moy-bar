import type { ReactNode } from 'react';
import { ingredientOf } from '../../domain/logic';
import { WINE_SCALES, formatServeTemp, liquidColor, wineTypeLabel } from '../../domain/wine';
import { fmt } from '../../lib/format';
import { useBar } from '../../store/barStore';
import { openSheet } from '../../app/sheets';
import { useIsGuest } from '../../sync/useCloud';
import { Bottle, Glass, Hint, Sheet } from '../../ui';
import { Hearts } from './Hearts';
import s from './WineSheet.module.css';

/** «Карточка вина»: характеристики бутылки как на карточке SrceVino; оценку можно поставить прямо здесь. */
export function WineSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const st = useBar();
  const guest = useIsGuest();
  const item = st.stock.find((x) => x.id === id);
  if (!item) return null;
  const w = item.wine ?? {};
  const i = ingredientOf(st, item.ing);
  const head = [w.grape, w.year].filter(Boolean).join(' | ');
  const type = wineTypeLabel(st, item);
  const rows: [string, ReactNode][] = (
    [
      ['Сорт', w.grape],
      ['Тип', type],
      ['Цвет', w.shade],
      ['Прозрачность', w.clarity],
    ] as [string, string | undefined][]
  ).filter((r): r is [string, string] => !!r[1]);
  const tasting = ([['Аромат', w.aroma], ['Вкус', w.taste]] as [string, string | undefined][]).filter((r): r is [string, string] => !!r[1]);
  const serve = ([['Температура подачи', formatServeTemp(w.temp)], ['Крепость', w.abv ? `${fmt(w.abv)}% vol` : undefined]] as [string, string | undefined][]).filter(
    (r): r is [string, string] => !!r[1],
  );
  const scales = WINE_SCALES.filter((x) => w[x.key]);
  const place = [w.region, w.country].filter(Boolean).join(' / ');
  const empty = !Object.keys(w).some((k) => k !== 'rating' && k !== 'srce');

  const setRating = (rating: number | undefined) => {
    const cur = useBar.getState().stock.find((x) => x.id === id)?.wine ?? {};
    useBar.getState().updateStockItem(id, { wine: { ...cur, rating: rating as typeof cur.rating } });
  };

  return (
    <Sheet
      title={item.name}
      onClose={onClose}
      okText={guest ? '' : 'Изменить'}
      onSubmit={
        guest
          ? undefined
          : () => {
              openSheet({ t: 'edit', id });
              return false;
            }
      }
    >
      <div className={s.card}>
        <div className={s.top}>
          <div className={s.head}>
            {w.srce && <span className={s.brand}>SrceVino</span>}
            {w.producer && <p className={s.producer}>{w.producer}</p>}
            {head && <p className={s.sub}>{head}</p>}
            {!w.producer && !head && <p className={s.sub}>{i.n}</p>}
          </div>
          {guest && (
            <div className={s.btl} role="img" aria-label="Винный бокал">
              <Glass kind="wine" color={liquidColor(st, item)} />
            </div>
          )}
          {item.size > 0 && !guest && (
            <div className={s.btl}>
              <Bottle level={item.amt / item.size} color={liquidColor(st, item)} />
              <span>{fmt(item.amt)} мл</span>
            </div>
          )}
        </div>

        {w.desc && <p className={s.desc}>{w.desc}</p>}

        {rows.length > 0 && <Dl rows={rows} />}

        {scales.length > 0 && (
          <div className={s.scales}>
            {scales.map((x) => (
              <div key={x.key} className={s.scaleRow}>
                <span className={s.term}>{x.label}</span>
                <Hearts label={x.label} value={w[x.key]} />
              </div>
            ))}
          </div>
        )}

        {tasting.length > 0 && <Dl rows={tasting} />}
        {serve.length > 0 && <Dl rows={serve} compact />}

        {w.pair && w.pair.length > 0 && (
          <section className={s.block}>
            <h3 className={s.bh}>Рекомендации по сочетанию</h3>
            <ul className={s.pair}>
              {w.pair.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </section>
        )}

        {place && (
          <section className={s.block}>
            <h3 className={s.bh}>Регион</h3>
            <p className={s.plain}>{place}</p>
          </section>
        )}

        <section className={s.notes}>
          <div className={s.rating}>
            <h3 className={s.bh}>Оценка</h3>
            <Hearts label="Оценка" value={w.rating} onChange={guest ? undefined : setRating} />
          </div>
          {w.notes ? <p className={s.plain}>{w.notes}</p> : <Hint className={s.noNotes}>Заметок пока нет.</Hint>}
        </section>

        {empty && !guest && <Hint>Характеристики не заполнены — нажмите «Изменить», чтобы перенести их с карточки.</Hint>}
      </div>
    </Sheet>
  );
}

function Dl({ rows, compact }: { rows: [string, ReactNode][]; compact?: boolean }) {
  return (
    <dl className={compact ? `${s.dl} ${s.compact}` : s.dl}>
      {rows.map(([k, v]) => (
        <div key={k} className={s.dlRow}>
          <dt className={s.term}>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
