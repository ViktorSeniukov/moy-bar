import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';
import s from './Button.module.css';

export type ButtonVariant = 'primary' | 'ghost' | 'brass' | 'danger';
export type ButtonSize = 'md' | 'sm';

export interface ButtonStyle {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Квадратная кнопка с одним значком. */
  icon?: boolean;
}

/** Классы кнопки — чтобы оформить ссылку (`<a>`) как кнопку. */
export function buttonClass({ variant = 'primary', size = 'md', icon = false }: ButtonStyle = {}, extra?: string): string {
  return cx(s.btn, variant !== 'primary' && s[variant], size === 'sm' && s.sm, icon && s.icon, extra);
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonStyle;

export function Button({ variant, size, icon, className, type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, icon }, className)} {...rest} />;
}
