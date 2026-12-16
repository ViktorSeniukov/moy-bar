import { CocktailsPage } from '../features/cocktails';
import { JournalPage } from '../features/journal';
import { ShoppingPage } from '../features/shopping';
import { StockPage } from '../features/stock';
import { NoAccess } from '../sync/GuestPanel';
import { useCloud } from '../sync/cloud';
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
  const hashRoute = useHashRoute();
  const status = useCloud((c) => c.status);
  const guest = useCloud((c) => c.role === 'guest');
  if (status === 'noaccess') {
    return (
      <>
        <NoAccess />
        <ToastHost />
      </>
    );
  }
  // гостю доступна только барная карта
  const route: Route = guest ? 'kokteili' : hashRoute;
  const Page = PAGES[route];
  return (
    <>
      <Header route={route} />
      {!guest && <Tabs route={route} variant="mob" />}
      <main className={`wrap ${s.main}`} id="main">
        <Page />
      </main>
      <SheetHost />
      <ToastHost />
      <UpdateBanner />
    </>
  );
}
