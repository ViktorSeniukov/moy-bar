import { toast } from '../../app/notify';
import { openSheet } from '../../app/sheets';
import { APP_BUILT, APP_COMMIT, applyUpdate, checkForUpdate, usePwa } from '../../sync/pwa';
import { Button, Muted, Row } from '../../ui';
import s from './Journal.module.css';

const RESULT = {
  available: 'Доступна новая версия',
  downloading: 'Новая версия загружается — плашка появится, когда всё будет готово',
  latest: 'У вас последняя версия',
  offline: 'Нет сети — проверить не получилось',
  off: 'Обновления работают в установленной версии приложения',
} as const;

function built(): string {
  const d = new Date(APP_BUILT);
  return isNaN(d.getTime())
    ? ''
    : d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** Версия сборки и проверка обновлений (в карточке «Данные»). */
export function VersionInfo() {
  const { active, available, checking } = usePwa();
  const date = built();
  return (
    <div className={s.version}>
      <Muted small>
        Версия {APP_COMMIT}
        {date && ` · ${date}`}
      </Muted>
      <Row>
        <Button size="sm" variant="ghost" onClick={() => openSheet({ t: 'changes' })}>Что нового</Button>
        {active && available && <Button size="sm" variant="brass" onClick={applyUpdate}>Обновить</Button>}
        {active && !available && (
          <Button size="sm" variant="ghost" disabled={checking} onClick={() => void checkForUpdate().then((r) => toast(RESULT[r]))}>
            {checking ? 'Проверяю…' : 'Проверить обновления'}
          </Button>
        )}
      </Row>
    </div>
  );
}
