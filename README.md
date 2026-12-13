### HotelBooking

Система бронирования номеров отеля: backend на FastAPI и frontend на React.

Система ведёт номерной фонд, ищет свободные номера на даты, оформляет брони и отслеживает их жизненный цикл (подтверждение, заселение, выселение, отмена), учитывает оплаты и строит отчёты. Двойное бронирование одного номера на пересекающиеся даты запрещено на уровне базы данных.

Техническое задание: [docs/TZ.md](docs/TZ.md)
ER-диаграмма: [docs/er/er-diagram.png](docs/er/er-diagram.png)

### Стек

| Слой | Технология |
| --- | --- |
| API | Python 3.12, FastAPI, Uvicorn |
| Доступ к данным | SQLAlchemy 2 (ORM), psycopg2 |
| Миграции | Alembic |
| СУБД | PostgreSQL 16 (+ расширение btree_gist) |
| Протоколы | HTTP/REST, WebSocket (этап 5) |
| Frontend | React 19, TypeScript, Vite, React Router, CSS Modules |

### Статус

- [x] Этап 1. ТЗ, ER-модель, SQL-схема
- [x] Этап 2. Каркас backend: конфигурация, пул соединений, ORM-модели, миграции, тестовые данные
- [x] Этап 3. CRUD API, Swagger, Postman-коллекция
- [ ] Этап 4. Бизнес-логика: поиск свободных номеров, брони и статусы, JWT и роли, отчёты
- [ ] Этап 5. WebSocket-уведомления, тесты
- [ ] Этап 6. Тесты устойчивости, CI, нагрузочный тест

### Структура проекта

```
hotel-booking/
├── app/
│   ├── main.py            точка входа FastAPI
│   ├── config.py          настройки из .env (pydantic-settings)
│   ├── database.py        engine с пулом соединений, сессии, get_db()
│   ├── seed.py            тестовые данные через ORM
│   ├── core/security.py   хэширование паролей (bcrypt)
│   ├── core/errors.py     ошибки предметной области и бизнес-исключения
│   ├── models/            ORM-модели: users, room_types, rooms, bookings, booking_rooms, payments
│   ├── schemas/           Pydantic-схемы: что API принимает и что возвращает
│   ├── routers/           HTTP-эндпоинты (контроллеры)
│   ├── services/          бизнес-логика и транзакции, отчёты, экспорт в CSV и Excel
│   ├── repositories/      запросы к БД через ORM
│   └── templates/         HTML-шаблоны печатных форм (Jinja2)
├── frontend/              клиент на React + TypeScript (Vite)
│   └── src/
│       ├── components/    layout (шапка, навигация) и ui (Button, Input, Table)
│       ├── pages/         страницы: списки и формы, брони, дашборд, отчёты, 404
│       └── types/         TypeScript-типы сущностей API
├── alembic/versions/      миграции схемы БД
├── tests/                 тесты бизнес-операций и параллельных запросов (pytest)
├── postman/               Postman-коллекция с тестами всех эндпоинтов
├── docs/
│   ├── TZ.md              техническое задание
│   ├── er/                ER-диаграмма (PNG, SVG, исходники Graphviz и DBML)
│   └── sql/               SQL-скрипт схемы и тестовых данных
├── docker-compose.yml     PostgreSQL + API одной командой
├── Dockerfile
├── requirements.txt
├── requirements-dev.txt   зависимости для тестов
├── pytest.ini
└── .env.example           шаблон настроек (сам .env в Git не попадает)
```

### Запуск локально

