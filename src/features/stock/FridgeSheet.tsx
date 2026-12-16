import { useState } from 'react';
import { SHELF, canOpen, defaultKeepDays, fridgeStatus, looksOpened, shelfKind } from '../../domain/fridge';
import { formatLogDate, parseNum } from '../../lib/format';
import { useBar } from '../../store/barStore';
import { toast } from '../../app/notify';
import { Field, Hint, Muted, Sheet } from '../../ui';
import s from './FridgeSheet.module.css';

/** «Холодильник»: в холодильнике / вскрыта / свой срок для начатой бутылки. Одна запись в журнале, отменяется. */
export function FridgeSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const st = useBar();
  const item = st.stock.find((x) => x.id === id);
  const [inFridge, setInFridge] = useState(item?.fridge !== undefined);
  const [opened, setOpened] = useState(!!item && (item.opened !== undefined || looksOpened(st, item)));
  const [keep, setKeep] = useState(item?.keep !== undefined ? String(item.keep) : '');
  if (!item) return null;
  const now = Date.now();
  const wine = canOpen(st, item);
  const def = defaultKeepDays(st, item);
  const kind = shelfKind(st, item);
  const status = fridgeStatus(st, item, now);

  const submit = () => {
    const k = wine && keep.trim() ? Math.round(parseNum(keep)) : null;
    if (k !== null && !(k >= 1 && k <= 3650)) {
      document.getElementById('fr-keep')?.focus();
      return false;
    }
    const logId = st.setFridge(item.id, {
      fridge: inFridge ? item.fridge ?? now : null,
      opened: wine && opened ? item.opened ?? now : null,
      keep: k === def ? null : k,
    });
    if (logId) toast(useBar.getState().log[0].txt, logId);
  };

  return (
    <Sheet title={`Холодильник: ${item.name}`} onClose={onClose} onSubmit={submit}>
      <label className={s.check}>
        <input type="checkbox" checked={inFridge} onChange={(e) => setInFridge(e.target.checked)} />
        <span>
          В холодильнике
          <Muted small as="span" className={s.sub}>
            {item.fridge !== undefined && status ? `с ${formatLogDate(item.fridge)} · ${status.text}` : 'отметка запомнит дату и время'}
          </Muted>
        </span>
      </label>
      {wine && (
        <>
          <label className={s.check}>
            <input type="checkbox" checked={opened} onChange={(e) => setOpened(e.target.checked)} />
            <span>
              Вскрыта
              <Muted small as="span" className={s.sub}>
                {item.opened !== undefined && status?.openedText
                  ? `${formatLogDate(item.opened)} · ${status.openedText}${status.note ? ' · ' + status.note : ''}`
                  : item.opened !== undefined
                    ? formatLogDate(item.opened)
                    : looksOpened(st, item)
                      ? 'бутылка начата — отметим вскрытой с сегодняшнего дня'
                      : 'срок для начатой бутылки считается от вскрытия'}
              </Muted>
            </span>
          </label>
          <Field label="Предупреждать после, дн." htmlFor="fr-keep">
            <input id="fr-keep" inputMode="numeric" placeholder={def !== undefined ? String(def) : 'не предупреждать'} value={keep} onChange={(e) => setKeep(e.target.value)} />
          </Field>
          <Hint>
            {kind && def !== undefined
              ? `По умолчанию для «${SHELF[kind].label}» — ${def} дн. после вскрытия. Оставьте пустым, чтобы не менять.`
              : 'Для этой позиции срока по умолчанию нет — задайте свой, если нужно предупреждение.'}
            {' '}Предупреждение — только для вскрытых бутылок в холодильнике.
          </Hint>
        </>
      )}
    </Sheet>
  );
}
