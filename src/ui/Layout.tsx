import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import s from './Layout.module.css';

/** Полоса над списком: поиск слева, действия справа. */
export function Toolbar({ children }: { children: ReactNode }) {
  return <div className={s.toolbar}>{children}</div>;
}

export function SearchInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="search" {...props} className={cx(s.search, props.className)} />;
}

export function Row({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(s.row, className)}>{children}</div>;
}

/** Подсказка про демо-данные, пока журнал пуст. */
export function DemoNote({ show }: { show: boolean }) {
  if (!show) return null;
  return <p className={s.demo}>Сейчас тут демо-данные. Замените их своими или очистите в разделе «Журнал» → «Данные».</p>;
}

export function GroupHeading({ children, first }: { children: ReactNode; first?: boolean }) {
  return <h2 className={cx(s.gh, first && s.first)}>{children}</h2>;
}

export function CardGrid({ children, single, className }: { children: ReactNode; single?: boolean; className?: string }) {
  return <div className={cx(single ? s.stack : s.grid, className)}>{children}</div>;
}

/** Две колонки на десктопе, одна на узком экране. */
export function TwoColumns({ children }: { children: ReactNode }) {
  return <div className={s.two}>{children}</div>;
}

export function Column({ children }: { children: ReactNode }) {
  return <section className={s.col}>{children}</section>;
}

/** Строка списка: текст слева, действия справа. */
export function ListRow({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(s.li, className)}>{children}</div>;
}

export function Muted({ children, small, as: Tag = 'span', className }: { children: ReactNode; small?: boolean; as?: 'span' | 'p'; className?: string }) {
  return <Tag className={cx(s.mut, small && s.small, className)}>{children}</Tag>;
}
