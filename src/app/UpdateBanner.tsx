import { applyUpdate, dismissUpdate, dismissUpdated, usePwa } from '../sync/pwa';
import { Button } from '../ui';
import { openSheet } from './sheets';
import s from './UpdateBanner.module.css';

/**
 * Плашка сверху: «Доступна новая версия» (перезагрузка только по кнопке, чтобы не потерять ввод)
 * или, после обновления, «Приложение обновлено» со ссылкой на «Что нового».
 */
export function UpdateBanner() {
  const available = usePwa((p) => p.available && !p.dismissed);
  const updated = usePwa((p) => p.updated);
  if (available)
    return (
      <div className={s.banner} role="status">
        <span className={s.text}>Доступна новая версия</span>
        <Button size="sm" variant="brass" onClick={applyUpdate}>Обновить</Button>
        <Button size="sm" variant="ghost" className={s.later} onClick={dismissUpdate}>Позже</Button>
      </div>
    );
  if (updated)
    return (
      <div className={s.banner} role="status">
        <span className={s.text}>Приложение обновлено</span>
        <Button
          size="sm"
          variant="brass"
          onClick={() => {
            dismissUpdated();
            openSheet({ t: 'changes' });
          }}
        >
          Что нового
        </Button>
        <Button size="sm" variant="ghost" className={s.later} onClick={dismissUpdated}>Закрыть</Button>
      </div>
    );
  return null;
}
