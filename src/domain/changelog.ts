/** Журнал изменений приложения из коммитов `main` по Conventional Commits. */

/** Коммит, как его отдаёт сборка: короткий хэш, дата (ISO) и заголовок. */
export interface RawCommit {
  h: string;
  d: string;
  s: string;
}

export type ChangeType = 'feat' | 'fix' | 'perf';

export interface ChangeEntry {
  hash: string;
  date: string;
  type: ChangeType;
  scope?: string;
  text: string;
  breaking: boolean;
}

export interface ChangeDay {
  /** Дата в виде YYYY-MM-DD. */
  day: string;
  entries: ChangeEntry[];
}

/** Подписи типов для пользователя; остальные типы (docs, chore, ci…) в журнал не попадают. */
export const CHANGE_TYPES: Record<ChangeType, string> = { feat: 'Новое', fix: 'Исправлено', perf: 'Быстрее' };

/** Подписи scope из CLAUDE.md. */
export const CHANGE_SCOPES: Record<string, string> = {
  stock: 'Склад',
  cocktails: 'Коктейли',
  shopping: 'Докупить',
  journal: 'Журнал',
  wine: 'Вино',
  sync: 'Синхронизация',
  pwa: 'Приложение',
  domain: 'Расчёты',
  store: 'Данные',
  ui: 'Интерфейс',
};

const HEADER = /^(feat|fix|perf)(?:\(([^)]+)\))?(!)?:\s*(.+)$/;

/** Заголовок коммита → запись журнала; не по Conventional Commits или служебный тип → null. */
export function parseCommit(c: RawCommit): ChangeEntry | null {
  const m = HEADER.exec(c.s.trim());
  if (!m) return null;
  const text = m[4].replace(/\s*\(#\d+\)\s*$/, '').trim();
  if (!text) return null;
  const entry: ChangeEntry = { hash: c.h, date: c.d, type: m[1] as ChangeType, text, breaking: !!m[3] };
  if (m[2]) entry.scope = m[2].trim();
  return entry;
}

/** Коммиты (новые первыми) → записи журнала. */
export function parseChangelog(commits: RawCommit[]): ChangeEntry[] {
  return commits.map(parseCommit).filter((e): e is ChangeEntry => !!e);
}

/** Записи по дням, порядок сохраняется (новые первыми). */
export function groupByDay(entries: ChangeEntry[]): ChangeDay[] {
  const days: ChangeDay[] = [];
  for (const e of entries) {
    const day = e.date.slice(0, 10);
    const last = days[days.length - 1];
    if (last && last.day === day) last.entries.push(e);
    else days.push({ day, entries: [e] });
  }
  return days;
}

/**
 * Записи новее версии `since` (короткий хэш): что изменилось с прошлого запуска.
 * Версия не найдена или не задана → пусто (не знаем, с чего считать).
 */
export function entriesSince(commits: RawCommit[], since: string | null): ChangeEntry[] {
  if (!since) return [];
  const i = commits.findIndex((c) => since.startsWith(c.h) || c.h.startsWith(since));
  return i > 0 ? parseChangelog(commits.slice(0, i)) : [];
}

/** Подпись scope: известный — по-русски, неизвестный — как есть. */
export function scopeLabel(scope?: string): string | undefined {
  return scope ? (CHANGE_SCOPES[scope] ?? scope) : undefined;
}
