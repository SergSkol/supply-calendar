# Project guidance

## Stack

- Backend: Node.js (16+) with Express and Mongoose for MongoDB.
- Frontend: plain browser JavaScript, HTML, and CSS. Keep client code in modern JavaScript (ES6+) without adding a frontend framework unless the project direction changes.
- Use npm scripts from the repository root. The backend entry point is `server/server.js`; backend routes and models are under `server/`.

## JavaScript and errors

- Write clean, readable JavaScript using ES6+ syntax and the existing project conventions.
- Handle operations that can fail with `try/catch`, especially asynchronous database, filesystem, network, and mail operations. Return or pass errors to the appropriate Express error handler; do not silently swallow them.
- Keep error responses useful to clients without exposing stack traces, credentials, or other internal details.

## Secrets and configuration

- Store secret keys, credentials, and environment-specific configuration in `.env`; never hard-code them or commit real values.
- `.env` is ignored by Git. Keep `.env.example` limited to descriptive placeholders and safe example values.
- Load configuration from environment variables and validate required settings where they are used.
- Authentication uses bcryptjs password hashes, JWT signing, and Nodemailer. Use Ethereal with `MAIL_PROVIDER=ethereal` for test email, or configure SMTP credentials in `.env`.
- Render Free blocks outbound SMTP ports; use the Resend HTTPS email API with `MAIL_PROVIDER=resend`, `RESEND_API_KEY`, and a verified `RESEND_FROM` sender there.
