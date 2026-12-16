/** Округление до 3 знаков — так хранятся остатки. */
export function r3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Число для показа: до 2 знаков, десятичная запятая. */
export function fmt(n: number): string {
  return String(Math.round(n * 100) / 100).replace('.', ',');
}

/** Разбор пользовательского ввода: принимает запятую; NaN, если не число. */
export function parseNum(v: string): number {
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
}

/** Дата записи журнала: «5 дек., 14:03». */
export function formatLogDate(t: number): string {
  return new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Синоним formatLogDate (имя из ARCHITECTURE.md). */
export const formatDate = formatLogDate;

/** Русское склонение по числу: plural(5, ['запись', 'записи', 'записей']) → «записей». */
export function plural(n: number, [one, few, many]: readonly [string, string, string]): string {
  const m10 = Math.abs(n) % 10;
  const m100 = Math.abs(n) % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
