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
В `apps/mobile/eas.json` заменить оба `https://CHANGE-ME-gateway-url` на адрес из шага 1.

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
EXPO_PUBLIC_API_URL=<адрес шлюза> eas update --channel production --message "что изменилось"   # iOS (TestFlight)
EXPO_PUBLIC_API_URL=<адрес шлюза> eas update --channel preview --message "что изменилось"      # Android APK
```
Новая нативная сборка нужна только при смене версии в `app.json` или нативных библиотек.

## 4. Запасной вариант без Apple: Expo Go
Все библиотеки приложения поддерживаются Expo Go. Два способа:
- с ноутбука: `cd apps/mobile && EXPO_PUBLIC_API_URL=<адрес шлюза> npx expo start --tunnel`, жюри сканирует QR;
- без ноутбука: после `eas update --channel preview` открыть ссылку на обновление со страницы проекта на expo.dev в Expo Go.

## Тестовые входы (тестовый сервер MyDoc)
Режим DEMO_MODE: код входа показывается на экране, пока не подключён WhatsApp (Green API).
- Пациент: `+7 777 777 77 77` (Сулейменова К. К. — есть записи, платежи, уведомления).
- Врач УЗД: `+7 999 123 45 61` (Аладинский В., user_id 435); терапевт: `+7 999 123 45 63`.
- Демо-клиники на mock (с записью на свободное время): пациент `+7 700 100 00 01`, врач `+7 700 200 00 01`, пароль `demo1234`.

Пока организаторы не добавят источник пациента и график врачей на тестовом сервере, запись и регистрация там недоступны (см. `QUESTIONS.md`). Для показа записи используйте демо-клинику.
