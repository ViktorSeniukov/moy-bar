import type { ReactNode } from 'react';
import { GUEST_ROUTES, type Route } from './useHashRoute';
import s from './Tabs.module.css';

const TABS: [Route, string, ReactNode][] = [
  ['sklad', 'Склад', <><path d="M9 3h6v4l2 3v11H7V10l2-3z" /><path d="M7 14h10" /></>],
  ['kokteili', 'Коктейли', <><path d="M4 4h16l-8 9z" /><path d="M12 13v7M8 20h8" /></>],
  ['dokupit', 'Докупить', <><path d="M3 5h3l2 11h11l2-8H7" /><circle cx="10" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></>],
  ['zhurnal', 'Журнал', <><path d="M6 3h12v18H6z" /><path d="M9 8h6M9 12h6M9 16h4" /></>],
];

/** Вкладки: `desk` — в шапке на десктопе, `mob` — нижняя панель на телефоне; `guest` — без «Докупить». */
export function Tabs({ route, variant, guest = false }: { route: Route; variant: 'desk' | 'mob'; guest?: boolean }) {
  const tabs = guest ? TABS.filter(([k]) => GUEST_ROUTES.includes(k)) : TABS;
  return (
    <nav className={`${s.tabs} ${s[variant]}`} aria-label="Разделы">
      {tabs.map(([k, name, icon]) => (
        <a key={k} href={`#${k}`} aria-current={k === route ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {icon}
          </svg>
          {name}
        </a>
      ))}
    </nav>
  );
}
