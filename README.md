# Supply Calendar

Structure:
- Parent object 'Supply':
[] title
- Child object 'Steps': 
[] date

## How to run local:

'''
npm install
npm start
'''

Open http://localhost:3000

`npm start` builds the React app from `public/` before starting the API server. For frontend development with hot reload, run `npm run dev` in another terminal while the API server is running.

The app includes `/register`, `/login`, `/verify-email/:token`, and the protected `/dashboard`. Accounts start with the `viewer` role. An administrator can manage user roles from the dashboard.

For Render Free, configure email through Resend's HTTPS API: set `MAIL_PROVIDER=resend`, `RESEND_API_KEY`, and `RESEND_FROM` in the Render service environment. SMTP ports are blocked on Render Free; Ethereal is for local testing only.

Backend code is in `server/`; frontend source files are in `public/`.

## Start working:

Since everyone is assigned the 'viewer' role upon registration, after your initial registration, change the 'role' field for your account to 'admin' directly in the database (using MongoDB Compass or Atlas) to gain access to the admin panel.

## Deployed

https://supply-calendar.onrender.com/

