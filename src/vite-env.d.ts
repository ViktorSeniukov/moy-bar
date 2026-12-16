/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

/** Короткий хэш коммита сборки (vite.config.ts → define). */
declare const __APP_COMMIT__: string;
/** Время сборки в ISO (vite.config.ts → define). */
declare const __APP_BUILT__: string;
/** Последние коммиты сборки для журнала изменений (vite.config.ts → define). */
declare const __APP_CHANGELOG__: { h: string; d: string; s: string }[];
