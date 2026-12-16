import { lowStock, missing } from '../domain/logic';
import { guestStats } from '../domain/guests';
import { plural } from '../lib/format';
import { useBar } from '../store/barStore';
import { useCloud } from '../sync/cloud';
import { SyncBadge } from '../sync/SyncBadge';
import { Tabs } from './Tabs';
import type { Route } from './useHashRoute';
import s from './Header.module.css';

/** Зелёная шапка: название, плашка синхронизации, итоги, вкладки. */
export function Header({ route }: { route: Route }) {
  const st = useBar();
  const guest = useCloud((c) => c.role === 'guest');
  const inStock = st.stock.filter((x) => x.amt > 0).length;
  const can = st.rec.filter((r) => !missing(st, r).length).length;
  const low = lowStock(st).length;
  return (
    <header className={s.top}>
      <div className={`wrap ${s.inner}`}>
        <div className={s.brand}>
          <div>
            <h1>Мой бар</h1>
            <p>Что на полке, что из этого приготовить и что докупить</p>
          </div>
          <SyncBadge />
        </div>
        {guest ? (
          <GuestStatsRow />
        ) : (
          <div className={s.stats}>
            <div className={s.stat}>
              <b>{inStock}</b>
              <span>позиций в наличии</span>
            </div>
            <div className={s.stat}>
              <b>
                {can}
                <small> / {st.rec.length}</small>
              </b>
              <span>рецептов доступно</span>
            </div>
            <div className={s.stat}>
              <b>{low}</b>
              <span>на исходе или кончилось</span>
            </div>
          </div>
        )}
        <Tabs route={route} variant="desk" guest={guest} />
      </div>
    </header>
  );
}

/** Шапка гостя: что можно приготовить сейчас и сколько вин на выбор. */
function GuestStatsRow() {
  const g = guestStats(useBar());
  return (
    <div className={s.stats}>
      <div className={s.stat}>
        <b>{g.cocktails}</b>
        <span>{plural(g.cocktails, ['коктейль', 'коктейля', 'коктейлей'])} можно приготовить</span>
      </div>
      <div className={s.stat}>
        <b>{g.shots}</b>
        <span>{plural(g.shots, ['шот', 'шота', 'шотов'])} можно приготовить</span>
      </div>
      <div className={s.stat}>
        <b>{g.wines}</b>
        <span>вин на выбор</span>
      </div>
    </div>
  );
}
