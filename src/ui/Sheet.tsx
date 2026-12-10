import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import s from './Sheet.module.css';

export interface SheetProps {
  title: string;
  onClose: () => void;
  /** Отправка формы. Вернёт `false` — лист останется открытым. */
  onSubmit?: () => boolean | void;
  /** Текст основной кнопки; пусто — без неё (только «Отмена»). */
  okText?: string;
  okDisabled?: boolean;
  /** Кнопки слева в подвале (например, «Удалить»). */
  extra?: ReactNode;
  children: ReactNode;
}

const FIRST_FIELD = 'input:not([type=checkbox]):not([type=hidden]),select,textarea';

/** Модальный лист: по центру на десктопе, снизу на телефоне. Esc и клик по фону закрывают. */
export function Sheet({ title, onClose, onSubmit, okText = 'Сохранить', okDisabled, extra, children }: SheetProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      const el = formRef.current?.querySelector<HTMLElement>(FIRST_FIELD);
      (el ?? boxRef.current)?.focus();
    }, 40);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      } else if (e.key === 'Tab' && boxRef.current) {
        // держим фокус внутри листа
        const els = [...boxRef.current.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select,textarea,[tabindex]:not([tabindex="-1"])')];
        if (!els.length) return;
        const first = els[0], last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      if (prev && document.contains(prev)) prev.focus();
    };
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!onSubmit) return;
    if (onSubmit() !== false) onClose();
  };

  return createPortal(
    <div className={s.backdrop} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={boxRef} className={s.box} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <h2 id={titleId}>{title}</h2>
        <form ref={formRef} noValidate onSubmit={submit}>
          {children}
          <div className={s.foot}>
            {extra}
            <span className={s.spacer} />
            <Button variant="ghost" onClick={onClose}>Отмена</Button>
            {okText && <Button type="submit" disabled={okDisabled}>{okText}</Button>}
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
