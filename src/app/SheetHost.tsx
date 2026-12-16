import { CocktailSheets } from '../features/cocktails';
import { ChangesSheet, DataSheets } from '../features/journal';
import { StockSheets } from '../features/stock';
import { useIsGuest } from '../sync/useCloud';
import { closeSheet, useSheet } from './sheets';

/** Гость только смотрит: ему открываются лишь листы без изменений. */
const GUEST_SHEETS = new Set(['wine', 'changes']);

/** Показывает открытый лист (один на всё приложение). */
export function SheetHost() {
  const sheet = useSheet((s) => s.sheet);
  const guest = useIsGuest();
  if (!sheet || (guest && !GUEST_SHEETS.has(sheet.t))) return null;
  const p = { onClose: closeSheet };
  const k = sheet.key;
  switch (sheet.t) {
    case 'use': return <StockSheets.UseSheet key={k} {...p} id={sheet.id} />;
    case 'buy': return <StockSheets.BuySheet key={k} {...p} id={sheet.id} />;
    case 'new': return <StockSheets.NewItemSheet key={k} {...p} pre={sheet.pre} />;
    case 'edit': return <StockSheets.EditSheet key={k} {...p} id={sheet.id} />;
    case 'fridge': return <StockSheets.FridgeSheet key={k} {...p} id={sheet.id} />;
    case 'wine': return <StockSheets.WineSheet key={k} {...p} id={sheet.id} />;
    case 'make': return <CocktailSheets.MakeSheet key={k} {...p} id={sheet.id} />;
    case 'recipe': return <CocktailSheets.RecipeSheet key={k} {...p} id={sheet.id} />;
    case 'export': return <DataSheets.ExportSheet key={k} {...p} />;
    case 'import': return <DataSheets.ImportSheet key={k} {...p} />;
    case 'changes': return <ChangesSheet key={k} {...p} />;
  }
}
