import { useSyncExternalStore } from 'react';

/** Узкий экран: тут раскладка в одну колонку (см. .two в ui/Layout.module.css). */
export const MOBILE_QUERY = '(max-width: 860px)';

/** Совпадает ли медиазапрос; обновляется при повороте и ресайзе. Без matchMedia — false. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      if (typeof matchMedia !== 'function') return () => {};
      const m = matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => typeof matchMedia === 'function' && matchMedia(query).matches,
    () => false,
  );
}
