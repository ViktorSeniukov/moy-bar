import { useBar } from '../store/barStore';
import { useUi } from '../store/uiStore';

/** Тост; с id записи журнала — с кнопкой «Отменить». */
export function toast(text: string, undoId?: string | null): void {
  useUi.getState().showToast(text, undoId);
}

/** Отмена записи журнала + тост «Отменено». */
export function undoLog(id: string): void {
  useBar.getState().undo(id);
  toast('Отменено');
}