Нужны Python 3.12+ и PostgreSQL 16. Для PDF WeasyPrint использует системную библиотеку Pango: на macOS `brew install pango`, на Ubuntu `sudo apt install libpango-1.0-0 libpangoft2-1.0-0`, на Windows по [инструкции WeasyPrint](https://doc.courtbouillon.org/weasyprint/stable/first_steps.html). В Docker всё ставится само.

**1. Окружение и зависимости**

```bash
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

**2. База данных** (один раз)

```bash
psql -U postgres -c "CREATE USER hotel WITH PASSWORD 'hotel';"
psql -U postgres -c "CREATE DATABASE hotel_booking OWNER hotel;"
```

**3. Настройки**

```bash
cp .env.example .env            # Windows: copy .env.example .env
```

**4. Схема и тестовые данные**

```bash
alembic upgrade head            # создать таблицы
python -m app.seed              # заполнить тестовыми данными
```

**5. Сервер**

```bash
uvicorn app.main:app --reload
```

- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc
- Проверка БД: http://localhost:8000/health

### Запуск в Docker

```bash
docker compose up --build                       # PostgreSQL + API, миграции применяются сами
docker compose exec api python -m app.seed      # тестовые данные
```

PostgreSQL из Docker проброшен на порт **5433**, чтобы не конфликтовать с локальной установкой. Подключиться к нему из DBeaver/pgAdmin: `localhost:5433`, база `hotel_booking`, пользователь и пароль `hotel`.

### Frontend

Нужен Node.js 22+.

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
npm run build                   # проверка типов и сборка в frontend/dist
```

Frontend работает с API: списки категорий, номеров и пользователей с пагинацией, сортировкой по клику на заголовок и фильтрами, формы создания и редактирования, удаление с подтверждением, уведомления об успехе и ошибках.

Фильтры применяются без кнопки: поиск и числовые поля через 500 мс после ввода, выпадающие списки и даты сразу. Применённые фильтры видны плашками над таблицей. Фильтры, страница и сортировка хранятся в адресной строке, поэтому ссылкой вида `/rooms?status=maintenance&floor=2` можно поделиться.

Отчёты на frontend:

- **Дашборд** (`/dashboard`): 4 KPI-карточки (выручка, новые брони, средняя стоимость брони, новые гости), график выручки и столбчатая диаграмма самых доходных категорий (Recharts), переключатель периода «Неделя / Месяц / Год». Уже загруженные периоды хранятся в кэше на странице, поэтому при возврате к периоду повторного запроса нет; кнопка «Обновить» сбрасывает кэш;
- **Отчёт** (`/reports`): выручка по категориям номеров за период, быстрые периоды (последние 30 дней, год, всё время), кнопки «Скачать CSV» и «Скачать Excel». Файл приходит как Blob (`responseType: 'blob'`) и скачивается через временную ссылку;
- **Брони** (`/bookings`, `/bookings/:id`): список с фильтром по статусу, карточка брони с номерами и оплатами, кнопки смены статуса (подтвердить, заселить, выселить, отменить) и кнопка «Скачать счёт (PDF)».

У каждого блока есть индикатор загрузки, ошибка с кнопкой «Повторить» и пустое состояние. Страницы загружаются лениво (`React.lazy` и `Suspense`): библиотека графиков скачивается только при открытии дашборда, основной бандл без неё в 3 раза меньше.

Перед запуском поднимите backend на порту 8000. Другой адрес API можно задать переменной `VITE_API_URL` в `frontend/.env`. Backend разрешает запросы с `http://localhost:5173` (настройка `CORS_ORIGINS`).

### API

Полная документация с возможностью отправлять запросы: http://localhost:8000/docs

| Ресурс | Эндпоинты |
| --- | --- |
| Категории номеров | `POST /room-types`, `GET /room-types`, `GET /room-types/{id}`, `PUT /room-types/{id}`, `PATCH /room-types/{id}`, `DELETE /room-types/{id}` |
| Номера | `POST /rooms`, `GET /rooms`, `GET /rooms/{id}`, `PUT /rooms/{id}`, `PATCH /rooms/{id}`, `DELETE /rooms/{id}` |
| Пользователи | `POST /users`, `GET /users`, `GET /users/{id}`, `PUT /users/{id}`, `PATCH /users/{id}`, `DELETE /users/{id}` |
| Брони | `POST /bookings`, `GET /bookings`, `GET /bookings/{id}` |
| Статусы брони | `POST /bookings/{id}/confirm`, `POST /bookings/{id}/check-in`, `POST /bookings/{id}/check-out`, `POST /bookings/{id}/cancel` |
| Оплаты | `POST /bookings/{id}/payments`, `GET /bookings/{id}/payments` |
| Статистика и отчёты | `GET /stats/rooms`, `GET /stats/bookings`, `GET /reports/revenue-by-month`, `GET /reports/analytics/revenue-by-room-type`, `GET /bookings/{id}/invoice` |
| Дашборд | `GET /reports/dashboard/kpi`, `GET /reports/dashboard/revenue-chart`, `GET /reports/dashboard/top-room-types` |
| Служебные | `GET /`, `GET /health` |

Списки поддерживают пагинацию `page` и `per_page` (не больше 100) и сортировку `sort_by` и `sort_order` (`asc` или `desc`) по белому списку полей. PUT заменяет объект целиком, PATCH меняет только присланные поля.

Фильтры и поиск работают вместе с пагинацией и сортировкой. Поиск `search` ищет подстроку без учёта регистра (ILIKE), минимум 2 символа.

| Ресурс | Фильтры | Поиск по полям |
| --- | --- | --- |
| `/room-types` | `min_capacity`, `min_price`, `max_price` | название, описание |
| `/rooms` | `room_type_id`, `status`, `floor`, `min_capacity` и `max_price` (по категории номера) | номер, название категории |
| `/users` | `role`, `created_from`, `created_to`, `has_bookings` | ФИО, email, телефон |
| `/bookings` | `guest_id`, `status`, `date_from` и `date_to` (брони, пересекающиеся с периодом) | нет |

Бронь создаётся на один или несколько номеров. Сервис проверяет, что гость и номера существуют, номера не на ремонте и не заняты активной бронью на эти даты, считает стоимость (ночи × цена категории каждого номера) и в одной транзакции записывает `bookings` и строки `booking_rooms`. Если хоть одна вставка не прошла, откатывается всё, и брони без номеров не остаётся.

#### Бизнес-операции с бронями

Статус брони меняется отдельными действиями, а не общим PATCH, чтобы у каждого действия были свои проверки:

| Действие | Из статуса | В статус | Дополнительное правило |
| --- | --- | --- | --- |
| `confirm` | pending | confirmed | |
| `check-in` | confirmed | checked_in | не раньше даты заезда |
| `check-out` | checked_in | checked_out | бронь оплачена полностью |
| `cancel` | pending, confirmed | cancelled | |

Оплата (`POST /bookings/{id}/payments`) принимается по броням в статусах pending, confirmed и checked_in, сумма не больше остатка к оплате. Оплата брони в статусе pending подтверждает её: запись в `payments` и смена статуса в `bookings` сохраняются в одной транзакции.

Каждая операция устроена одинаково (`app/services/booking.py`):

1. блокировка строки брони (`SELECT ... FOR UPDATE`), при создании брони блокируются строки номеров;
2. проверка бизнес-правил до любых изменений;
3. изменения;
4. `commit`, при любой ошибке `rollback`;
5. побочные эффекты только после `commit`: событие `booking.status_changed` или `booking.payment_added` пишется в лог (`app/services/notifications.py`), позже здесь будет отправка по WebSocket.

Блокировка пессимистичная: для броней и оплат конфликты частые, а ошибка дорогая (двойная бронь, переплата). Пока одна операция работает с бронью, вторая ждёт её завершения и потом видит уже новые данные. Номера блокируются в порядке id, поэтому две брони одних и тех же номеров не заблокируют друг друга.

Нарушения бизнес-правил возвращаются с собственным `error_code` и полем `context` с подробностями:

| error_code | Код | Когда |
| --- | --- | --- |
| `INVALID_STATUS_TRANSITION` | 409 | переход статуса не разрешён |
| `ROOMS_ALREADY_BOOKED` | 409 | номер занят на эти даты |
| `CHECK_IN_TOO_EARLY` | 400 | заселение раньше даты заезда |
| `BOOKING_NOT_PAID` | 400 | выселение при неполной оплате |
| `PAYMENT_NOT_ALLOWED` | 400 | оплата отменённой или завершённой брони |
| `PAYMENT_EXCEEDS_REMAINING` | 400 | сумма больше остатка к оплате |

```json
{
  "detail": "Booking 1 cannot change status from checked_out to cancelled",
  "error_code": "INVALID_STATUS_TRANSITION",
  "context": {"current_status": "checked_out", "new_status": "cancelled"}
}
```

Статистика и отчёты:

- `GET /stats/rooms`: всего номеров, средняя цена за ночь, число номеров по состояниям и по категориям;
- `GET /stats/bookings`: всего броней, выручка и средняя стоимость без отменённых, средняя длительность, число и сумма броней по статусам;
- `GET /reports/revenue-by-month?date_from=&date_to=&format=`: сумма и количество оплат по месяцам за период. `format=json` (по умолчанию) отдаёт данные, `format=csv` файл с разделителем `;` (потоково, через `StreamingResponse`), `format=excel` файл .xlsx с шапкой, форматом денег и строкой итогов (xlsxwriter);
- `GET /reports/analytics/revenue-by-room-type?date_from=&date_to=&format=`: аналитический отчёт с GROUP BY по категориям номеров: сколько броней, ночей и выручки принесла каждая категория и средняя цена за ночь. Отменённые брони не учитываются, в период брони попадают по дате заезда. Форматы те же: json, csv, excel;
- `GET /bookings/{id}/invoice`: печатная форма «Счёт за проживание» в PDF: гость, период, номера с ценой за ночь, итог, оплаты и остаток к оплате. HTML-шаблон `app/templates/invoice.html` заполняется через Jinja2 и превращается в PDF через WeasyPrint.

Дашборд (`period=week|month|year`, последние 7, 30 или 365 дней):

- `GET /reports/dashboard/kpi`: выручка и количество оплат, новые брони без отменённых и их средняя стоимость, новые гости;
- `GET /reports/dashboard/revenue-chart`: точки для графика выручки, по дням за неделю и месяц, по месяцам за год. Дни без оплат тоже есть в ответе с нулём, чтобы на графике был виден провал;
- `GET /reports/dashboard/top-room-types?limit=5`: самые доходные категории номеров.

Отчёты собраны в отдельный слой `ReportService` (`app/services/report.py`), чтобы не смешивать их с CRUD и статистикой. Агрегация (GROUP BY) выполняется в БД, Python только оформляет готовый результат. Запись в CSV и Excel вынесена в `app/services/export.py`: отчёт передаёт колонки и строки, а оформление (BOM для Excel, шапка, формат денег, строка «Итого» с формулами SUM) общее для всех отчётов.

Для фильтров и поиска добавлены индексы (миграции `0002` и `0003`): B-tree на поля фильтров и триграммные GIN-индексы `pg_trgm` на ФИО, email, телефон и название категории, чтобы ILIKE `%...%` не перебирал всю таблицу.

#### Проверка индексов через EXPLAIN ANALYZE

На тестовых данных из `app.seed` в таблицах по 10-20 строк, и PostgreSQL всегда выбирает Seq Scan: прочитать пару страниц быстрее, чем идти в индекс. Поэтому для проверки в отдельную базу было добавлено по 100 000 пользователей, броней и оплат (`generate_series`), после чего выполнен `ANALYZE`.

Поиск пользователей (`GET /users?search=...` ищет по ФИО, email и телефону):

```sql
EXPLAIN ANALYZE SELECT id FROM users
WHERE full_name ILIKE '%Гость 4242%' OR email ILIKE '%Гость 4242%' OR phone ILIKE '%Гость 4242%';
```

Сначала триграммные индексы были только на ФИО и email. Из-за телефона без индекса всё условие `OR` выполнялось полным перебором:

```
Seq Scan on users (actual time=5.032..90.053 rows=11 loops=1)
  Rows Removed by Filter: 100002
Execution Time: 90.159 ms
```

После индекса `ix_users_phone_trgm` (миграция `0003`) все три условия идут через индексы и объединяются в BitmapOr:

```
Bitmap Heap Scan on users (actual time=4.916..4.926 rows=11 loops=1)
  ->  BitmapOr
        ->  Bitmap Index Scan on ix_users_full_name_trgm
        ->  Bitmap Index Scan on ix_users_email_trgm
        ->  Bitmap Index Scan on ix_users_phone_trgm
Execution Time: 4.976 ms
```

Фильтр по роли (`GET /users?role=admin`), админов около 0,2%:

```
Index Scan using ix_users_role on users (actual time=0.014..0.130 rows=202 loops=1)
Execution Time: 0.167 ms
```

Отчёт о выручке за месяц (`GET /reports/revenue-by-month?date_from=2024-03-01&date_to=2024-03-31`):

```
HashAggregate
  ->  Bitmap Heap Scan on payments (rows=3100)
        ->  Bitmap Index Scan on ix_payments_paid_at
Execution Time: 1.919 ms
```

Для номеров и категорий отдельные индексы на поля поиска (`number`, `description`) не добавлены: в отеле это десятки или сотни строк, и полный просмотр таблицы для них самый быстрый план.

Ответ списка содержит метаданные:

```json
{"items": [...], "total": 20, "page": 2, "per_page": 3, "total_pages": 7}
```

Ошибки возвращаются в едином формате, `field` указывает поле, из-за которого возникла ошибка:

```json
{"detail": "Email 'ivanov@mail.ru' is already registered", "error_code": "CONFLICT", "field": "email"}
```

Код устроен по слоям Controller → Service → Repository: роутер принимает HTTP-запрос и проверяет формат данных, сервис применяет бизнес-правила и управляет транзакцией, репозиторий выполняет запросы к БД.

| Код | Когда |
| --- | --- |
| 200, 201, 204 | Успешное чтение или изменение, создание, удаление |
| 400 | `VALIDATION_ERROR`: несуществующая категория у номера, несуществующий гость или номер в брони, номер на ремонте, недопустимое поле сортировки |
| 404 | `NOT_FOUND`: объект с таким id не найден |
| 409 | `CONFLICT`: название, номер или email уже заняты; номер уже забронирован на эти даты; удаление нарушит целостность (у категории есть номера, у номера или пользователя есть брони) |
| 422 | Данные не прошли проверку схемы: неверный тип, пустое поле, отрицательная цена, некорректный email, `per_page` больше 100, выезд не позже заезда, заезд в прошлом |
| 500 | `INTERNAL_ERROR`: непредвиденная ошибка сервера, подробности только в логе |

#### Postman

Коллекция `postman/HotelBooking.postman_collection.json`: 91 запрос и 254 проверки: пагинация и метаданные, сортировка, фильтры и поиск, создание броней и пересечение дат, смена статусов брони и оплаты, статистика, отчёты в CSV и Excel, дашборд, счёт в PDF, граничные случаи и ошибки. Импорт: Postman → Import → выбрать файл, затем Run collection. Запросы выполняются по порядку, созданные объекты удаляются в конце, поэтому коллекцию можно прогонять сколько угодно раз. Брони удалить нельзя, поэтому для них коллекция берёт случайные даты далеко в будущем. Нужны запущенный сервер и тестовые данные.

Из командной строки: `npx newman run postman/HotelBooking.postman_collection.json`

### Тестовые пользователи

Пароль у всех: `Password123!`

| Email | Роль |
| --- | --- |
| manager@hotel.ru | менеджер |
| admin@hotel.ru, admin2@hotel.ru | администратор |
| ivanov@mail.ru, petrova@mail.ru, sidorov@mail.ru и ещё 7 | гость |

Тестовые данные: 13 пользователей, 6 категорий, 20 номеров (2 на ремонте), 27 броней во всех статусах, 22 оплаты. Даты считаются от текущего дня: 16 броней вокруг сегодняшней даты и 11 прошедших за последний год, гости зарегистрированы в разные месяцы. Так в отчётах и на графике дашборда есть данные по месяцам. Перезаполнить: `python -m app.seed --reset`.

### Защита от двойного бронирования

Таблица `booking_rooms` содержит exclusion constraint:

```sql
EXCLUDE USING gist (room_id WITH =, daterange(check_in, check_out, '[)') WITH &&)
WHERE (is_active)
```

Для активных броней (ожидает, подтверждена, заселён) один номер не может иметь пересекающиеся интервалы дат. Интервал полуоткрытый, поэтому выезд одного гостя и заезд другого в один день допустимы. Даты и признак активности копирует в `booking_rooms` триггер, подробности в `alembic/versions/0001_initial_schema.py`.

Проверка в psql или DBeaver на тестовых данных: номер 101 занят подтверждённой бронью с послезавтра на 3 ночи, пробуем пересекающуюся бронь.

```sql
BEGIN;
INSERT INTO bookings (guest_id, check_in, check_out, status, total_price)
VALUES (13, CURRENT_DATE + 3, CURRENT_DATE + 4, 'pending', 2500);

INSERT INTO booking_rooms (booking_id, room_id, price_per_night)
VALUES (currval('bookings_id_seq'), 1, 2500);
-- ERROR: conflicting key value violates exclusion constraint "no_overlapping_active_bookings"
ROLLBACK;
```

Ограничение срабатывает и при одновременных запросах, поэтому двойная бронь невозможна даже при гонке клиентов. Но без блокировки в приложении несколько одновременных броней одного номера могут закончиться deadlock в PostgreSQL и ошибкой 500. Поэтому сервис перед проверкой занятости блокирует строки номеров (`SELECT ... FOR UPDATE`): запросы встают в очередь, и все, кроме первого, получают понятный ответ 409 `ROOMS_ALREADY_BOOKED`. Exclusion constraint остаётся страховкой на уровне БД.

### Тесты

Тесты бизнес-операций лежат в `tests/`: создание брони и откат при ошибке, все допустимые и недопустимые переходы статусов, оплаты, а также параллельные запросы (одновременные брони одного номера, две оплаты полной стоимости, два подтверждения одной брони, ожидание блокировки).

Тесты работают с настоящим PostgreSQL (нужны триггер, exclusion constraint и `FOR UPDATE`) и очищают таблицы, поэтому им нужна отдельная база. Если в имени базы из `DATABASE_URL` нет слова `test`, тесты не запустятся.

```bash
pip install -r requirements-dev.txt
docker compose exec db createdb -U hotel hotel_booking_test     # один раз
DATABASE_URL=postgresql+psycopg2://hotel:hotel@localhost:5433/hotel_booking_test pytest -v
```

Миграции к тестовой базе применяются автоматически при запуске.

### Миграции

```bash
alembic upgrade head                                  # применить все
alembic downgrade -1                                  # откатить последнюю
alembic revision --autogenerate -m "описание"         # новая миграция по изменениям моделей
alembic check                                         # совпадают ли модели и БД
alembic upgrade head --sql                            # показать SQL, не выполняя
```
