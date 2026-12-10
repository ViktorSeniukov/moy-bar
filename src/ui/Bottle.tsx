import { useId } from 'react';
import s from './Bottle.module.css';

/** Силуэт бутылки (тот же путь, что в первой версии). */
const BP = 'M14 2h8v17c0 4 8 7 8 15v40a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V34c0-8 8-11 8-15Z';

/** Бутылка с уровнем жидкости. `level` — доля 0..1. */
export function Bottle({ level, color }: { level: number; color: string }) {
  const clip = 'btl' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const h = Math.max(0, Math.min(1, level)) * 60;
  return (
    <svg className={s.btl} viewBox="0 0 36 80" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <path d={BP} />
        </clipPath>
      </defs>
      <path d={BP} fill="var(--glass)" />
      <rect x="0" y={78 - h} width="36" height={h} fill={color} clipPath={`url(#${clip})`} />
      <rect x="9" y="38" width="3" height="30" rx="1.5" fill="#fff" opacity=".35" />
      <path d={BP} fill="none" stroke="var(--gl)" strokeWidth="1.5" />
      <rect x="13" y="0" width="10" height="5" rx="1.5" fill="var(--gl)" />
    </svg>
  );
}

/** Счётчик для штучного (лаймы, капсулы). */
export function Count({ value, unit }: { value: string; unit: string }) {
  return (
    <div className={s.cnt} aria-hidden="true">
      {value}
      <small>{unit}</small>
    </div>
  );
}
