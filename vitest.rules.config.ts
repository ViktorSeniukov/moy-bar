import { defineConfig } from 'vitest/config';

// Тесты правил Firestore: только на эмуляторе, запуск — `npm run test:rules`.
// Файлы *.rules.ts не попадают в обычный `npm test` (там шаблон *.test.ts).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['rules-tests/**/*.rules.ts'],
    testTimeout: 20000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
