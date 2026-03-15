# Module Specification: Live Score Board Service

## Overview

This document specifies the **Score Board Module** — a backend service responsible for maintaining, updating, and broadcasting real-time score rankings to all connected clients. It handles score submission from authenticated users, enforces authorization to prevent tampering, and delivers live leaderboard updates via WebSocket connections.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Components](#components)
3. [API Endpoints](#api-endpoints)
4. [WebSocket Protocol](#websocket-protocol)
5. [Security Model](#security-model)
6. [Data Models](#data-models)
7. [Flow Diagrams](#flow-diagrams)
8. [Error Handling](#error-handling)
9. [Suggested Improvements](#suggested-improvements)

---

## Architecture Overview

![Architecture](Architecture.png)

---

## Components

### 1. Auth Middleware

Validates every incoming request to protected endpoints. Verifies the JWT bearer token from the `Authorization` header, extracts user identity (`userId`), and attaches it to the request context. Rejects any request with a missing, expired, or tampered token with `401 Unauthorized`.

### 2. Action Token Validator

A critical security component that prevents replay attacks and fabricated score submissions. When a user **begins** an action, the server issues a short-lived, single-use **Action Token** (a cryptographically signed UUID stored in Redis with a TTL). When the action **completes**, this token must be submitted alongside the score update request. The server atomically checks and deletes the token — if absent or already consumed, the request is rejected.

### 3. Score Router / Controller

The HTTP layer. Receives validated requests and delegates to the Score Service. Responsible for:
- Request parsing and validation (schema, types)
- Orchestrating Auth Middleware and Action Token Validator
- Formatting HTTP responses

### 4. Score Service

Core business logic:
- Calculates the score increment **server-side** (the client never dictates the score value — the server derives it from the completed action type)
- Persists the updated score to PostgreSQL
- Invalidates and refreshes the leaderboard cache in Redis
- Triggers the WebSocket broadcast

### 5. WebSocket Broadcast Manager

Maintains a registry of active WebSocket connections. On leaderboard change, pushes the updated Top 10 snapshot to all subscribed clients. In a multi-node deployment, uses Redis Pub/Sub to fan out events across all server instances.

### 6. Redis (Leaderboard Cache)

Stores the current leaderboard as a **Redis Sorted Set** (`ZADD`, `ZREVRANGE`) keyed by score. This allows O(log N) score updates and O(1) Top 10 reads without hitting the database on every request.

### 7. PostgreSQL (Persistent Storage)

Source of truth for all user scores and historical records. Redis is always derived from and reconcilable with the database.

---

## API Endpoints

### `POST /api/actions/start`
> Issues an Action Token for an upcoming action.

**Auth:** Required (JWT)

**Request Body:** None required (user identity comes from JWT)

**Response `200 OK`:**
```json
{
  "actionToken": "a1b2c3d4-e5f6-...",
  "expiresIn": 300
}
```

**Notes:**
- Token TTL is 5 minutes (configurable). If the action is not completed within this window, the token expires and the completion call will be rejected.
- Rate-limited per user: max 10 concurrent outstanding tokens.

---

### `POST /api/scores/update`
> Records a completed action and updates the user's score.

**Auth:** Required (JWT)

**Request Body:**
```json
{
  "actionToken": "a1b2c3d4-e5f6-...",
  "actionType": "task_complete"
}
```

**Response `200 OK`:**
```json
{
  "userId": "user_123",
  "newScore": 1540,
  "scoreDelta": 10,
  "rank": 3
}
```

**Response `401 Unauthorized`:** Invalid or missing JWT

**Response `403 Forbidden`:** Invalid, expired, or already-used Action Token

**Response `429 Too Many Requests`:** Rate limit exceeded

---

### `GET /api/scores/leaderboard`
> Returns the current Top 10 scores.

**Auth:** Not required (public endpoint)

**Response `200 OK`:**
```json
{
  "updatedAt": "2026-03-11T10:00:00Z",
  "leaderboard": [
    { "rank": 1, "userId": "user_42",  "username": "Alice", "score": 9800 },
    { "rank": 2, "userId": "user_17",  "username": "Bob",   "score": 9450 },
    ...
  ]
}
```

**Notes:**
- Served from Redis cache. Cache TTL: 10 seconds (fallback if Pub/Sub is unavailable).

---

## WebSocket Protocol

**Endpoint:** `wss://<host>/ws/leaderboard`

**Authentication:** The client must send a valid JWT in the initial HTTP upgrade request as a query parameter or `Authorization` header.

### Server → Client Message (on leaderboard change):

```json
{
  "event": "leaderboard_update",
  "timestamp": "2026-03-11T10:00:01Z",
  "leaderboard": [
    { "rank": 1, "userId": "user_42", "username": "Alice", "score": 9810 },
    ...
  ]
}
```

### Heartbeat:
The server sends a `ping` frame every 30 seconds. Clients that do not respond with `pong` within 10 seconds are disconnected and removed from the subscriber registry.

---

## Security Model

### Threat Model & Mitigations

| Threat | Mitigation |
|---|---|
| Unauthenticated score submission | JWT required on `POST /api/scores/update`; token verified server-side |
| Replay attack (reusing a valid action token) | Action Tokens are single-use; atomically deleted from Redis on first use |
| Client-controlled score manipulation | Server derives score increment from `actionType` — client never sends a score value |
| Brute-force / flooding score endpoint | Per-user rate limiting (e.g. 20 req/min) enforced by Redis sliding window |
| Token forging | Action Tokens are cryptographically signed (HMAC-SHA256) and verified on arrival |
| Stale token abuse | Action Token TTL (5 min) enforced by Redis key expiry |
| WebSocket impersonation | WS connection requires JWT verification on upgrade handshake |
| Man-in-the-middle | All traffic over TLS (HTTPS/WSS) |

### JWT Specification
- Algorithm: `RS256` (asymmetric — private key signs, public key verifies)
- Claims: `sub` (userId), `exp`, `iat`, `jti`
- Signing key rotated every 90 days

---

## Data Models

### PostgreSQL: `user_scores`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `user_id` | UUID | FK → users.id, indexed |
| `score` | BIGINT | Cumulative total score |
| `updated_at` | TIMESTAMPTZ | Auto-updated on change |

### PostgreSQL: `score_history`

| Column | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `user_id` | UUID | FK → users.id |
| `action_type` | VARCHAR | Type of completed action |
| `delta` | INTEGER | Score points awarded |
| `created_at` | TIMESTAMPTZ | Timestamp of action |

> **Rationale for audit log:** Provides traceability for investigating suspicious score growth and supports score rollback if abuse is detected post-hoc.

### Redis Keys

| Key Pattern | Type | Purpose |
|---|---|---|
| `leaderboard:top10` | Sorted Set | Live Top 10; updated on each score change |
| `action_token:{token}` | String | Single-use token; TTL = 300s |
| `rate_limit:score:{userId}` | String | Sliding window counter |

---

## Flow Diagrams

### Score Update Flow

![Score Update Flow](ScoreUpdateFlow.png)

### WebSocket Live Update Flow

![WebSocket Live Update Flow](WebSocketLiveUpdateFlow.png)

---

## Error Handling

All error responses follow a consistent envelope:

```json
{
  "error": {
    "code": "INVALID_ACTION_TOKEN",
    "message": "The provided action token is invalid or has already been used.",
    "requestId": "req_abc123"
  }
}
```

| Code | HTTP Status | Description |
|---|---|---|
| `MISSING_AUTH_TOKEN` | 401 | No JWT provided |
| `INVALID_AUTH_TOKEN` | 401 | JWT is malformed, expired, or signature invalid |
| `INVALID_ACTION_TOKEN` | 403 | Action token missing, expired, or already consumed |
| `INVALID_ACTION_TYPE` | 400 | Unknown or unsupported actionType |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests from this user |
| `INTERNAL_ERROR` | 500 | Unexpected server error (generic, no sensitive detail exposed) |

All `500` errors must be logged internally with full context (stack trace, request ID, userId) but must **never** expose implementation details to the client.

---

## Suggested Improvements

### 1. Server-Authoritative Action Verification
Currently the server trusts that the action was legitimately completed based on the Action Token alone. A stronger approach is to have the service that controls the action (e.g., a game engine or task service) **directly notify** the Score Service via an internal event (message queue or service-to-service call) rather than relying on the client to call back. This eliminates the client from the trust chain entirely.

**Recommended pattern:** Action Service → MQ (RabbitMQ/SQS) → Score Service consumer

### 2. Score Delta Derivation via Config
The mapping of `actionType → scorePoints` should be stored in a database or config service rather than hardcoded. This allows product/game designers to adjust point values without a code deployment.

### 3. Anti-Cheat Anomaly Detection
Implement a background job that flags users whose score velocity (points per hour) exceeds a configurable threshold. Flagged accounts should be placed in a review queue rather than banned immediately to avoid false positives.

### 4. Leaderboard Pagination
The current spec defines Top 10 only. As the product scales, expose a paginated leaderboard (`/api/scores/leaderboard?page=2&limit=10`) so users can see their own position beyond the Top 10.

### 5. Idempotency on Score Update
Add idempotency key support (`Idempotency-Key` header) so that network retries from the client do not accidentally submit the same action twice. The server stores the response for each idempotency key for 24 hours.

### 6. Observability
- Emit structured logs (JSON) for every score update, including `userId`, `actionType`, `delta`, `newScore`, and `requestId`.
- Expose Prometheus metrics: `score_updates_total`, `ws_connections_active`, `leaderboard_cache_hit_ratio`.
- Add distributed tracing (OpenTelemetry) across the score update path.

### 7. Graceful WebSocket Reconnection
Document a client-side reconnection protocol with exponential backoff. On reconnect, the client should call `GET /api/scores/leaderboard` to get the current state before re-subscribing to WebSocket updates, preventing a stale UI during the reconnection window.
