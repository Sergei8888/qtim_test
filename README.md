# QTIM Test — NestJS REST API

NestJS + PostgreSQL + Redis. JWT-аутентификация, CRUD статей с пагинацией, фильтрацией и кэшированием.

## Запуск

```bash
npm install
cp .env.example .env
docker compose up -d   # поднимает PostgreSQL и Redis, БД создаётся автоматически
npm run migration:run
npm run start:dev
```

- API: http://localhost:3000
- Swagger: http://localhost:3000/api/docs

## API

Полная документация со схемами запросов и ответов — в Swagger UI.

### Аутентификация

```
POST /auth/register   { email, username, password }  →  { accessToken }
POST /auth/login      { email, password }             →  { accessToken }
```

### Статьи

```
GET    /articles          публичный, поддерживает пагинацию и фильтры
GET    /articles/:id      публичный
POST   /articles          требует JWT
PATCH  /articles/:id      требует JWT, только автор статьи
DELETE /articles/:id      требует JWT, только автор статьи
```

Параметры для `GET /articles`: `page`, `limit`, `authorId`, `publishedFrom`, `publishedTo`.

Защищённые запросы: `Authorization: Bearer <token>`.

## Тесты

```bash
npm test
npm run test:cov
```

## Миграции

```bash
npm run migration:run                                          # применить
npm run migration:revert                                       # откатить
npm run migration:generate -- database/migrations/SomeName    # создать новую
```
