import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import s from './Chip.module.css';

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Состояние переключателя; не задано — обычная кнопка-пилюля без aria-pressed. */
  pressed?: boolean;
}

export function Chip({ pressed, className, type = 'button', ...rest }: ChipProps) {
  return <button type={type} className={cx(s.chip, className)} aria-pressed={pressed} {...rest} />;
}

export function ChipRow({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div className={cx(s.chips, className)} role={label ? 'group' : undefined} aria-label={label}>
      {children}
    </div>
  );
}
