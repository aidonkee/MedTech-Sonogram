# MyDoc REST API v1.1 — конспект

Источник: https://api.my-doc.kz/ (прочитано 10.12.2026). Если реальные ответы расходятся с конспектом, верь ответам и обнови этот файл.

## Общее
- **Base URL:** `https://api.my-doc.kz/api/`
- **Авторизация:** `Authorization: <токен подписчика>` без `Bearer`. Токен принадлежит подписчику (сети клиник) и видит только её филиалы.
- **Лимит: 1 запрос в 2 секунды.**
- JSON, UTF-8. POST и PATCH принимают `application/json` или `x-www-form-urlencoded`.
- **Конверт ответа:** `{ IsSuccess, Error, Data, Pagination }`. Бизнес-ошибки часто приходят с HTTP 200 и `IsSuccess: false`, поэтому `IsSuccess` проверяем всегда.
- **Коды ответа:** 400 — ошибка валидации; 401 — нет токена или он неверный; 403 — у подписчика нет филиалов или касса чужая; 404 — не найдено **или** нет прав; 422 — платёж не проведён; 500; 501 и 405 — метод не поддерживается.
- **Время:** Asia/Almaty (UTC+5), строки без смещения. `last_update_time` в формате `YYYY-MM-DD HH:MM:SS`; суффиксы `Z` и `+05:00` не принимаются.
- **Пагинация:**
  - офсетная: `page`, `limit` (до 100, по умолчанию 50) → `{TotalCount, Page, Limit, TotalPages}`;
  - курсорная: `cursor`, `limit` → `{Limit, TotalCount, NextCursor, HasMore}`.
- **Форматы дат различаются по методам:**
  - unix timestamp: `day`, `timefrom`, `createdate`, `date`;
  - `YYYY-MM-DD`: методы записи (booking);
  - `HH:MM`: `time_from`;
  - `dd.mm.YYYY`: `cl_dob`;
  - секунды от начала суток: `slots.from/to`, `journaldatalog.v3/v4`.

## Чтение (GET)
| Путь | Пагинация | Фильтры | Главные поля ответа |
|---|---|---|---|
| `/branches`, `/branches/{id}` | offset | id, name, short_name, director, bin | id, name, short_name, director, bin (адреса нет) |
| `/patients` | cursor | id, branch_id, fio, phone, iin, last_update_time | id, branch_id, fio, dob, sex, phone (`+7 777 123 45 67`), iin, resident, online_access, send_notice, last_update_time |
| `/patientsources` | offset | id, name | id, name |
| `/services` | offset | id, cat_id, branch_id, name, status | id, branch_id, cat_id, name, cost (строка), duration, isonline, show_mydoc, status |
| `/servicecategories` | offset | id, branch_id, name | id, branch_id, name |
| `/patient-seeing` | cursor | id, patient_id, user_id, branch_id, status, create_date, last_update_time | id, patient_id, user_id (врач), create_date, status, branch_id, `details[]{detail_id, group_num, group_name, data}` |
| `/journal` | cursor | id, patient_id, branch_id, master_id, status, rec_status, day (ts или `YYYY-MM-DD`), reg_from, dateadd, last_update_time | id, patient_id, day, timefrom, timeto, master_id, status, rec_status, comment, branch_id, `details[]{service_id, cost, serv_cost, duration, detail_status}` |
| `/journaldatalog` | cursor | id, branch_id, jr_id, author_id, operation_type, operation_date(_from/_to), id_from | jr_id, operation_type (14 — создание, 15 — изменение, 16 — удаление), operation_date, `data[]{v1 пациент, v2 день, v3/v4 начало и конец, v8 врач, v9 статус, …}` |
| `/journalpayments` | cursor | id, branch_id, record_id, client_id, master_id, operation_type (income/expense/refund), status, date(_from/_to), check_id, last_update_time | id, record_id, client_id, money (строка), operation_type, status, date, check_id |
| `/cashboxes` | offset | id, branch_id, cashtype (0 — наличные, 1 — безнал), name | id, branch_id, name, cashtype |
| `/cashboxitems` | offset | id, branch_id, type (0 — расход, 1 — доход), name | id, name, type |
| `/cashshifts` | offset | id, cash_id, status (open/closed), branch_id, … | id, cash_id, status, shift_start, shift_end |
| `/worktime` | offset | id, branch_id, user_id, doc_id, is_staff, day (ts) | day, doc_id, time_from, time_to, user_id |
| `/users` | offset | id, branch_id, username, fullname | id, fullname, username (**телефона нет**) |
| `/positions` | offset | id, branch_id, name | id, name, description, branch_id |
| `/userpositions` | offset | id, user_id, pos_id, branch_id | user_id, pos_id, branch_id |
| `/paymentchecks` | offset | id, branch_id, patient_id, number, type, status | number, money, type, time, **url** (чек ОФД) |
| `/countries` | offset | id, name, code, prefix | id, name, prefix (`7`), code (`KZ`), mask (`999 999 9999`) |
| `/bookingservices` | — | **branch_id**, service_ids (CSV), staff_id | `{categories[], services[]{id, cat_id, name, cost, minCost, maxCost, duration (сек), slots_count, first_date}}` |
| `/bookingstaff` | — | **branch_id**, service_ids | `[{id, fullname, position, photo, rating, reviews_count, duration, cost}]` |
| `/bookingavailability` | — | **branch_id, service_ids, staff_id**, datetime (`YYYY-MM-DD`; без него — первый свободный день) | `{date, date_ts, slots[]{from, to, from_time, to_time}, available_dates[]}` |
| `/reviews`, `/reviews/{id}` | offset | id, master_id, client_id, branch_id, stars, status | review, answer, stars, client_name |

