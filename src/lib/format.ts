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
