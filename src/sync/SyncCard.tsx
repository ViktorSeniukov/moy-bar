import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button';
import { Card, CardTitle } from '../ui/Card';
import { ConfirmButton } from '../ui/ConfirmButton';
import { useCloud } from './cloud';
import s from './SyncCard.module.css';

/** Блок «Синхронизация» в журнале (rSync() первой версии). */
export function SyncCard() {
  const c = useCloud();
  return (
    <Card className={s.card}>
      <CardTitle>Синхронизация</CardTitle>
      {c.status === 'off' && (
        <p className={`${s.p} ${s.mut} ${s.last}`}>
          Работает в установленной версии приложения (PWA). Здесь, в превью, данные хранятся только в этом браузере.
        </p>
      )}
      {c.status === 'loading' && <p className={s.mut}>Подключаюсь к облаку…</p>}
      {c.status === 'signedout' && (
        <>
          <p className={`${s.p} ${s.mut}`}>
            Войдите, чтобы бар был одинаковым на всех ваших устройствах и его можно было вести вместе с кем-то ещё.
          </p>
          <Button onClick={() => void c.signIn()}>Войти через Google</Button>
        </>
      )}
      {c.status === 'error' && (
        <>
          <p className={s.warn} role="alert">
            {c.err || 'Не удалось подключиться'}
          </p>
          <div className={s.row}>
            <Button size="sm" onClick={c.retry}>
              Повторить
            </Button>
            {c.signedIn && (
              <Button size="sm" variant="ghost" onClick={() => void c.signOut()}>
                Выйти
              </Button>
            )}
          </div>
        </>
      )}
      {c.status === 'ready' && <Ready />}
    </Card>
  );
}

function Ready() {
  const { email: me, isOwner, members, bars, currentBarId, addMember, removeMember, openBar, signOut } = useCloud();
  const [nm, setNm] = useState('');
  const [busy, setBusy] = useState(false);
  const others = bars.filter((b) => b.id !== currentBarId);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await addMember(nm);
    setBusy(false);
    if (ok) setNm('');
  };

  return (
    <>
      <p className={s.me}>
        Вы вошли как <b>{me}</b>.
      </p>
      <p className={s.sub}>Доступ к бару есть у:</p>
      {members.map((e) => (
        <div className={s.li} key={e}>
          <span>
            {e}
            {e === me && <span className={s.mut}> (вы)</span>}
          </span>
          {isOwner && e !== me && (
            <ConfirmButton size="sm" confirmText="Точно убрать?" onConfirm={() => void removeMember(e)}>
              Убрать
            </ConfirmButton>
          )}
        </div>
      ))}
      {isOwner ? (
        <>
          <form className={s.form} onSubmit={(e) => void submit(e)}>
            <input
              className={s.input}
              type="email"
              placeholder="email Google-аккаунта"
              aria-label="Email нового участника"
              value={nm}
              onChange={(e) => setNm(e.target.value)}
            />
            <Button size="sm" type="submit" disabled={busy}>
              Дать доступ
            </Button>
          </form>
          <p className={s.note}>Человек откроет приложение, войдёт через Google с этим email и сразу увидит ваш бар.</p>
        </>
      ) : (
        <p className={s.note}>Добавлять людей может владелец бара.</p>
      )}
      {others.length > 0 && (
        <>
          <p className={s.subGap}>Другие бары, к которым у вас есть доступ:</p>
          {others.map((b) => (
            <div className={s.li} key={b.id}>
              <span>
                {b.name} <span className={s.mut}>· {b.ownerEmail}</span>
              </span>
              <Button size="sm" variant="ghost" onClick={() => openBar(b.id)}>
                Открыть
              </Button>
            </div>
          ))}
        </>
      )}
      <div className={s.rowTop}>
        <Button size="sm" variant="ghost" onClick={() => void signOut()}>
          Выйти
        </Button>
      </div>
    </>
  );
}
