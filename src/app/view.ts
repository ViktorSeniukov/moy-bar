import { create } from 'zustand';

export type RecipeFilter = 'all' | 'ok' | 'one' | 'shot';

/** Поиск и фильтры разделов — живут между переключениями вкладок, как в первой версии. */
interface ViewStore {
  stockQuery: string;
  /** Склад: показывать только то, что в холодильнике. */
  stockFridge: boolean;
  recipeQuery: string;
  filter: RecipeFilter;
  set(p: Partial<Omit<ViewStore, 'set'>>): void;
}

export const useView = create<ViewStore>()((set) => ({
  stockQuery: '',
  stockFridge: false,
  recipeQuery: '',
  filter: 'all',
  set: (p) => set(p),
}));
