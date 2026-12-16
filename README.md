# Мой бар

PWA для домашнего бара: склад с уровнем остатка, барная карта со сверкой ингредиентов,
«что докупить», журнал с отменой и синхронизация между устройствами через Firebase.

**Открыть:** https://viktorseniukov.github.io/moy-bar/

## Разработка
```bash
npm install
npm run dev        # дев-сервер
npm test           # тесты
npm run build      # сборка в dist/
```

### Конфиг Firebase
Ключи в репозитории не хранятся. Для синхронизации скопируйте `.env.example` в `.env.local` и заполните
значения из консоли Firebase (Project settings → Your apps). Без них облако выключено, всё работает локально.
Для деплоя те же переменные `VITE_FIREBASE_*` заданы секретами репозитория
(Settings → Secrets and variables → Actions).

Пуш в `main` автоматически собирает и публикует приложение на GitHub Pages (`.github/workflows/deploy.yml`).

Устройство кода — в [ARCHITECTURE.md](ARCHITECTURE.md).
