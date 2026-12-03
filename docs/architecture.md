# Pairly system architecture

## Context and service boundaries

The public entry point is an API gateway / ingress. Each service owns its schema and publishes versioned domain events through Kafka; services do not read another service's tables. Use an outbox relay for database-to-Kafka consistency, idempotent consumers, schema compatibility checks, and dead-letter topics. The current runnable API includes identity, profile, matching, and match-authorized chat modules in one deployable and one development database. The other services below are target boundaries, not implemented deployables; split database ownership and deployables before claiming a microservices rollout.

| Service | Owns | Primary storage | Main interfaces |
|---|---|---|---|
| Edge gateway | TLS termination, routing, quotas, WAF | None | REST, WebSocket upgrade |
| Identity | Credentials, account state, verification challenges, JWT/session lifecycle | PostgreSQL | REST; `identity.*` events |
| Profile | Prompts, preferences, visibility, profile edits | PostgreSQL + Redis read cache | REST; `profile.*` events |
| Media | Upload authorization, image/video processing, moderation, CDN metadata | Object storage + PostgreSQL | Signed upload URLs; `media.*` events |
| Discovery | Geo-filtered eligible candidate ranking | PostgreSQL/PostGIS + Redis | REST; `discovery.*` events |
| Matching | Swipe idempotency, mutual-like state, match lifecycle | PostgreSQL | REST; `match.*` events |
| Chat | Match-scoped message history and delivery | PostgreSQL | REST + authenticated STOMP/WebSocket |
| Notification | Push/email/in-app delivery and retries | PostgreSQL + provider adapters | Kafka consumers; REST |
| Calling | Ephemeral call authorization and WebRTC signaling | Redis TTL + TURN/SFU provider | WebSocket signaling |
| Compatibility | Versioned feature extraction and ranking score | Feature store / PostgreSQL | Async scoring; `compatibility.*` |
| Billing | Plans, entitlements, provider webhooks | PostgreSQL | REST + signed webhook |
| Trust & Safety | Reports, blocks, verification review, admin actions | PostgreSQL + audit store | REST; privileged admin APIs |

Services are independently deployable and scale according to load. Start with a modular codebase where there is not yet a real team/scale need to operate separate services; extract these boundaries without sharing database tables. Do not treat Kafka as a synchronous request path. Use REST for user-facing commands and queries, events for cross-service reactions.

## Backend folder structure

```text
backend/
  pom.xml
  identity-service/
    pom.xml
    src/main/java/com/pairly/identity/
      auth/       AuthController, AuthService, TokenService, request/response DTOs
      config/     Spring Security and application wiring
      user/       UserAccount aggregate and repository
      profile/    Profile aggregate and API
      matching/   Swipe and mutual-match flows
      chat/       Match-scoped message history and delivery
    src/main/resources/
      application.properties
      db/migration/
    src/test/java/...
  profile-service/       (future deployable)
  matching-service/      (future deployable)
  chat/                  Match-scoped messages in identity-service
  chat-service/          (future extraction)
```

For each service, organize by bounded context: `domain` (aggregates/value objects/domain events), `application` (commands/queries/ports), `adapters/in` (REST/WebSocket/Kafka), `adapters/out` (JPA/Kafka/Redis/provider), and `config`. Keep framework annotations in adapters/infrastructure where practical; do not make controllers call repositories directly.

## Angular feature architecture

```text
frontend/src/app/
  core/                 HTTP interceptors, shared auth models
  shared/               reusable controls and layout (add as needed)
  features/
    auth/               pages, state/actions/effects/selectors
    profile/            profile editor and photo management
    discovery/          candidate cards and swipe actions
    matches/             match list
    chat/                conversation list, messages, socket client
    calls/               WebRTC call coordinator
    subscriptions/       plan/entitlement UX
    safety/              report/block flows
    admin/               lazy-loaded role-protected views
```

