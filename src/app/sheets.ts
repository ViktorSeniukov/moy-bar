import { create } from 'zustand';
import type { IngKey } from '../domain/types';

/** Какой лист открыт. Листы открываются из разных разделов, поэтому состояние общее. */
export type SheetReq =
  | { t: 'use'; id: string }
  | { t: 'buy'; id: string }
  | { t: 'new'; pre?: IngKey }
  | { t: 'edit'; id: string }
  | { t: 'wine'; id: string }
  | { t: 'fridge'; id: string }
  | { t: 'make'; id: string }
  | { t: 'recipe'; id?: string }
  | { t: 'export' }
  | { t: 'import' }
  | { t: 'changes' };

interface SheetStore {
  sheet: (SheetReq & { key: number }) | null;
  open(s: SheetReq): void;
  close(): void;
}

let seq = 0;
export const useSheet = create<SheetStore>()((set) => ({
  sheet: null,
  open: (s) => set({ sheet: { ...s, key: ++seq } }),
  close: () => set({ sheet: null }),
}));

export const openSheet = (s: SheetReq) => useSheet.getState().open(s);
export const closeSheet = () => useSheet.getState().close();
