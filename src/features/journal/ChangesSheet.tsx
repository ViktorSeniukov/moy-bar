import { CHANGE_TYPES, groupByDay, parseChangelog, scopeLabel } from '../../domain/changelog';
import { APP_CHANGELOG } from '../../sync/pwa';
import { Muted, Sheet } from '../../ui';
import s from './Journal.module.css';

function dayLabel(day: string): string {
  const d = new Date(`${day}T12:00:00`);
  return isNaN(d.getTime()) ? day : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** «Что нового»: новые возможности и исправления по дням (из коммитов main). */
export function ChangesSheet({ onClose }: { onClose: () => void }) {
  const days = groupByDay(parseChangelog(APP_CHANGELOG));
  return (
    <Sheet title="Что нового" onClose={onClose} okText="">
      {days.length ? (
        days.map((d) => (
          <section key={d.day} className={s.day}>
            <h3 className={s.dayTitle}>{dayLabel(d.day)}</h3>
            <ul className={s.changes}>
              {d.entries.map((e) => {
                const scope = scopeLabel(e.scope);
                return (
                  <li key={e.hash} className={s.change}>
                    <span className={`${s.badge} ${s[e.type]}`}>{CHANGE_TYPES[e.type]}</span>
                    <span>
                      {scope && <b>{scope}: </b>}
                      {e.text}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      ) : (
        <Muted as="p">Здесь появятся новые возможности и исправления.</Muted>
      )}
    </Sheet>
  );
}