Значения полей записи:
- `/journal.status`: 1 — ожидание, 2 — пришёл, 3 — не пришёл, 4 — подтвердил, 5 — есть предоплата;
- `rec_status`: 1 — активна, 0 — удалена.

## Запись (write)
**`POST /patients`** — создаёт пациента или возвращает существующего при совпадении ИИН у подписчика. Ответ: `Data: {id}`.
Обязательные поля:
- `branch_id`;
- `source` (значение из `/patientsources`);
- `country_id` (значение из `/countries`);
- `cl_name` (до 200 символов);
- `cl_dob` в формате `dd.mm.YYYY`;
- `cl_sex` — `"0"` или `"1"`;
- `cl_phone` — только цифры, с префиксом страны (`77771234567`);
- `cl_resident` — 1 или 0; при 1 нужен `cl_iin` (12 цифр), при 0 — `cl_passport`.

Необязательные: `rec_address`, `rec_client_flat`.

**`POST /appointments`** — создать запись.
Обязательные поля: `branch_id`, `master_id`, `service_ids` (CSV), `day` (`YYYY-MM-DD`), `time_from` (`HH:MM`), `country_id`, `source`.
Пациент задаётся одним из двух способов:
- **A** — известный пациент: передаём `cl_id`. У пациента должно быть `online_access = 1`;
- **B** — новый пациент: передаём поля `cl_*`, как в `POST /patients`, и при необходимости `cl_need_update`.

Ответ: `Data: {id, token, day, time_from, time_to, master_id, patient_id, is_new_patient, total_cost, duration}`.
Ошибки приходят с HTTP 200 и `IsSuccess: false`:
- время занято;
- нет подходящего окна;
- врач не оказывает услугу;
- пациент в чёрном списке;
- у пациента нет онлайн-доступа;
- «Сервис занят» (сработала блокировка `GET_LOCK` на 3 с) — запрос нужно повторить.

Поля `rec_type = 5`, `comment = 'Api'` и `reg_from = source` сервер заполняет сам.

