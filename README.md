# Pairly

Pairly is a greenfield dating-product starter organized as a microservices-ready monorepo. The runnable code in this first increment is the identity API and Angular client foundation; the other bounded contexts are defined below and in `docs/architecture.md` so they can be extracted without coupling their data stores.

## What is implemented

- Java 21 / Spring Boot 3 API: registration/login/JWT, profile management, swipe/mutual-match flow, and chat history with match-authorized real-time WebSocket delivery.
- Angular 20 feature-based client with Material, NgRx, RxJS, and an auth HTTP interceptor.
- PostgreSQL, Redis, Kafka, and Mailpit local infrastructure in Docker Compose.
- OpenAPI, architecture/ER/sequence diagrams, Kubernetes baseline, and CI workflow.

Discovery ranking, media storage/moderation, WebRTC signaling, billing, moderation, OTP/account verification, and AI scoring are **bounded-context contracts and deployment placeholders**, not completed product features. The identity/profile/matching/chat modules currently run in one deployable API; the documented service boundaries are the extraction plan, not already deployed microservices. Chat is available only after mutual likes create an active match. See `docs/architecture.md` and `docs/api-contracts.md`. Do not deploy the placeholders as production services.

## Run locally

Prerequisites: JDK 21, Maven 3.9+, Node.js 22+, npm, and Docker Compose.

1. Local PostgreSQL settings are in `backend/identity-service/src/main/resources/application.properties`: database `datingApp`, username `postgres`, password `root`. Docker Compose uses its own local database user, `pairly`.
2. Start dependencies: `docker compose up -d postgres redis kafka mailpit`.
3. Run the API from IntelliJ. For Compose, make `JWT_SECRET` available to the Compose process before running `docker compose --profile app up --build identity-service`.
4. Run the client: `cd frontend; npm install; npm start`.
5. API health: `http://localhost:8080/actuator/health`; Swagger UI: `http://localhost:8080/swagger-ui.html`.

The API configuration is in `backend/identity-service/src/main/resources/application.properties`. Its JWT signing key is set directly for local development; do not commit or deploy that key. Production deployments should override it with a Base64-encoded random key of at least 256 bits through external configuration or a secret manager. `ddl-auto=validate` is deliberate: schema changes belong in Flyway migrations. The schema migrations are applied automatically at startup. The `root` database password is only a local development default; do not use it outside local development. Use external configuration or a secret manager for database credentials in deployed environments.

## Repository map

```text
backend/identity-service   Identity HTTP API and persistence
frontend/                  Angular 20 single-page application
deploy/k8s/                Kubernetes baseline (secrets are external)
docs/                      Architecture, diagrams, and API contracts
```

## Security and operations

Use TLS at the ingress, managed secrets, private media storage, malware scanning, rate limits, email/SMS provider integration, audit retention, backups, and a production-grade Kafka/Redis/PostgreSQL deployment before launch. The local Compose file is for development only. Registration/login are rate-limited at the edge in production; the API currently enforces request validation and password policy but does not yet include OTP or refresh-token flows.

"# Project_Dating_app" 
