import { useId } from 'react';
import type { Glass as GlassKind } from '../domain/glass';
import s from './Bottle.module.css';

/** Силуэт бокала, верх жидкости (y) и опциональная ножка. Размер — как у бутылки (36×80). */
const SHAPES: Record<GlassKind, { d: string; top: number; stem?: string }> = {
  wine: { d: 'M7 6h22c0 15-2.5 27-11 29C9.5 33 7 21 7 6Z', top: 19, stem: 'M17 35h2v33h-2Z M8 70.5a10 2.5 0 0 0 20 0a10 2.5 0 0 0-20 0Z' },
  rocks: { d: 'M4 40h28l-2.2 33a3 3 0 0 1-3 2.8H9.2a3 3 0 0 1-3-2.8Z', top: 55 },
  shot: { d: 'M10 50h16l-2 25a2 2 0 0 1-2 1.8h-8a2 2 0 0 1-2-1.8Z', top: 58 },
  highball: { d: 'M8 12h20l-1.6 62a3 3 0 0 1-3 2.8H12.6a3 3 0 0 1-3-2.8Z', top: 30 },
};

/** Бокал с напитком для склада гостя: всегда налит одинаково, по нему не угадать остаток. */
export function Glass({ kind, color }: { kind: GlassKind; color: string }) {
  const clip = 'gl' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const g = SHAPES[kind];
  return (
    <svg className={s.btl} viewBox="0 0 36 80" aria-hidden="true">
      <defs>
        <clipPath id={clip}>
          <path d={g.d} />
        </clipPath>
      </defs>
      {g.stem && <path d={g.stem} fill="var(--gl)" />}
      <path d={g.d} fill="var(--glass)" />
      <rect x="0" y={g.top} width="36" height={80 - g.top} fill={color} clipPath={`url(#${clip})`} />
      <path d={g.d} fill="none" stroke="var(--gl)" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
