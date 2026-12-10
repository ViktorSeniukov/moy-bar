import { useState } from 'react';
import { Button, type ButtonProps } from './Button';

export interface ConfirmButtonProps extends Omit<ButtonProps, 'onClick'> {
  /** Текст после первого нажатия, например «Точно удалить?». */
  confirmText: string;
  onConfirm: () => void;
}

/** Кнопка в два нажатия: первое просит подтверждения, второе выполняет. */
export function ConfirmButton({ confirmText, onConfirm, children, variant = 'ghost', ...rest }: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);
  return (
    <Button
      {...rest}
      variant={armed ? 'danger' : variant}
      aria-live="polite"
      onClick={() => (armed ? onConfirm() : setArmed(true))}
    >
      {armed ? confirmText : children}
    </Button>
  );
}
