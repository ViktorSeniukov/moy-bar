import { create } from 'zustand';

export interface Toast {
  text: string;
  /** id записи журнала для кнопки «Отменить». */
  undoId?: string;
  /** Растёт при каждом показе — UI перезапускает таймер скрытия. */
  key: number;
}

export interface UiStore {
  toast: Toast | null;
  showToast(text: string, undoId?: string | null): void;
  hideToast(): void;
}

let seq = 0;

/** Состояние интерфейса: тост. Таймер автоскрытия (5 с в эталоне) — на стороне UI. */
export const useUi = create<UiStore>()((set) => ({
  toast: null,
  showToast(text, undoId) {
    seq += 1;
    set({ toast: undoId ? { text, undoId, key: seq } : { text, key: seq } });
  },
  hideToast() {
    set({ toast: null });
  },
}));
