# Smart Queue Backend

Node.js, Express, MongoDB/Mongoose, JWT, and Socket.IO API for service centers, digital tokens, queue operations, and live updates.

## Structure

```text
smart-queue-backend/
├── config/       db.js
├── controllers/  authController.js, centerController.js, tokenController.js
├── middleware/   authMiddleware.js, errorHandler.js, validateRequest.js
├── models/       User.js, ServiceCenter.js, Token.js, QueueCounter.js
├── routes/       authRoutes.js, centerRoutes.js, tokenRoutes.js, adminRoutes.js
├── scripts/      createAdmin.js, seedCenters.js
├── socket/       index.js
├── utils/        asyncHandler.js, queue.js
├── api-tests.http
└── server.js
```

## Install and run

Requires Node.js 18.11+ and MongoDB (local or Atlas).

```sh
npm install
```

Copy `.env.example` to `.env`, set a long random `JWT_SECRET`, and configure `MONGO_URI`. The example points to local MongoDB at `mongodb://localhost:27017/smart_queue`. Atlas URIs are supported; percent-encode reserved characters in credentials. `.env` is ignored by Git.

```sh
npm run seed:centers
npm run dev
```

The server connects to MongoDB and prepares model indexes before listening. `GET /api/health` reports API/database readiness. `npm start` runs production mode. If startup reports `EADDRINUSE`, another process already owns `PORT` (5000 by default); stop that backend process or set a different `PORT` before starting another instance.

## Authentication and authorization

- `POST /api/auth/register` creates a customer account. Submitted role fields are ignored. Customer responses preserve the existing React client's `role: "user"` contract.
- `POST /api/auth/login` returns a JWT and safe user data.
- `GET /api/auth/protected` verifies the current session.
- `POST /api/auth/staff` creates a staff account and requires an `ADMIN` JWT.
- `POST /api/centers` and `POST /api/admin/next-customer` require `ADMIN` or assigned `STAFF` access as appropriate.
- Bootstrap the first admin only in development by setting `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`, then running `npm run admin:create`. Production admin provisioning should use a protected deployment procedure.

The persisted user roles are `CUSTOMER`, `STAFF`, and `ADMIN`. `CUSTOMER` is deliberately separate from staff/admin privileges so public React registration cannot grant queue-management permissions.

## Queue endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/centers` | List active service centers |
| POST | `/api/centers` | Create service center (admin) |
| POST | `/api/tokens/generate` | Generate a sequential daily token |
| GET | `/api/tokens/:tokenId/status` | Read live queue position and wait estimate |
| PATCH | `/api/tokens/:tokenId/status` | Cancel (matching phone) or skip (staff/admin) |
| POST | `/api/admin/next-customer` | Complete serving token and call oldest waiter |

Tokens use a UTC `queueDate` (`YYYY-MM-DD`). A customer phone number can have only one active token per center/day. A second active request returns `409` and the existing token. Queue counters and database indexes protect sequence generation and active-token/serving invariants under concurrent requests. ETA is `peopleAhead × averageServiceTimeMinutes`, plus one service unit while another token is serving.

Public cancellation requires the token's matching customer phone. Skipping and staff queue controls require a JWT. Staff are restricted to their assigned center.

## Socket.IO

Connect to the same origin as the API and emit:

```js
socket.emit("join_center", { serviceCenterId }, (result) => {
  // { joined: true, serviceCenterId } or { error }
});
```

The server broadcasts `queue:updated` after generation, status changes, and queue advancement. It includes `serviceCenterId`, `queueDate`, `currentlyServingToken`, and `waitingCount`. `token:called` includes `{ tokenId, tokenNumber, customerPhone, phase }` when a token starts serving (`phase: "SERVING"`) or reaches exactly one waiting person ahead (`phase: "NEXT"`). The phone is masked to its last four digits because center rooms are publicly joinable; the next-up notification is emitted once per token.

Express and Socket.IO use `CLIENT_URL` for CORS. Multiple comma-separated origins are supported.

## REST Client

Open `api-tests.http` with the VS Code REST Client extension. Set its admin credentials and replace `centerId` / `tokenId` variables with IDs returned by the preceding requests. Run register then login, use admin login to create centers/staff and advance the queue, then generate a token twice to verify duplicate rejection.

## Frontend

The existing React app uses `VITE_API_BASE_URL` and continues to receive lower-case `user` / `admin` roles for its current route guards. Staff receive `role: "staff"`; authorization is enforced server-side independently of client routes.
