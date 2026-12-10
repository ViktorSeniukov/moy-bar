import type { FirebaseOptions } from 'firebase/app';

/** Публичная веб-конфигурация проекта `moy-bar` (не секрет: доступ ограничен правилами Firestore). */
export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyAKZdryCYOFrHJGQbuvY4rojr4en8XVNS8',
  authDomain: 'moy-bar.firebaseapp.com',
  projectId: 'moy-bar',
  storageBucket: 'moy-bar.firebasestorage.app',
  messagingSenderId: '280943971315',
  appId: '1:280943971315:web:6a10671afee508a9c86086',
};

/** Сколько последних записей журнала держим в облаке и слушаем. */
export const LOG_LIMIT = 200;

/** Ключ localStorage с id последнего открытого бара (как в первой версии). */
export const BAR_KEY = 'homebar.bar';
