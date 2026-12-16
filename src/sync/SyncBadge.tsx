import { cx } from '../ui/cx';
import { useCloud, type CloudStatus } from './cloud';
import s from './SyncBadge.module.css';

const TEXT: Record<Exclude<CloudStatus, 'off'>, string> = {
  ready: 'Синхронизировано',
  loading: 'Подключаюсь…',
  signedout: 'Только на этом устройстве',
  error: 'Нет связи с облаком',
  noaccess: 'Нет доступа',
};

/**
 * Статус облака справа от названия бара; ведёт в «Журнал», где блок «Синхронизация» (у гостя — «Вы в гостях»).
 * Когда всё синхронизировано — только зелёная точка (текст — для читалок и подсказки), иначе точка и текст.
 * Скрыт, когда облако выключено.
 */
export function SyncBadge() {
  const status = useCloud((c) => c.status);
  if (status === 'off') return null;
  return (
    <a
      className={cx(s.sync, status === 'ready' && s.on)}
      href="#zhurnal"
      title={TEXT[status]}
      aria-label={TEXT[status]}
    >
      <i className={s.dot} aria-hidden="true" />
      {status !== 'ready' && TEXT[status]}
    </a>
  );
}
