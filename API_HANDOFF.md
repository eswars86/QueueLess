# QueueLess Frontend API Handoff

## Connection details

- REST base URL: `http://localhost:5000`
- Socket.IO URL: `http://localhost:5000`
- JSON requests: send `Content-Type: application/json`
- Protected routes: send `Authorization: Bearer <token>`

The backend allows the configured `CLIENT_URL` origin. The local frontend default is `http://localhost:5173`.

## Authentication

### Register a customer

`POST /api/auth/register`

```json
{
  "name": "Alex Customer",
  "email": "alex@example.com",
  "password": "a-strong-password"
}
```

The public registration route always creates a customer; submitted role fields are ignored.

```json
{
  "message": "Registration successful.",
  "user": {
    "id": "<user-id>",
    "name": "Alex Customer",
    "email": "alex@example.com",
    "role": "user",
    "createdAt": "<ISO-8601 timestamp>",
    "updatedAt": "<ISO-8601 timestamp>"
  }
}
```

Duplicate email returns `409 Conflict`. Passwords and password hashes are never returned.

### Log in

`POST /api/auth/login`

```json
{
  "email": "alex@example.com",
  "password": "a-strong-password"
}
```

```json
{
  "message": "Login successful.",
  "token": "<JWT>",
  "user": {
    "id": "<user-id>",
    "name": "Alex Customer",
    "email": "alex@example.com",
    "role": "user",
    "createdAt": "<ISO-8601 timestamp>",
    "updatedAt": "<ISO-8601 timestamp>"
  }
}
```

Use the returned JWT as `Authorization: Bearer <JWT>`. Invalid credentials return `401`.

### Check the current authenticated user

`GET /api/auth/protected` (Bearer token required)

Returns `{ "message": "Authentication successful.", "user": { ... } }`.

### Create staff

`POST /api/auth/staff` (ADMIN Bearer token required)

```json
{
  "name": "Jordan Staff",
  "email": "jordan@example.com",
  "password": "a-strong-password",
  "serviceCenterId": "<service-center-id>"
}
```

Returns `201` with `{ "message": "Staff account created.", "user": { ... } }`. The user role is `staff`, and the account is assigned to the specified center.

## Service centers

### List active service centers

`GET /api/centers`

```json
{
  "centers": [
    {
      "_id": "<service-center-id>",
      "name": "Central Clinic",
      "category": "Clinic",
      "address": "100 Main Street",
      "averageServiceTimeMinutes": 7,
      "isActive": true,
      "createdAt": "<ISO-8601 timestamp>",
      "updatedAt": "<ISO-8601 timestamp>"
    }
  ]
}
```

### Create a service center

`POST /api/centers` (ADMIN Bearer token required)

```json
{
  "name": "Central Clinic",
  "category": "Clinic",
  "address": "100 Main Street",
  "averageServiceTimeMinutes": 7
}
```

Allowed categories: `Hospital`, `Bank`, `Clinic`, `Government`. The service time is optional and defaults to `7`.

```json
{
  "message": "Service center created.",
  "center": {
    "_id": "<service-center-id>",
    "name": "Central Clinic",
    "category": "Clinic",
    "address": "100 Main Street",
    "averageServiceTimeMinutes": 7,
    "isActive": true,
    "createdAt": "<ISO-8601 timestamp>",
    "updatedAt": "<ISO-8601 timestamp>"
  }
}
```

## Tokens and queue

### Generate a token

`POST /api/tokens/generate` (public)

```json
{
  "serviceCenterId": "<service-center-id>",
  "customerName": "Alex Customer",
  "customerPhone": "+15551234567",
  "serviceType": "General consultation"
}
```

```json
{
  "message": "Token generated.",
  "token": {
    "id": "<token-id>",
    "tokenNumber": "001",
    "serviceCenterId": "<service-center-id>",
    "customerName": "Alex Customer",
    "customerPhone": "+15551234567",
    "serviceType": "General consultation",
    "status": "WAITING",
    "queueDate": "2026-12-03",
    "servedAt": null,
    "completedAt": null,
    "createdAt": "<ISO-8601 timestamp>",
    "updatedAt": "<ISO-8601 timestamp>"
  },
  "peopleAhead": 0,
  "currentlyServingToken": null,
  "estimatedWaitingMinutes": 0
}
```

Token numbers are sequential per center and UTC queue date. There can only be one active token per phone number, center, and day; a duplicate active request returns `409 Conflict` and includes its existing token details.

### Check live token status and position

`GET /api/tokens/:tokenId/status` (public)

```json
{
  "tokenId": "<token-id>",
  "tokenNumber": "002",
  "serviceCenterId": "<service-center-id>",
  "customerName": "Alex Customer",
  "serviceType": "General consultation",
  "status": "WAITING",
  "queueDate": "2026-12-03",
  "centerName": "Central Clinic",
  "category": "Clinic",
  "address": "100 Main Street",
  "averageServiceTimeMinutes": 7,
  "createdAt": "<ISO-8601 timestamp>",
  "servedAt": null,
  "completedAt": null,
  "currentlyServingToken": "001",
  "peopleAhead": 0,
  "estimatedWaitingMinutes": 7
}
```

The estimate uses the center's average service time, counting the currently serving customer as one service unit when applicable. Service centers do not currently have a city field; clients should display and filter only fields returned by the API rather than deriving or inventing a city.

### Cancel or skip a token

`PATCH /api/tokens/:tokenId/status`

Customer cancellation is public but requires the matching phone number:

```json
{
  "status": "CANCELLED",
  "customerPhone": "+15551234567"
}
```

Staff/admin may skip a waiting token, or skip a token currently being served, by sending `{"status":"SKIPPED"}` with a Bearer token. A staff member can only manage their assigned center.

