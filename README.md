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

The app includes `/register`, `/login`, and the protected `/dashboard`. New accounts start with the `none` role and see only an access-pending screen. An administrator can assign `viewer`, `manager`, `admin`, or `none` from the user management tab. Users must sign out and back in after a role change.

Backend code is in `server/`; frontend source files are in `public/`.

## Start working:

To bootstrap the first administrator, register an account and change its `role` to `admin` directly in the database (using MongoDB Compass or Atlas). Later users can be promoted from the admin panel.

## Deployed

https://supply-calendar.onrender.com/

