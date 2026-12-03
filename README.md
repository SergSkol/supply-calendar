# Supply Calendar

Supply records contain separate `title` and `product` fields, plus `country`, `status`, `quantity`, and `steps`. Supply status is `draft`, `in progress`, or `closed`.

Each step contains `date`, `title`, `comment`, `status`, `color`, and `duration`. Template steps also store a comment. Step status is `planned`, `confirmed`, or `finished`; calendar step colors are selected from a palette and are independent of status.

Managers and administrators can add, edit, and delete supply steps from the dashboard.

Managers and administrators can create and delete supply templates from the `Templates` tab. Applying a template asks for the first step date; each later step date is calculated from the previous step date plus that step's `duration`. The new supply starts as `draft` with quantity `0`.

The dashboard calendar defaults to a 30-day range starting today. Choose another start and end date to change the visible range; the fixed supply columns use 20% of the viewport width. Managers and administrators can click a supply or step in the calendar to open its existing edit form.

User records contain `email`, a hashed `password`, and `role`.

## How to run local:

```
npm install
npm start
```

Open http://localhost:3000

`npm start` builds the React app from `public/` before starting the API server. For frontend development with hot reload, run `npm run dev` in another terminal while the API server is running.

The app includes `/register`, `/login`, and the protected `/dashboard`. New accounts start with the `none` role and see only an access-pending screen. An administrator can assign `viewer`, `manager`, `admin`, or `none` from the user management tab. Users must sign out and back in after a role change.

Legacy date-only steps are migrated on startup; existing supply titles are kept unchanged and are not copied into `product`.

Signed-in users can change their password from the navigation menu. Administrators can delete other user accounts from the user management tab; deleting the current administrator account is blocked.

Backend code is in `server/`; frontend source files are in `public/`.

## Start working:

To bootstrap the first administrator, register an account and change its `role` to `admin` directly in the database (using MongoDB Compass or Atlas). Later users can be promoted from the admin panel.

## Deployed

https://supply-calendar.onrender.com/

