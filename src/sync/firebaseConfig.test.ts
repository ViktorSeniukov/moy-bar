import { describe, expect, it } from 'vitest';
import { readFirebaseConfig, type FirebaseEnv } from './firebaseConfig';

const full: FirebaseEnv = {
  VITE_FIREBASE_API_KEY: 'key',
  VITE_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'demo',
  VITE_FIREBASE_STORAGE_BUCKET: 'demo.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '123',
  VITE_FIREBASE_APP_ID: '1:123:web:abc',
};

describe('readFirebaseConfig', () => {
  it('собирает конфиг из всех переменных', () => {
    expect(readFirebaseConfig(full)).toEqual({
      apiKey: 'key',
      authDomain: 'demo.firebaseapp.com',
      projectId: 'demo',
      storageBucket: 'demo.firebasestorage.app',
      messagingSenderId: '123',
      appId: '1:123:web:abc',
    });
  });

  it('необязательные поля можно не задавать', () => {
    const cfg = readFirebaseConfig({ ...full, VITE_FIREBASE_STORAGE_BUCKET: '', VITE_FIREBASE_MESSAGING_SENDER_ID: undefined });
    expect(cfg).not.toBeNull();
    expect(cfg).not.toHaveProperty('storageBucket');
    expect(cfg).not.toHaveProperty('messagingSenderId');
  });

  it('без обязательной переменной — null (облако выключено)', () => {
    expect(readFirebaseConfig({ ...full, VITE_FIREBASE_API_KEY: undefined })).toBeNull();
    expect(readFirebaseConfig({ ...full, VITE_FIREBASE_PROJECT_ID: '   ' })).toBeNull();
    expect(readFirebaseConfig({})).toBeNull();
  });

  it('обрезает пробелы', () => {
    expect(readFirebaseConfig({ ...full, VITE_FIREBASE_API_KEY: ' key \n' })?.apiKey).toBe('key');
  });
});
