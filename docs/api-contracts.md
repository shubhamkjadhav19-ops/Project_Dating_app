# API contracts

All paths are versioned under `/api/v1`. JSON uses camelCase. All times are UTC ISO-8601. Protected routes use `Authorization: Bearer <access-token>`. The implemented contracts are marked **implemented**; other routes are target interfaces, not backed by code yet. Gateway applies user/IP quotas and request IDs.

## Identity (implemented)

`POST /auth/register` — `201 Created`; body `{ "email": "sam@example.com", "password": "a-long-passphrase" }`. Email is case-insensitively normalized; password length is 12–72 characters and no more than 72 UTF-8 bytes (BCrypt's input limit). Duplicate email returns `409`. Current starter account is active immediately; OTP verification is a stated gap.

`POST /auth/login` — `200 OK`; body `{ "email": "sam@example.com", "password": "..." }`. Invalid credentials return generic `401`.

Successful registration and login also set a rotating, opaque refresh token in an `HttpOnly`, `SameSite=Lax` cookie scoped to `/api/v1/auth`. The frontend keeps the short-lived access JWT in memory only and calls `POST /auth/refresh` during startup to restore the session. `POST /auth/logout` revokes the cookie-backed refresh session and expires the cookie. Production must serve HTTPS so the refresh cookie is marked `Secure`.

Successful token body:

```json
{
  "accessToken": "<signed-jwt>",
  "tokenType": "Bearer",
  "expiresAt": "2026-01-01T00:15:00Z",
  "user": {
    "id": "64e8aa58-c118-4c12-8d44-7c8f2290d5f9",
    "email": "sam@example.com",
    "status": "ACTIVE",
    "createdAt": "2026-01-01T00:00:00Z"
  }
}
```

`GET /users/me` — `200 OK` with the safe user object; requires JWT. `400` for invalid input, `401` for missing/invalid token, `409` duplicate registration. A future API should use a stable `application/problem+json` error envelope.

`PUT /profiles/me` — `200 OK`; creates or updates the authenticated user's profile. Body: `{ "displayName":"Sam", "birthDate":"1995-03-20", "bio":"...", "gender":"WOMAN", "interestedIn":"MAN" }`. Age must be at least 18. `GET /profiles/me` — `200 OK`, or `404` if no profile exists.

`POST /swipes` — `201 Created`; body `{ "targetUserId":"<uuid>", "direction":"LIKE"|"PASS" }`. Repeating the same direction is idempotent; changing a recorded swipe currently returns `409`. A `LIKE` creates a pending friend request and returns its `friendRequestId`; it does not create a match. `GET /matches?limit=20` — `200 OK`, capped at 50; returns only accepted, active matches, including the other participant's online status.

`GET /people?limit=20` returns available profiles. `POST /friend-requests` with `{ "recipientUserId":"<uuid>" }` sends a request. `GET /friend-requests/incoming` and `/friend-requests/outgoing` list pending requests. Only the recipient can `POST /friend-requests/{requestId}/accept` or `/reject`. Acceptance creates an active match and enables chat; rejection does not. Repeated pending requests for the same pair are idempotent. Blocks and active matches prevent new requests.

`POST /users/me/blocks/{userId}` blocks the other user, ends any active match, disables chat, rejects pending requests, and hides both profiles from each other's matches/people lists. `DELETE /users/me/blocks/{userId}` removes the block; a match is not restored.

`GET /matches/{matchId}/messages?before=&limit=50` — returns the latest messages (oldest first), capped at 100. `POST /matches/{matchId}/messages` with `{ "body":"Hello!" }` stores a message and broadcasts it to the match's live chat subscribers. Both routes require an active match and reject non-participants with `403`. Messages are limited to 2,000 characters.

`POST /matches/{matchId}/messages/read` marks messages from the other participant as read and broadcasts a read receipt. Message history includes `readAt`; only the sender sees whether a message has been seen.

Real-time chat and presence use STOMP over WebSocket at `/ws`. Send a STOMP `CONNECT` frame with native header `Authorization: Bearer <access-token>`, then `SUBSCRIBE` to `/topic/matches/{matchId}` for chat, `/topic/matches/{matchId}/receipts` for read receipts, or `/topic/presence` for online-state updates. The server verifies the JWT at connect time and verifies active match membership for chat and receipt subscriptions. Presence updates contain `{ "userId":"<uuid>", "online":true|false }`. Send messages through the authenticated REST endpoint so that validation and persistence complete before broadcast.

## Target contracts (planned, not implemented)

| Method and route | Auth | Purpose |
|---|---|---|
| `POST /auth/otp/verify` | Challenge context | Verify one-time code and activate account |
| `POST /media/uploads` | User | Request scoped presigned upload; async moderation |
| `GET /discovery/candidates?cursor=&limit=` | User | Get filtered/ranked candidate page |
| `POST /reports` | User | Submit a trust-and-safety report |
| `POST /subscriptions/checkout` | User | Create provider checkout; server validates entitlements |
| `POST /webhooks/billing/{provider}` | Provider signature | Idempotent signed billing webhook |
| `POST /calls` / WebSocket `/calls/{id}/signal` | Match participant | Short-lived call authorization and SDP/ICE relay |
| `/admin/**` | Admin role + MFA | Moderation tools, audited and least privilege |

Pagination is cursor-based. Commands that may be retried accept an idempotency key. Never expose raw object-storage keys, precise coordinates, internal risk scores, provider secrets, or another user's private fields.

## Kafka event envelopes (target)

Use CloudEvents-style metadata: `{specversion,id,type,source,subject,time,datacontenttype,data}`. Examples:

- `identity.account-registered.v1`: `{userId,emailVerified:false}`
- `profile.profile-published.v1`: `{userId,profileVersion}`
- `match.match-created.v1`: `{matchId,participantIds:[...],createdAt}`
- `chat.message-sent.v1`: `{messageId,conversationId,senderId,createdAt}` (no message body)
- `trustsafety.user-blocked.v1`: `{blockerId,blockedId}`
- `billing.entitlement-changed.v1`: `{userId,entitlement,active,expiresAt}`

Do not include secrets or unnecessary PII in event payloads. Version schemas compatibly; publish only after outbox commit.

## Redis key conventions (target)

`profile:v{n}:{userId}` (short TTL cache), `presence:{userId}` (heartbeat TTL), `call:{callId}` (short-lived call state), and `rate:{subject}:{route}` (atomic rate counter). Never treat cached profile, presence, or rate values as the source of truth for authorization or payment.
