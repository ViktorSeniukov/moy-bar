import { useState, type FormEvent } from 'react';
import { GUEST_NAME_MAX } from '../domain/guests';
import { VersionInfo } from '../features/journal/VersionInfo';
import { Button } from '../ui/Button';
import { Card, CardTitle } from '../ui/Card';
import { useCloud } from './cloud';
import s from './SyncCard.module.css';

/** Блок гостя под коктейлями: чей бар, своё имя, синхронизация, обновления, выход. */
export function GuestPanel() {
  const c = useCloud();
  const [nm, setNm] = useState<string | null>(null);
  const value = nm ?? c.me.own ?? '';

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (await c.setMyName(value)) setNm(null);
  };

  return (
    <Card className={s.card}>
      <CardTitle>Вы в гостях</CardTitle>
      <p className={s.me}>
        Бар «{c.barName || 'Бар'}»{c.ownerEmail && <span className={s.mut}> · {c.ownerEmail}</span>}. Вы вошли как <b>{c.email}</b>.
      </p>
      <form className={s.form} onSubmit={(e) => void save(e)}>
        <input
          className={s.input}
          aria-label="Ваше имя"
          placeholder={c.me.name || 'Как вас называть'}
          maxLength={GUEST_NAME_MAX}
          value={value}
          onChange={(e) => setNm(e.target.value)}
        />
        <Button size="sm" type="submit" disabled={nm === null}>
          Сохранить имя
        </Button>
      </form>
      {c.me.name && <p className={s.note}>Владелец назвал вас «{c.me.name}».</p>}
      {c.status === 'error' && (
        <p className={s.warn} role="alert">
          {c.err || 'Нет связи с облаком'}
        </p>
      )}
      <div className={s.rowTop}>
        <Button size="sm" variant="ghost" onClick={c.retry}>
          Синхронизировать
        </Button>
        <Button size="sm" variant="ghost" onClick={() => void c.signOut()}>
          Выйти
        </Button>
      </div>
      <VersionInfo />
    </Card>
  );
}

/** Вошёл, но доступа нет: сайт закрыт полностью, можно только выйти. */
export function NoAccess() {
  const { email, signOut } = useCloud();
  return (
    <main className="wrap" id="main">
      <Card className={s.card}>
        <CardTitle>Нет доступа</CardTitle>
        <p className={s.me}>
          У аккаунта <b>{email}</b> нет доступа к бару. Если вас приглашали, попросите владельца проверить email.
        </p>
        <div className={s.rowTop}>
          <Button onClick={() => void signOut()}>Выйти</Button>
        </div>
      </Card>
    </main>
  );
}
