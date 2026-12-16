import { useEffect, useState } from 'react';

export const ROUTES = ['sklad', 'kokteili', 'dokupit', 'zhurnal'] as const;
export type Route = (typeof ROUTES)[number];

/** Вкладки гостя: «Докупить» ему не нужна. */
export const GUEST_ROUTES: readonly Route[] = ['sklad', 'kokteili', 'zhurnal'];

function read(): Route {
  const h = window.location.hash.slice(1);
  return (ROUTES as readonly string[]).includes(h) ? (h as Route) : 'sklad';
}

/** Текущая вкладка из `location.hash` (#sklad, #kokteili, #dokupit, #zhurnal). */
export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
