/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/** Короткий хэш коммита сборки (vite.config.ts → define). */
declare const __APP_COMMIT__: string;
/** Время сборки в ISO (vite.config.ts → define). */
declare const __APP_BUILT__: string;
/** Последние коммиты сборки для журнала изменений (vite.config.ts → define). */
declare const __APP_CHANGELOG__: { h: string; d: string; s: string }[];

/** Веб-конфигурация Firebase — из `.env.local` или секретов GitHub Actions (см. `.env.example`). */
interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string;
  readonly VITE_FIREBASE_PROJECT_ID?: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  readonly VITE_FIREBASE_APP_ID?: string;
}
