# Supply Calendar

- 'Supply' with product name: add new, delete;
- 'Steps' with date: add new;

## How to run local:

npm install
npm start

Open http://localhost:3000

`npm start` builds the React app from `public/` before starting the API server. For frontend development with hot reload, run `npm run dev` in another terminal while the API server is running.

The app includes `/register`, `/login`, `/verify-email/:token`, and the protected `/dashboard`. Accounts start with the `viewer` role. An administrator can manage user roles from the dashboard.

Backend code is in `server/`; frontend source files are in `public/`.

## Get all supplies:

http://localhost:3000/api/supply

## Deployed

https://supply-calendar.onrender.com/

## Get all supplies:

https://supply-calendar.onrender.com/api/supply
