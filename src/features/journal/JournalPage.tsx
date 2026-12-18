import { statsLast30 } from '../../domain/logic';
import { logLabel, logTone } from '../../domain/logKind';
import { fmt, formatLogDate, plural } from '../../lib/format';
import { useBar } from '../../store/barStore';
import { openSheet } from '../../app/sheets';
import { toast, undoLog } from '../../app/notify';
import { GuestPanel } from '../../sync/GuestPanel';
import { SyncCard } from '../../sync/SyncCard';
import { useCloud } from '../../sync/useCloud';
import { MOBILE_QUERY, useMediaQuery } from '../../lib/useMediaQuery';
import { VersionInfo } from './VersionInfo';
import { Button, Card, CardTitle, Column, ConfirmButton, GroupHeading, ListRow, Muted, Row, TwoColumns, cx } from '../../ui';
import s from './Journal.module.css';

/** Журнал действий с отменой, статистика за 30 дней, синхронизация и данные. */
export function JournalPage() {
  const guest = useCloud((c) => c.role === 'guest');
  return guest ? <GuestPanel /> : <OwnerJournal />;
}

/** Журнал владельца (и локального режима). */
function OwnerJournal() {
  const st = useBar();
  const stats = statsLast30(st, Date.now());
  const cloudReady = useCloud((c) => c.status === 'ready');
  // На телефоне длинный журнал сворачиваем (по умолчанию скрыт), на широком экране — сразу список.
  const mobile = useMediaQuery(MOBILE_QUERY);
  const entries = st.log.map((e) => {
    const tone = logTone(e);
    return (
      <ListRow key={e.id} className={cx(e.u && s.undone)}>
        <span className={s.entry}>
          <span className={cx(s.badge, s.kind, s[tone])} data-tone={tone}>{logLabel(e.k)}</span>
          <span className={s.body}>
            <span className={s.t}>
              <span className={s.date}>{formatLogDate(e.t)}</span>
              {e.by && <span className={s.by}> · {e.by}</span>}
            </span>
            <br />
            <span className={s.x}>{e.txt}</span>
          </span>
        </span>
        {e.u ? (
          <Muted small>отменено</Muted>
        ) : e.ch.length || e.fp?.length ? (
          <Button size="sm" variant="ghost" onClick={() => undoLog(e.id)}>Отменить</Button>
        ) : null}
      </ListRow>
    );
  });

  return (
    <TwoColumns>
      <section>
        <GroupHeading first>Журнал</GroupHeading>
        <Card>
          {st.log.length ? (
            mobile ? (
              <details className={s.acc}>
                <summary>
                  <span>
                    {st.log.length} {plural(st.log.length, ['запись', 'записи', 'записей'])}
                  </span>
                  <span className={s.toggle} aria-hidden="true" />
                </summary>
                <div className={s.entries}>{entries}</div>
              </details>
            ) : (
              entries
            )
          ) : (
            <Muted as="p" className={s.flat}>Здесь появятся покупки, выпитое и приготовленные коктейли. Любое действие можно отменить.</Muted>
          )}
        </Card>
      </section>
      <Column>
        <Card>
          <CardTitle>За 30 дней</CardTitle>
          <div className={s.stats}>
            <div className={s.stat}>
              <div className={s.big}>{stats.made}</div>
              <Muted small>коктейлей и шотов</Muted>
            </div>
            <div className={s.stat}>
              <div className={s.big}>{fmt(Math.round(stats.strongMl))}</div>
              <Muted small>мл крепкого</Muted>
            </div>
          </div>
          {stats.favorite && (
            <p className={s.fav}>
              Любимый: <b>{stats.favorite[0]}</b> ({stats.favorite[1]})
            </p>
          )}
        </Card>
        <SyncCard />
        <Card>
          <CardTitle>Данные</CardTitle>
          <Muted as="p" className={s.note}>
            {cloudReady
              ? 'Данные синхронизируются через облако. Резервная копия на всякий случай:'
              : 'Сейчас данные хранятся только в этом браузере. Резервная копия поможет перенести бар на другое устройство.'}
          </Muted>
          <Row>
            <Button size="sm" onClick={() => openSheet({ t: 'export' })}>Экспорт</Button>
            <Button size="sm" variant="ghost" onClick={() => openSheet({ t: 'import' })}>Импорт</Button>
            <ConfirmButton size="sm" confirmText="Заменить всё демо?" onConfirm={() => { useBar.getState().resetDemo(); toast('Загружены демо-данные'); }}>
              Демо-данные
            </ConfirmButton>
            <ConfirmButton size="sm" confirmText="Точно очистить склад?" onConfirm={() => { useBar.getState().wipeStock(); toast('Склад очищен, рецепты оставлены'); }}>
              Очистить всё
            </ConfirmButton>
          </Row>
          <VersionInfo />
        </Card>
      </Column>
    </TwoColumns>
  );
}
