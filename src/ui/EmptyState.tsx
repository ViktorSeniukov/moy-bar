import s from './EmptyState.module.css';

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className={s.empty}>
      <b>{title}</b>
      {text}
    </div>
  );
}