**`DELETE /appointments/{id}?branch_id=&calling_res=&comment=`** — мягкая отмена записи, повтор безопасен. Ответ: `{id, status: 0, calling_res, comment, cancelled_at}`.

**`PATCH /appointments/{id}`** — перенос записи.
- В теле передаются `day`, `time_from`, `master_id` и `service_ids` (полный состав услуг).
- Пациент и филиал не меняются.
- Отменённую запись перенести нельзя.
- Ответ содержит новые значения и `old{day, time_from, master_id}`.

**`POST /payments`** — фиксирует платёж; повтор с тем же `number` (до 150 символов) не создаёт дубль.
- Обязательные поля:
  - `number`, `branch_id`, `cl_id`, `record_id`;
  - `cash_id` — касса того же филиала;
  - `master_id`;
  - `isProduct` — 0 или 1;
  - `money` — целое число больше 0;
  - `reservdate` — `YYYY-MM-DD` или timestamp.
- Необязательное поле `autocheck`: 1 — сформировать фискальный чек.
- Запись в статусе 1 или 4 переходит в статус 5. Ответ: `{payment_ids: [...]}`.

**`POST /payments/cancel {payment_id}`** — мягкая отмена платежа, повтор безопасен.

## Подводные камни
- В примере ответа `/journal` ключ записан как `"reg_from "` с пробелом в конце, поэтому читаем его защитно.
- `cost` и `money` иногда приходят строками (`"5000.00"`), приводим к числу.
- `duration` в методах записи указан в секундах. В примере `/journal.details` стоит `30` при описании «в секундах» — проверить на реальных данных.
- Телефон в ответах форматирован (`+7 777 123 45 67`), в запросах передаётся только цифрами. При сравнении нормализуем к цифрам и сравниваем точно.
- 404 означает «не найдено или нет прав», эти случаи не различить. Показываем «Не найдено».
- При лимите 1 запрос в 2 с на экран тратим минимум запросов: справочники (`/branches`, `/services`, `/users`, `/countries`, `/patientsources`) кэшируем надолго, данные пациента — на короткое время.

## Проверено на тестовом сервере (10.12)
Реальные ответы отличаются от примеров документации; mock шлюза приведён к реальному формату.
- `/journal`: `day` — полночь по Алматы (ts), `timefrom`/`timeto` — **секунды от начала дня** (32400 = 09:00), а не ts.
- `/worktime`: врач в поле `doc_id` (`user_id` = 0), `time_from`/`time_to` — секунды от начала дня.
- `/journaldatalog.data` — **JSON-строка** с объектом (`v1` бывает строкой), а не массив.
- `/patients`: `dob` в формате `dd.mm.YYYY`, `phone` — только цифры (`77777777777`).
- Лишние параметры запрещены: «Неизвестные параметры запроса: 'page'» на cursor-методах. `page` передаём только offset-методам.
- `/users.username` у тестового подписчика — телефон сотрудника: по нему шлюз привязывает вход врача.
- `/patient-seeing` → «Ресурс не найден».
- С 12.12: второй филиал MD-2 (id 19), график до 25.12, `/patientsources` заполнен. `booking*` требуют `branch_id`. Запись, перенос и отмена проверены 13.12.
- `/userpositions` указывает не все филиалы врача (Ахметов, id 437, принимает в MD-2 без должности там), поэтому шлюз добавляет филиалы, где врач есть в `/bookingstaff`.

## Чего в API нет
Нет методов для: входа пациента и врача и проверки пароля, OTP через WhatsApp, телефона врача, шаблонов протоколов, создания и изменения осмотра или протокола, назначений, документов и подписей, анализов, фото и видео, бонусов, запуска оплаты Kaspi/WebKassa, смены статуса приёма, редактирования профиля пациента, событий или webhook для push, телемедицины. Все эти пункты вынесены в `docs/QUESTIONS.md` и в ограничения.