Route-level lazy loading and feature-local NgRx state are the intended pattern as features are added. The starter currently has the auth feature only. Access tokens are held in memory; no browser persistent storage. For durable browser sessions, prefer a BFF with Secure, HttpOnly, SameSite cookies and CSRF protections rather than localStorage JWTs.

## Persistence model and ER diagram

Identifiers are UUIDs; UTC timestamps use `timestamptz`. Each service owns its tables in the target design. This conceptual model describes the full product; `user_accounts`, `user_profiles`, `swipes`, and `matches` are currently migrated together as a starter boundary. Store coordinates with PostGIS and reduce precision in responses. Keep original photo objects private and deliver via short-lived signed URLs.

```mermaid
erDiagram
  USER_ACCOUNT ||--o| PROFILE : owns
  USER_ACCOUNT ||--o{ AUTH_CHALLENGE : verifies
  USER_ACCOUNT ||--o{ REFRESH_TOKEN : authenticates
  PROFILE ||--o{ PROFILE_PHOTO : displays
  PROFILE ||--o{ SWIPE : receives_or_sends
  USER_ACCOUNT ||--o{ SWIPE : makes
  MATCH ||--o{ MESSAGE : contains
  USER_ACCOUNT ||--o{ MESSAGE : sends
  USER_ACCOUNT ||--o{ FRIEND_REQUEST : sends_or_receives
  USER_ACCOUNT ||--o{ USER_BLOCK : blocks
  USER_ACCOUNT ||--o{ USER_REPORT : submits
  USER_ACCOUNT ||--o{ SUBSCRIPTION : purchases
  USER_ACCOUNT ||--o{ VERIFICATION_CASE : requests
  USER_ACCOUNT ||--o{ NOTIFICATION : receives
  USER_ACCOUNT {
    uuid id PK
    string email UK
    string password_hash
    string status
    datetime created_at
  }
  PROFILE {
    uuid user_id PK
    string display_name
    date birth_date
    string bio
    geography location
    jsonb preferences
    int version
  }
  PROFILE_PHOTO {
    uuid id PK
    uuid user_id FK
    string object_key
    int display_order
    string moderation_status
  }
  SWIPE {
    uuid id PK
    uuid actor_id FK
    uuid target_id FK
    string direction
    datetime created_at
  }
  MATCH {
    uuid id PK
    uuid low_user_id
    uuid high_user_id
    string status
    datetime created_at
  }
  FRIEND_REQUEST {
    uuid id PK
    uuid requester_id FK
    uuid recipient_id FK
    string status
    datetime created_at
    datetime updated_at
  }
  MESSAGE {
    uuid id PK
    uuid match_id FK
    uuid sender_id
    string body
    datetime created_at
    datetime read_at
  }
  USER_BLOCK {
    uuid blocker_id PK
    uuid blocked_id PK
    datetime created_at
  }
  USER_REPORT {
    uuid id PK
    uuid reporter_id
    uuid subject_id
    string reason
    string status
  }
  SUBSCRIPTION {
    uuid id PK
    uuid user_id
    string plan
    string provider_reference
    datetime expires_at
  }
  AUTH_CHALLENGE {
    uuid id PK
    uuid user_id
    string purpose
    string secret_hash
    datetime expires_at
    datetime consumed_at
  }
  REFRESH_TOKEN {
    uuid id PK
    uuid user_id FK
    string token_hash UK
    datetime expires_at
    datetime revoked_at
    datetime created_at
  }
  VERIFICATION_CASE {
    uuid id PK
    uuid user_id
    string state
    string provider_reference
  }
  NOTIFICATION {
    uuid id PK
    uuid user_id
    string type
    jsonb payload
    datetime created_at
  }
```

Important constraints: unique normalized account email; one active swipe per `(actor_id,target_id)` with an upsert/idempotency policy; unique canonical `(least_user_id,greatest_user_id)` match pair; one pending friend request per unordered user pair; unique directed block pair; no self-requests, self-swipes, self-blocks, or messages outside an active match. Enforce these in both domain validation and database constraints. Avoid storing precise location history or verification evidence longer than needed.

## Sequence diagrams

