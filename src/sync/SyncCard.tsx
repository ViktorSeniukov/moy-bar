import { useState, type FormEvent } from 'react';
import { Button } from '../ui/Button';
import { Card, CardTitle } from '../ui/Card';
import { ConfirmButton } from '../ui/ConfirmButton';
import { GUEST_NAME_MAX, type GuestInfo } from '../domain/guests';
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
            Войдите, чтобы бар был одинаковым на всех ваших устройствах, а гости могли смотреть, что можно приготовить.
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
  const { email: me, isOwner, bars, currentBarId, openBar, signOut } = useCloud();
  const others = bars.filter((b) => b.id !== currentBarId);
  return (
    <>
      <p className={s.me}>
        Вы вошли как <b>{me}</b>
        {isOwner && <span className={s.mut}> · владелец бара</span>}.
      </p>
      {isOwner && <Guests />}
      {others.length > 0 && (
        <>
          <p className={s.subGap}>Другие ваши бары:</p>
          {others.map((b) => (
            <div className={s.li} key={b.id}>
              <span>{b.name}</span>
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

/** Гости бара — видит и меняет только владелец. */
function Guests() {
  const { guests, addGuest, removeGuest } = useCloud();
  const [em, setEm] = useState('');
  const [nm, setNm] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const ok = await addGuest(em, nm);
    setBusy(false);
    if (ok) {
      setEm('');
      setNm('');
    }
  };

  return (
    <>
      <p className={s.sub}>{guests.length ? 'Гости бара:' : 'Гостей пока нет.'}</p>
      {guests.map((g) => (
        <GuestRow key={g.email} g={g} onRemove={() => void removeGuest(g.email)} />
      ))}
      <form className={s.form} onSubmit={(e) => void submit(e)}>
        <input
          className={s.input}
          type="email"
          placeholder="email Google-аккаунта"
          aria-label="Email гостя"
          value={em}
          onChange={(e) => setEm(e.target.value)}
        />
        <input
          className={s.input}
          placeholder="Имя (необязательно)"
          aria-label="Имя гостя"
          maxLength={GUEST_NAME_MAX}
          value={nm}
          onChange={(e) => setNm(e.target.value)}
        />
        <Button size="sm" type="submit" disabled={busy}>
          Пригласить
        </Button>
      </form>
      <p className={s.note}>
        Гость войдёт через Google с этим email и увидит только коктейли, которые можно приготовить. Склад и журнал ему не видны.
      </p>
    </>
  );
}

function GuestRow({ g, onRemove }: { g: GuestInfo; onRemove: () => void }) {
  const renameGuest = useCloud((c) => c.renameGuest);
  const [edit, setEdit] = useState(false);
  const [nm, setNm] = useState(g.name ?? '');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (await renameGuest(g.email, nm)) setEdit(false);
  };

  return (
    <div className={s.li}>
      {edit ? (
        <form className={s.row} onSubmit={(e) => void save(e)}>
          <input
            className={s.input}
            aria-label={`Имя гостя ${g.email}`}
            placeholder="Имя"
            maxLength={GUEST_NAME_MAX}
            value={nm}
            onChange={(e) => setNm(e.target.value)}
            autoFocus
          />
          <Button size="sm" type="submit">
            Сохранить
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEdit(false)}>
            Отмена
          </Button>
        </form>
      ) : (
        <>
          <span>
            <b>{g.name || g.email}</b>
            {g.own && g.own !== g.name && <span className={s.mut}> · сам назвался «{g.own}»</span>}
            {g.name && <span className={s.mut}> · {g.email}</span>}
          </span>
          <span className={s.row}>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setNm(g.name ?? '');
                setEdit(true);
              }}
            >
              Имя
            </Button>
            <ConfirmButton size="sm" confirmText="Закрыть доступ?" onConfirm={onRemove}>
              Убрать
            </ConfirmButton>
          </span>
        </>
      )}
    </div>
  );
}
