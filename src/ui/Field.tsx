import type { LabelHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import s from './Field.module.css';

export function Label({ className, ...rest }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cx(s.label, className)} {...rest} />;
}

/** Подпись + поле. `htmlFor` должен совпадать с id поля внутри. */
export function Field({ label, htmlFor, children, className }: { label: ReactNode; htmlFor: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx(s.hint, className)}>{children}</p>;
}

/** Два поля в ряд. */
export function Grid2({ children }: { children: ReactNode }) {
  return <div className={s.grid2}>{children}</div>;
}
