import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import s from './Card.module.css';

export function Card({ as: Tag = 'div', className, ...rest }: HTMLAttributes<HTMLElement> & { as?: 'div' | 'article' | 'section' }) {
  return <Tag className={cx(s.card, className)} {...rest} />;
}

/** Заголовок карточки-панели («Список покупок», «Данные»…). */
export function CardTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h3 className={cx(s.title, className)}>{children}</h3>;
}
