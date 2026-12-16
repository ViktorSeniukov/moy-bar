import type { FirebaseOptions } from 'firebase/app';

/**
 * Переменные окружения с веб-конфигурацией Firebase.
 * Значения не хранятся в репозитории: локально — `.env.local` (см. `.env.example`),
 * при деплое — секреты GitHub Actions с теми же именами.
 */
export interface FirebaseEnv {
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
}

/** Обязательные переменные: без них Firebase не запустить. */
export const REQUIRED_FIREBASE_ENV = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const satisfies readonly (keyof FirebaseEnv)[];

const val = (s: string | undefined): string | undefined => {
  const t = s?.trim();
  return t ? t : undefined;
};

/**
 * Собирает конфиг Firebase из переменных окружения.
 * Если не хватает обязательных значений — `null`: облако остаётся выключенным, приложение работает локально.
 */
export function readFirebaseConfig(env: FirebaseEnv): FirebaseOptions | null {
  if (REQUIRED_FIREBASE_ENV.some((k) => !val(env[k]))) return null;
  const cfg: FirebaseOptions = {
    apiKey: val(env.VITE_FIREBASE_API_KEY),
    authDomain: val(env.VITE_FIREBASE_AUTH_DOMAIN),
    projectId: val(env.VITE_FIREBASE_PROJECT_ID),
    appId: val(env.VITE_FIREBASE_APP_ID),
  };
  const bucket = val(env.VITE_FIREBASE_STORAGE_BUCKET);
  if (bucket) cfg.storageBucket = bucket;
  const sender = val(env.VITE_FIREBASE_MESSAGING_SENDER_ID);
  if (sender) cfg.messagingSenderId = sender;
  return cfg;
}

/** Конфиг текущей сборки; `null` — переменные не заданы, облако выключено. */
export const firebaseConfig: FirebaseOptions | null = readFirebaseConfig(import.meta.env as FirebaseEnv);

/** Сколько последних записей журнала держим в облаке и слушаем. */
export const LOG_LIMIT = 200;

/** Ключ localStorage с id последнего открытого бара (как в первой версии). */
export const BAR_KEY = 'homebar.bar';
