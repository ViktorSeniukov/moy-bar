import type { Score } from '../../domain/types';
import { cx } from '../../ui';
import s from './Hearts.module.css';

const PATH = 'M12 20.5s-7.5-4.6-9.6-9.2C.9 8 2.6 4.5 6 4.1c2.1-.2 3.6 1 4.6 2.4L12 8.2l1.4-1.7c1-1.4 2.5-2.6 4.6-2.4 3.4.4 5.1 3.9 3.6 7.2-2.1 4.6-9.6 9.2-9.6 9.2Z';
const STEPS = [1, 2, 3, 4, 5] as const;

function Heart({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={cx(s.h, on && s.on)} aria-hidden="true">
      <path d={PATH} />
    </svg>
  );
}

/**
 * Пять сердечек, как на карточке вина. С `onChange` — кнопки (повторное нажатие на то же значение сбрасывает),
 * без него — только показ.
 */
export function Hearts({ value, label, onChange, className }: { value?: number; label: string; onChange?: (v: Score | undefined) => void; className?: string }) {
  const v = value ?? 0;
  if (!onChange) {
    return (
      <span className={cx(s.row, className)} role="img" aria-label={`${label}: ${v} из 5`}>
        {STEPS.map((n) => <Heart key={n} on={n <= v} />)}
      </span>
    );
  }
  return (
    <span className={cx(s.row, s.input, className)} role="group" aria-label={label}>
      {STEPS.map((n) => (
        <button
          key={n}
          type="button"
          className={s.btn}
          aria-label={`${label}: ${n} из 5`}
          aria-pressed={n === v}
          onClick={() => onChange(n === v ? undefined : n)}
        >
          <Heart on={n <= v} />
        </button>
      ))}
    </span>
  );
}
