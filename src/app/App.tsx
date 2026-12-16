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
import { GUEST_ROUTES, useHashRoute, type Route } from './useHashRoute';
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
  // гостю «Докупить» не показываем — открываем барную карту
  const route: Route = guest && !GUEST_ROUTES.includes(hashRoute) ? 'kokteili' : hashRoute;
  const Page = PAGES[route];
  return (
    <>
      <Header route={route} />
      <Tabs route={route} variant="mob" guest={guest} />
      <main className={`wrap ${s.main}`} id="main">
        <Page />
      </main>
      <SheetHost />
      <ToastHost />
      <UpdateBanner />
    </>
  );
}
