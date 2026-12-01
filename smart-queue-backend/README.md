# Smart Queue Backend (Day 1)

Express and Mongoose API for registration, login, JWT authentication, and role-based access.

## Setup

Requires Node.js 18 or newer and a MongoDB Atlas connection string.

1. From this directory, install dependencies: `npm install`.
2. Copy `.env.example` to `.env` (PowerShell: `Copy-Item .env.example .env`).
3. Set `MONGODB_URI` in the ignored `.env` to the privately supplied, rotated Atlas connection string for the `smartqueue` database. Percent-encode reserved URI characters in the password. Set `JWT_SECRET` to a long random secret, `JWT_EXPIRES_IN` (for example `1d`), `PORT` (for example `5000`), and `CLIENT_URL` to your frontend origin. Multiple allowed origins can be comma-separated. Never put the real URI in source control or frontend files.
4. Ensure the Atlas network access list allows your development machine.
5. Start with `npm run dev`, or use `npm start` for production.

The server connects to MongoDB before it starts accepting requests and selects the `smartqueue` database. If the URI is missing, still contains placeholders, or the Atlas connection fails, startup exits with an error. `GET /api/health` reports `database: "connected"` after successful startup.

## API

All request bodies are JSON.

### Register

`POST http://localhost:5000/api/auth/register`

```json
{
  "name": "Alex User",
  "email": "alex@example.com",
  "password": "a-strong-password"
}
```

Success (`201`):

```json
{
  "message": "Registration successful.",
  "user": {
    "id": "USER_ID",
    "name": "Alex User",
    "email": "alex@example.com",
    "role": "user",
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-01T00:00:00.000Z"
  }
}
```

Duplicate email returns `409`; invalid input returns `400`. A client-supplied `role` is ignored.

### Login

`POST http://localhost:5000/api/auth/login`

```json
{
  "email": "alex@example.com",
  "password": "a-strong-password"
}
```

Success (`200`) returns `message`, a signed `token`, and safe `user` information. Incorrect credentials return `401`.

### Protected routes

Send `Authorization: Bearer <token>`:

| Method | URL | Access |
|---|---|---|
| GET | `/api/auth/protected` | Any authenticated user |
| GET | `/api/auth/user-only` | Users |
| GET | `/api/auth/admin-only` | Admins |

Missing/invalid/expired tokens return `401`; an authenticated user with the wrong role receives `403`.

### Development-only admin account

For local development only, set `NODE_ENV=development`, `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the ignored `.env`, then run `npm run admin:create`. The script refuses to run outside development and refuses to overwrite an existing account. Do not use this bootstrap flow for production.

## Frontend integration

The React client is in `../client`. Its `VITE_API_BASE_URL` points to this Express API. Registration returns a safe user but does not log the user in; the client then asks them to log in. Login returns a bearer token, and the client verifies restored sessions with `GET /api/auth/protected`.

The current MVP stores the bearer token in browser `localStorage` because the API returns it in JSON rather than setting an HTTP-only cookie. JavaScript running on the origin can access this token, so an XSS issue could expose it. Use HTTPS and trusted dependencies, and consider migrating to a secure, HTTP-only, same-site cookie before production.
