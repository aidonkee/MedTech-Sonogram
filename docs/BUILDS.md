# Сборки для жюри и заказчика

Нужно к **14.12**: iOS через TestFlight, Android APK, обе подключены к тестовому серверу и получают обновления.
Порядок важен: сначала шлюз (у сборок должен быть его адрес), потом сборки.

## 0. Сегодня же: Apple Developer
TestFlight работает только с платным аккаунтом Apple Developer Program ($99/год). Активация аккаунта занимает от нескольких часов до 2 суток, поэтому оформить его нужно сразу: https://developer.apple.com/programs/enroll/
Если аккаунта не будет, запасной вариант — Expo Go, см. шаг 4.

## 1. Шлюз на тестовом сервере MyDoc (Render, бесплатно)
1. https://dashboard.render.com → New → Blueprint → репозиторий `aidonkee/MedTech-Sonogram`, ветка `claude/tender-hawking-dh1oiz`.
2. В переменных задать `MYDOC_TOKEN` (токен от организаторов), `MYDOC_SOURCE_ID` (когда организаторы дадут id источника) и при желании `ANTHROPIC_API_KEY`. Токены — только в панели Render, не в репозитории.
3. Скопировать адрес вида `https://mydoc-gateway-xxxx.onrender.com`. Проверка: `<адрес>/health` отвечает `{"ok":true}`.

Бесплатный тариф засыпает через 15 минут без запросов, первый запрос потом идёт около минуты. Перед показом откройте `/health`, а для теста заказчиком лучше тариф Starter ($7).

## 2. Адрес шлюза в приложение
В `apps/mobile/app.json` вписать адрес из шага 1: `"extra": { "apiUrl": "https://mydoc-gateway-xxxx.onrender.com" }`. Он используется везде: в Expo Go, APK, iOS и обновлениях.

## 3. Сборки (EAS, бесплатный аккаунт https://expo.dev)
```bash
npm i -g eas-cli && cd apps/mobile
eas login
eas init                                        # создаёт проект, записывает projectId в app.json
eas update:configure                            # адрес обновлений в app.json
eas build -p android --profile preview          # APK: ссылку из вывода можно открыть на телефоне или скачать файл
eas build -p ios --profile production           # спросит Apple ID, сам создаст сертификаты и App ID kz.sonogram.mydoc
eas submit -p ios --latest                      # загрузка в App Store Connect → TestFlight
```
В App Store Connect → TestFlight → Internal Testing добавить e-mail заказчика (Apple ID): ему придёт приглашение в TestFlight. Первая обработка сборки занимает 10–30 минут.

Обновления без переустановки (исправления JS и интерфейса):
```bash
eas update --channel production --message "что изменилось"   # iOS (TestFlight)
eas update --channel preview --message "что изменилось"      # Android APK
```
Новая нативная сборка нужна только при смене версии в `app.json` или нативных библиотек.

## 4. iPhone без Apple Developer: постоянная ссылка для Expo Go
Ноутбук не нужен: приложение лежит на серверах Expo и открывается в Expo Go по ссылке или QR-коду. Runtime в `app.json` — `exposdk:58.0.0`: такие обновления Expo Go умеет загружать.
1. Шаги 1–2 выше (шлюз задеплоен, `apiUrl` вписан).
2. Один раз:
   ```bash
   npm i -g eas-cli
   cd apps/mobile
   eas login
   eas init               # создаёт проект на expo.dev и пишет projectId в app.json — закоммитьте его
   eas update:configure   # пишет updates.url в app.json — тоже закоммитьте
   ```
3. Публикация, и после каждого изменения: `npm run publish:expo-go`
4. Ссылка для жюри: expo.dev → проект → Updates → последняя публикация → **Preview**, там QR-код для Expo Go. Его можно распечатать или вставить в презентацию. Адрес того же обновления: `exp://u.expo.dev/<projectId>?channel-name=expo-go&runtime-version=exposdk:58.0.0`.
5. Жюри: установить **Expo Go** из App Store, отсканировать QR камерой iPhone и нажать «Открыть в Expo Go».

Проверьте ссылку на своём iPhone до демо. В Expo Go должна стоять версия для SDK 58: Expo Go из App Store поддерживает только последнюю версию SDK.

Вариант с ноутбуком (`npx expo start --tunnel` в `apps/mobile`) тоже работает, но только пока ноутбук включён.

## Тестовые входы (тестовый сервер MyDoc)
Режим DEMO_MODE: код входа показывается на экране, пока не подключён WhatsApp (Green API).
- Пациент: `+7 777 777 77 77` (Сулейменова К. К. — есть записи, платежи, уведомления).
- Врач УЗД: `+7 999 123 45 61` (Аладинский В., user_id 435); терапевт: `+7 999 123 45 63`.
- Демо-клиники на mock (с записью на свободное время): пациент `+7 700 100 00 01`, врач `+7 700 200 00 01`, пароль `demo1234`.

Пока организаторы не добавят источник пациента и график врачей на тестовом сервере, запись и регистрация там недоступны (см. `QUESTIONS.md`). Для показа записи используйте демо-клинику.
