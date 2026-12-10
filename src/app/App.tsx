import { CocktailsPage } from '../features/cocktails';
import { JournalPage } from '../features/journal';
import { ShoppingPage } from '../features/shopping';
import { StockPage } from '../features/stock';
import { Header } from './Header';
import { SheetHost } from './SheetHost';
import { Tabs } from './Tabs';
import { ToastHost } from './ToastHost';
import { UpdateBanner } from './UpdateBanner';
import { useHashRoute, type Route } from './useHashRoute';
import s from './App.module.css';

const PAGES: Record<Route, () => React.JSX.Element> = {
  sklad: StockPage,
  kokteili: CocktailsPage,
  dokupit: ShoppingPage,
  zhurnal: JournalPage,
};

export function App() {
  const route = useHashRoute();
  const Page = PAGES[route];
  return (
    <>
      <Header route={route} />
      <Tabs route={route} variant="mob" />
      <main className={`wrap ${s.main}`} id="main">
        <Page />
      </main>
      <SheetHost />
      <ToastHost />
      <UpdateBanner />
    </>
  );
}