Registration and verification (email/SMS provider not implemented yet):

```mermaid
sequenceDiagram
  participant C as Angular client
  participant I as Identity API
  participant DB as Identity PostgreSQL
  participant N as Notification provider
  C->>I: POST /auth/register
  I->>I: validate; normalize email; hash password
  I->>DB: create PENDING account + hashed, expiring challenge
  I->>N: enqueue verification delivery (outbox)
  I-->>C: 202 Accepted (no challenge secret)
  C->>I: POST /auth/otp/verify
  I->>DB: atomically consume unexpired challenge, activate account
  I-->>C: short-lived access token
```

Login (implemented token response):

```mermaid
sequenceDiagram
  participant C as Angular client
  participant I as Identity API
  participant DB as PostgreSQL
  C->>I: POST /api/v1/auth/login (email, password)
  I->>DB: find account by normalized email
  I->>I: verify BCrypt password; sign short-lived JWT
  I-->>C: accessToken, expiry, user (no password data)
  C->>I: GET /api/v1/users/me (Bearer JWT)
  I->>I: verify signature, issuer, expiry; load account
  I-->>C: safe user DTO
```

Request approval and chat flow (implemented):

```mermaid
sequenceDiagram
  participant C as Client
  participant M as Matching
  participant DB as Match DB
  participant WS as Authenticated WebSocket
  C->>M: POST /api/v1/friend-requests (recipient)
  M->>DB: lock accounts; validate no block; persist PENDING
  M-->>C: 201 pending request
  C->>M: POST /friend-requests/{id}/accept
  M->>DB: verify recipient; accept; create canonical Match
  M-->>C: active match summary
  C->>WS: CONNECT with Bearer JWT
  WS->>DB: verify user and active match membership
  C->>WS: SUBSCRIBE /topic/matches/{matchId}
  C->>M: POST /api/v1/matches/{matchId}/messages
  M->>DB: validate active match; persist message
  M-->>WS: broadcast persisted message
  WS-->>C: deliver to authorized match subscribers
```

## Security and production controls

- Passwords use BCrypt; enforce breached-password checks, email verification, login throttling, credential-stuffing protection, and account recovery before launch.
- Access JWT is HS256, 15-minute default, issuer-constrained and signature validated. Use a managed secret and rotate keys via `kid`/overlap; add refresh-token rotation and revocation before a persistent production session.
- Generic login failure avoids account enumeration. Never log passwords, tokens, OTP values, private message content, exact location, or identity documents.
- Use request size limits, CORS allowlists, CSRF-safe cookie design when applicable, API quotas, abuse detection, and privileged-action audit trails.
- Encrypt sensitive data in transit/at rest; isolate service identities and Kafka ACLs. Define retention/deletion workflows for user data and backups.
- Add OpenTelemetry traces/metrics/logs with correlation IDs and redaction, SLO alerts, readiness/liveness, disaster recovery exercises, and tested schema migration rollback strategy.

## Operations, reliability, and testing strategy

At-least-once Kafka delivery requires idempotent handlers. Use transactional outbox and inbox/deduplication keys; define per-event schemas and DLQ replay runbooks. Redis is ephemeral cache/presence/rate-limit state only; correctness-critical data stays durable. Current online presence is tracked per connected WebSocket session in memory, so it is single-instance and resets on restart; use Redis TTL heartbeats for multi-instance production presence. Cache keys include versioned profile identifiers and bounded TTL; invalidate by events. The current STOMP simple broker is in-memory and suitable only for a single API instance; production horizontal WebSocket fan-out needs a broker relay or managed messaging service. Use TURN for calls and never trust client-provided match authorization.

Identity/profile/matching have focused unit and API integration tests using H2. Add Testcontainers PostgreSQL integration tests for production migration/locking behavior, API tests for 400/401/409 and token validation, contract tests for events, and browser E2E tests for signup/login. Kafka/Redis and provider adapters need containerized integration tests before those features are deployed. Do not claim H2 tests verify production database locking or mock-based tests verify infrastructure behavior.
