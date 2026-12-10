import { useEffect } from 'react';
import { Button } from './Button';
import s from './Toast.module.css';

export interface ToastProps {
  text: string;
  /** Ключ показа: при новом значении таймер начинается заново. */
  showKey: number;
  onUndo?: () => void;
  onHide: () => void;
  ms?: number;
}

/** Всплывашка внизу экрана с необязательной кнопкой «Отменить». */
export function Toast({ text, showKey, onUndo, onHide, ms = 5000 }: ToastProps) {
  useEffect(() => {
    const t = window.setTimeout(onHide, ms);
    return () => window.clearTimeout(t);
  }, [showKey, ms, onHide]);
  return (
    <div className={s.toast} role="status" key={showKey}>
      <span>{text}</span>
      {onUndo && <Button className={s.undo} onClick={onUndo}>Отменить</Button>}
    </div>
  );
}
