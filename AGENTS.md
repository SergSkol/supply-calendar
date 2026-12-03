# Project guidance

## Stack

- Backend: Node.js (16+) with Express and Mongoose for MongoDB.
- Frontend: React with JSX, Vite, and CSS. Keep client code in modern JavaScript (ES6+).
- Use npm scripts from the repository root. The backend entry point is `server/server.js`; backend routes and models are under `server/`.

## JavaScript and errors

- Write clean, readable JavaScript using ES6+ syntax and the existing project conventions.
- Handle operations that can fail with `try/catch`, especially asynchronous database, filesystem, and network operations. Return or pass errors to the appropriate Express error handler; do not silently swallow them.
- Keep error responses useful to clients without exposing stack traces, credentials, or other internal details.

## Secrets and configuration

- Store secret keys, credentials, and environment-specific configuration in `.env`; never hard-code them or commit real values.
- `.env` is ignored by Git. Keep `.env.example` limited to descriptive placeholders and safe example values.
- Load configuration from environment variables and validate required settings where they are used.
- Authentication uses bcryptjs password hashes and JWT signing. New users receive the `none` role until an administrator assigns access.