```json
{
  "message": "Token cancelled.",
  "token": {
    "id": "<token-id>",
    "tokenNumber": "002",
    "serviceCenterId": "<service-center-id>",
    "customerName": "Alex Customer",
    "customerPhone": "+15551234567",
    "serviceType": "General consultation",
    "status": "CANCELLED",
    "queueDate": "2026-12-03",
    "servedAt": null,
    "completedAt": "<ISO-8601 timestamp>",
    "createdAt": "<ISO-8601 timestamp>",
    "updatedAt": "<ISO-8601 timestamp>"
  },
  "serviceCenterId": "<service-center-id>",
  "queueDate": "2026-12-03",
  "currentlyServingToken": "001",
  "waitingCount": 0
}
```

The token object contains the token fields described in the generation response; the shortened object above highlights the changed status. Queue positions are calculated live and automatically reflect cancellations/skips.

### Advance to the next customer

`POST /api/admin/next-customer` (ADMIN or STAFF Bearer token required)

```json
{
  "serviceCenterId": "<service-center-id>"
}
```

```json
{
  "message": "Next customer is now serving.",
  "completedToken": null,
  "servingToken": {
    "id": "<token-id>",
    "tokenNumber": "001",
    "serviceCenterId": "<service-center-id>",
    "customerName": "Alex Customer",
    "customerPhone": "+15551234567",
    "serviceType": "General consultation",
    "status": "SERVING",
    "queueDate": "2026-12-03",
    "servedAt": "<ISO-8601 timestamp>",
    "completedAt": null,
    "createdAt": "<ISO-8601 timestamp>",
    "updatedAt": "<ISO-8601 timestamp>"
  },
  "serviceCenterId": "<service-center-id>",
  "queueDate": "2026-12-03",
  "currentlyServingToken": "001",
  "waitingCount": 1
}
```

On subsequent calls, the previous `servingToken` is returned as `completedToken` with status `COMPLETED`, and the oldest waiting token becomes `servingToken`. With no waiting token, the message is `"No waiting customers."`, `servingToken` is `null`, and any previously serving token is completed.

## Socket.IO live updates

Connect using the Socket.IO client (not a raw WebSocket):

```js
import { io } from "socket.io-client";

const socket = io("http://localhost:5000");
```

Join the service-center room after connecting:

```js
socket.emit("join_center", { serviceCenterId: "<service-center-id>" }, (result) => {
  // Success: { joined: true, serviceCenterId: "<service-center-id>" }
  // Failure: { error: "..." }
});
```

Listen for queue snapshots:

```js
socket.on("queue:updated", (payload) => {
  // Refresh each customer's token status using GET /api/tokens/:tokenId/status.
});
```

Payload:

```json
{
  "serviceCenterId": "<service-center-id>",
  "queueDate": "2026-12-03",
  "currentlyServingToken": "001",
  "waitingCount": 3
}
```

Listen for a token being called or approaching the front:

```js
socket.on("token:called", (payload) => {
  // phase is "SERVING" when called, or "NEXT" when one customer is ahead.
});
```

Payload:

```json
{
  "tokenId": "<token-id>",
  "tokenNumber": "002",
  "customerPhone": "***4567",
  "phase": "NEXT"
}
```

The phone value is masked because service-center rooms are publicly joinable. `queue:updated` is emitted after token generation, status updates, and queue advancement. `token:called` is emitted when a token starts serving or reaches exactly one waiting customer ahead.

The server also emits `queue:error` to a socket when it cannot complete a room-join request. There is no separate token-status event; clients should refresh token status after receiving `queue:updated` or a matching `token:called`.

## Errors and validation

Validation errors return `400 Bad Request` with a `message` and an `errors` array. Missing/invalid authentication returns `401`; insufficient role/center access returns `403`; missing resources return `404`; duplicate active tokens return `409`. The health route is `GET /api/health`.

## Authenticated Admin Queue Reads

### Get the live queue

`GET /api/admin/queue/:serviceCenterId` (ADMIN or STAFF authorization required)

Staff accounts can only read their assigned service center. The response is read directly from MongoDB and includes the active queue for the current UTC queue date:

```json
{
  "serviceCenter": {
    "id": "<service-center-id>",
    "name": "Central Clinic",
    "category": "Clinic",
    "address": "100 Main Street",
    "averageServiceTimeMinutes": 7
  },
  "serviceCenterId": "<service-center-id>",
  "queueDate": "2026-12-04",
  "servingToken": {
    "_id": "<token-id>",
    "tokenNumber": "001",
    "customerName": "Alex Customer",
    "serviceType": "General consultation",
    "status": "SERVING"
  },
  "currentlyServingToken": "001",
  "waitingCount": 2,
  "waitingTokens": [
    {
      "_id": "<token-id>",
      "tokenNumber": "002",
      "customerName": "Jamie Customer",
      "customerPhone": "+15551234567",
      "serviceType": "Account services",
      "status": "WAITING",
      "createdAt": "<ISO-8601 timestamp>"
    }
  ]
}
```

### Get token history

`GET /api/admin/queue/:serviceCenterId/history` (ADMIN or STAFF authorization required)

Returns up to 100 completed, cancelled, or skipped tokens for the center, newest first:

```json
{
  "serviceCenterId": "<service-center-id>",
  "tokens": [
    {
      "_id": "<token-id>",
      "tokenNumber": "001",
      "customerName": "Alex Customer",
      "customerPhone": "+15551234567",
      "serviceType": "General consultation",
      "status": "COMPLETED",
      "queueDate": "2026-12-04",
      "servedAt": "<ISO-8601 timestamp>",
      "completedAt": "<ISO-8601 timestamp>",
      "createdAt": "<ISO-8601 timestamp>"
    }
  ]
}
```
