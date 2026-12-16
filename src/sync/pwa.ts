import { create } from 'zustand';
import { entriesSince, type RawCommit } from '../domain/changelog';
import { lsGet, lsSet } from '../lib/storage';

/** Регистрация service worker (vite-plugin-pwa). Не в iframe и только по https или на localhost. */
export function pwaAllowed(): boolean {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  try {
    if (window.top !== window) return false;
  } catch {
    return false;
  }
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  return location.protocol === 'https:' || (location.protocol === 'http:' && local);
}

/** Не чаще раза в минуту при возврате в приложение. */
export const CHECK_ON_SHOW_MS = 60 * 1000;
/** Раз в 30 минут, пока приложение открыто. */
export const CHECK_INTERVAL_MS = 30 * 60 * 1000;

/** Пора ли проверять обновление: прошло не меньше minGap с прошлой проверки. */
export function shouldCheck(now: number, lastCheck: number, minGap: number): boolean {
  return now - lastCheck >= minGap;
}

export interface PwaState {
  /** Service worker зарегистрирован — обновления работают. */
  active: boolean;
  /** Новая версия скачана и ждёт перезагрузки. */
  available: boolean;
  /** Плашку закрыли кнопкой «Позже» (до следующей новой версии). */
  dismissed: boolean;
  /** Идёт ручная проверка. */
  checking: boolean;
  /** Сколько изменений появилось с прошлого запуска (плашка «Приложение обновлено»). */
  updated: number;
}

export const usePwa = create<PwaState>()(() => ({
  active: false,
  available: false,
  dismissed: false,
  checking: false,
  updated: 0,
}));

/** Версия сборки: короткий хэш коммита и время сборки (подставляются Vite). */
export const APP_COMMIT: string = __APP_COMMIT__;
export const APP_BUILT: string = __APP_BUILT__;
/** Последние коммиты (новые первыми) для «Что нового». */
export const APP_CHANGELOG: RawCommit[] = __APP_CHANGELOG__;

/** Версия, которую пользователь уже видел (отдельный ключ, данные бара не трогает). */
export const SEEN_KEY = 'homebar.seenVersion';

/** Запомнить текущую версию; если она новее прошлой — посчитать, что изменилось. */
export function noteVersion(): void {
  const seen = lsGet(SEEN_KEY);
  if (seen === APP_COMMIT) return;
  lsSet(SEEN_KEY, APP_COMMIT);
  const n = entriesSince(APP_CHANGELOG, seen).length;
  if (n) usePwa.setState({ updated: n });
}

/** Закрыть плашку «Приложение обновлено». */
export function dismissUpdated(): void {
  usePwa.setState({ updated: 0 });
}

let registered = false;
let reg: ServiceWorkerRegistration | undefined;
let applySw: ((reload?: boolean) => Promise<void>) | undefined;
let lastCheck = 0;

async function runUpdate(): Promise<void> {
  if (!reg || reg.installing || !navigator.onLine) return;
  lastCheck = Date.now();
  try {
    await reg.update();
  } catch (e) {
    console.warn('PWA: проверка обновления не удалась', e);
  }
}

function onVisible(): void {
  if (document.visibilityState === 'visible' && shouldCheck(Date.now(), lastCheck, CHECK_ON_SHOW_MS)) void runUpdate();
}

export function registerPwa(): void {
  noteVersion();
  if (registered || !pwaAllowed()) return;
  registered = true;
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      applySw = registerSW({
        immediate: true,
        onNeedRefresh() {
          usePwa.setState({ available: true, dismissed: false });
        },
        onRegisteredSW(_url, r) {
          if (!r) return;
          reg = r;
          lastCheck = Date.now();
          usePwa.setState({ active: true });
          // Установленная PWA обычно разворачивается из фона без перезагрузки —
          // браузер сам новый sw.js в этом случае не ищет, поэтому проверяем вручную.
          document.addEventListener('visibilitychange', onVisible);
          window.setInterval(() => {
            if (document.visibilityState === 'visible') void runUpdate();
          }, CHECK_INTERVAL_MS);
        },
        onRegisterError(e: unknown) {
          console.error('PWA:', e);
        },
      });
    })
    .catch((e: unknown) => console.error('PWA:', e));
}

/** Перейти на новую версию: активировать ожидающий service worker и перезагрузить страницу. */
export function applyUpdate(): void {
  if (applySw) void applySw(true);
  else location.reload();
}

/** «Позже»: спрятать плашку до следующей новой версии. */
export function dismissUpdate(): void {
  usePwa.setState({ dismissed: true });
}

/** Ручная проверка из «Журнал» → «Данные». Возвращает итог для тоста. */
export async function checkForUpdate(): Promise<'available' | 'downloading' | 'latest' | 'offline' | 'off'> {
  if (!reg) return 'off';
  if (!navigator.onLine) return 'offline';
  usePwa.setState({ checking: true });
  try {
    await runUpdate();
  } finally {
    usePwa.setState({ checking: false });
  }
  if (reg.waiting || usePwa.getState().available) {
    usePwa.setState({ available: true, dismissed: false });
    return 'available';
  }
  return reg.installing ? 'downloading' : 'latest';
}
