import { useId, type ReactNode } from 'react';
import type { FreshIcon as Kind } from '../domain/freshIcon';
import s from './Bottle.module.css';

/** Общие атрибуты контура — как у бутылки на складе. */
const O = { fill: 'var(--glass)', stroke: 'var(--gl)', strokeWidth: 1.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const L = { fill: 'none', stroke: 'var(--gl)', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

/** Цитрус в разрезе: корка, мякоть, дольки. */
function Citrus({ peel, flesh }: { peel: string; flesh: string }) {
  const seg = [0, 45, 90, 135].map((a) => {
    const r = (a * Math.PI) / 180;
    const dx = Math.cos(r) * 13;
    const dy = Math.sin(r) * 13;
    return <line key={a} x1={24 - dx} y1={24 - dy} x2={24 + dx} y2={24 + dy} stroke="#fff" strokeWidth="1.4" opacity=".7" />;
  });
  return (
    <>
      <circle cx="24" cy="24" r="18" fill={peel} stroke="var(--gl)" strokeWidth="1.5" />
      <circle cx="24" cy="24" r="14.5" fill={flesh} />
      {seg}
      <circle cx="24" cy="24" r="2" fill="#fff" opacity=".8" />
    </>
  );
}

/** Ананас: сетка чешуек обрезана по плоду; id обрезки уникален для каждого экземпляра. */
function Pineapple() {
  const clip = 'pn' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <>
      <path d="M24 18c-2-5-6-8-10-9 3 3 4 6 5 9M24 18c0-6 0-10 0-14 2 4 2 9 1 14M24 18c2-5 6-8 10-9-3 3-4 6-5 9" fill="#5ea660" stroke="var(--gl)" strokeWidth="1.2" strokeLinejoin="round" />
      <ellipse cx="24" cy="31" rx="10" ry="13" fill="#e2b13c" stroke="var(--gl)" strokeWidth="1.5" />
      <clipPath id={clip}>
        <ellipse cx="24" cy="31" rx="10" ry="13" />
      </clipPath>
      <g clipPath={`url(#${clip})`} stroke="#b07f1f" strokeWidth="1.1" opacity=".8">
        {[-12, -6, 0, 6, 12, 18].map((d) => (
          <line key={`a${d}`} x1={6 + d} y1={18} x2={30 + d} y2={44} />
        ))}
        {[-12, -6, 0, 6, 12, 18].map((d) => (
          <line key={`b${d}`} x1={42 - d} y1={18} x2={18 - d} y2={44} />
        ))}
      </g>
    </>
  );
}

const ICONS: Record<Kind, ReactNode> = {
  lemon: <Citrus peel="#e9c83a" flesh="#f6e58a" />,
  lime: <Citrus peel="#5f9e3a" flesh="#b9dc7c" />,
  orange: <Citrus peel="#e8862a" flesh="#f5b766" />,
  berry: (
    <>
      <path d="M24 10c2-4 6-5 9-4" {...L} />
      {[
        [18, 22], [26, 20], [34, 23], [22, 30], [30, 30], [26, 38],
      ].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill="#b8325a" stroke="var(--gl)" strokeWidth="1.2" />
      ))}
      <circle cx="16.5" cy="20.5" r="1.2" fill="#fff" opacity=".5" />
    </>
  ),
  fruit: (
    <>
      <path d="M24 14c-3-3-12-3-14 5-2 9 4 21 10 21 2 0 3-1 4-1s2 1 4 1c6 0 12-12 10-21-2-8-11-8-14-5Z" {...O} fill="#d65a3c" />
      <path d="M24 14c0-4 1-7 3-9" {...L} />
      <path d="M26 9c3-3 8-3 10-1-3 3-7 3-10 1Z" fill="#7fae4a" stroke="var(--gl)" strokeWidth="1.2" />
      <path d="M15 20c-1 3-1 6 0 9" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".45" />
    </>
  ),
  pineapple: <Pineapple />,
  capsule: (
    <g transform="translate(24 25) scale(1.3) translate(-24 -27)">
      <ellipse cx="24" cy="34" rx="15" ry="4.5" fill="#8a8f96" stroke="var(--gl)" strokeWidth="1.5" />
      <path d="M12 33c0-8 4-17 12-17s12 9 12 17c-3 2-7 3-12 3s-9-1-12-3Z" fill="#b5452f" stroke="var(--gl)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M15 30c3 1.5 6 2 9 2s6-.5 9-2" fill="none" stroke="#fff" strokeWidth="1" opacity=".4" />
      <path d="M17 27c0-4 2-7 4-8" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" opacity=".45" />
      <ellipse cx="24" cy="17" rx="3.5" ry="1.2" fill="#7e2f20" />
    </g>
  ),
  syrup: (
    <>
      <path d="M20 4h6v4h5v4h-3v4c5 1 8 5 8 10v14a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V26c0-5 3-9 8-10Z" {...O} />
      <path d="M13 28h22v12a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3Z" fill="#c98a3a" opacity=".85" />
      <rect x="16" y="30" width="16" height="8" rx="1.5" fill="#fff" opacity=".55" />
    </>
  ),
  bitters: (
    <>
      <rect x="21" y="3" width="6" height="8" rx="3" fill="#6b3a20" stroke="var(--gl)" strokeWidth="1.2" />
      <rect x="19" y="11" width="10" height="4" rx="1" {...O} />
      <path d="M18 15h12v4c4 2 6 5 6 9v12a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V28c0-4 2-7 6-9Z" {...O} />
      <path d="M13 30h22v10a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3Z" fill="#6b3a20" opacity=".85" />
      <rect x="17" y="24" width="14" height="5" rx="1" fill="#fff" opacity=".6" />
    </>
  ),
  sugar: (
    <>
      <path d="M10 20l12-6 16 6-12 6Z" fill="#fff" stroke="var(--gl)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M10 20v14l16 6V26Z" fill="#f1ece2" stroke="var(--gl)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M26 26l12-6v14l-12 6Z" fill="#e2dccf" stroke="var(--gl)" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="16" cy="27" r=".9" fill="var(--gl)" />
      <circle cx="20" cy="31" r=".9" fill="var(--gl)" />
      <circle cx="31" cy="29" r=".9" fill="var(--gl)" />
    </>
  ),
  ice: (
    <>
      <path d="M8 18l10-6 12 4v14l-10 6-12-4Z" fill="#d8eef6" stroke="var(--gl)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 18l12 4 10-6M20 22v14" {...L} />
      <path d="M24 28l8-5 9 3v11l-8 5-9-3Z" fill="#c4e4f0" stroke="var(--gl)" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M24 28l9 3 8-5M33 31v11" {...L} />
      <path d="M11 21l3 1" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  egg: (
    <>
      <path d="M24 5c-8 0-14 14-14 23a14 14 0 0 0 28 0c0-9-6-23-14-23Z" fill="#f6efe2" stroke="var(--gl)" strokeWidth="1.5" />
      <path d="M17 18c-2 3-3 6-3 9" stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </>
  ),
  herb: (
    <>
      <path d="M24 44V10" {...L} />
      {[
        [14, 'M24 14c-6-1-10 2-11 7 6 1 10-2 11-7Z', 'M24 14c6-1 10 2 11 7-6 1-10-2-11-7Z'],
        [24, 'M24 24c-7-1-12 2-13 8 7 1 12-2 13-8Z', 'M24 24c7-1 12 2 13 8-7 1-12-2-13-8Z'],
      ].map(([k, a, b]) => (
        <g key={k as number} fill="#5ea660" stroke="var(--gl)" strokeWidth="1.2" strokeLinejoin="round">
          <path d={a as string} />
          <path d={b as string} />
        </g>
      ))}
      <path d="M24 10c-3-1-5 0-6 3 3 1 5 0 6-3Zm0 0c3-1 5 0 6 3-3 1-5 0-6-3Z" fill="#7cbf74" stroke="var(--gl)" strokeWidth="1.2" />
    </>
  ),
  spice: (
    <>
      <rect x="9" y="17" width="30" height="6" rx="3" fill="#a5643a" stroke="var(--gl)" strokeWidth="1.3" transform="rotate(-20 24 20)" />
      <rect x="9" y="25" width="30" height="6" rx="3" fill="#8f5430" stroke="var(--gl)" strokeWidth="1.3" transform="rotate(-20 24 28)" />
      <g transform="translate(31 36)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <path key={a} d="M0 0l2-6-2-1-2 1Z" fill="#7a4a2a" stroke="var(--gl)" strokeWidth=".8" transform={`rotate(${a})`} />
        ))}
        <circle r="1.6" fill="#5a341c" />
      </g>
    </>
  ),
  jar: (
    <>
      <rect x="13" y="6" width="22" height="7" rx="2" fill="var(--gl)" />
      <path d="M14 13h20c2 3 4 5 4 9v16a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5V22c0-4 2-6 4-9Z" {...O} />
      <path d="M11 26h26v12a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4Z" fill="#9bbf5a" opacity=".75" />
      <rect x="14" y="17" width="3" height="20" rx="1.5" fill="#fff" opacity=".4" />
    </>
  ),
};

/** Картинка позиции из раздела «Фрукты, сиропы и прочее» — по размеру как бутылка на складе. */
export function FreshIcon({ kind }: { kind: Kind }) {
  return (
    <svg className={s.fresh} viewBox="0 0 48 48" aria-hidden="true">
      {ICONS[kind]}
    </svg>
  );
}
