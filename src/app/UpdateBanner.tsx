import { applyUpdate, dismissUpdate, usePwa } from '../sync/pwa';
import { Button } from '../ui';
import s from './UpdateBanner.module.css';

/** Плашка «Доступна новая версия»: перезагрузка — только по кнопке, чтобы не потерять ввод. */
export function UpdateBanner() {
  const show = usePwa((p) => p.available && !p.dismissed);
  if (!show) return null;
  return (
    <div className={s.banner} role="status">
      <span className={s.text}>Доступна новая версия</span>
      <Button size="sm" variant="brass" onClick={applyUpdate}>Обновить</Button>
      <Button size="sm" variant="ghost" className={s.later} onClick={dismissUpdate}>Позже</Button>
    </div>
  );
}
