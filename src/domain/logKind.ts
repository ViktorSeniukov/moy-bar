/**
 * Подписи и цветовые тона записей журнала (R3). Чистые функции; тип записи принимают строкой,
 * потому что из облака или импорта JSON может прийти незнакомый тип — тогда «Запись» и тон 'other'.
 */

/** Тон цветового бейджа: plus — пополнение, minus — расход, edit — правка, del — удаление, off — отменено. */
export type LogTone = 'plus' | 'minus' | 'edit' | 'del' | 'off' | 'other';

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

const LABEL: Record<string, string> = {
  buy: 'Купил',
  use: 'Выпил',
  mk: 'Коктейль',
  ed: 'Правка',
  add: 'Новая позиция',
  del: 'Удаление',
};

const TONE: Record<string, LogTone> = {
  buy: 'plus',
  add: 'plus',
  use: 'minus',
  mk: 'minus',
  ed: 'edit',
  del: 'del',
};

/** Подпись типа записи; незнакомый тип — «Запись». */
export function logLabel(k: string): string {
  return has(LABEL, k) ? LABEL[k] : 'Запись';
}

/** Тон записи: отменённая — 'off' при любом типе, иначе по типу; незнакомый — 'other'. */
export function logTone(e: { k: string; u?: 1 }): LogTone {
  if (e.u) return 'off';
  return has(TONE, e.k) ? TONE[e.k] : 'other';
}
