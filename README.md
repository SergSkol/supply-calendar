# Supply Calendar

Stay on top of supplies. One place to plan supplies, track steps, and coordinate your team.

![Supply Calendar dashboard showing the calendar interface](public/calendar-preview.svg)

Supply records contain separate fields `title`, `product`, `country`, `status`, `quantity`,  `steps`. Supply status is `draft`, `in progress`, or `closed`.

Each step contains `date`, `title`, `comment`, `status`, `color`, `duration`. Step status is `planned`, `confirmed`, or `finished`; calendar step colors are selected from a palette and are independent of status.

Managers and administrators can add, edit, and delete supply steps from the dashboard.

Managers and administrators can create and delete supply templates from the `Templates` tab. Applying a template asks for the first step date; each later step date is calculated from the previous step date plus that step's `duration`. The new supply starts as `draft` with quantity `0`.

The dashboard calendar defaults to a 31-day range from 15 days before today through 15 days after today. Choose another start and end date to change the visible range. Managers and administrators can click a supply or step in the calendar to open its edit form.

User records contain `email`, a hashed `password`, and `role`.

Registration requires an invitation code. The active code is stored in the `invitationcodes` collection and can be viewed or changed by administrators in the `User management` tab. Codes are required for every new account.

## Notifications and Contact Us

The app uses one Formspree form endpoint for both new-user registration notifications and messages submitted through the `Contact Us` form. After a successful registration, the app sends a notification containing the new user's email. Contact Us messages include the sender's email and message; signed-in users have their account email filled in automatically.

To configure Formspree:

1. Create a form in the Formspree dashboard and set its notification recipient in the form's Workflow settings.
2. Set `FORMSPREE_ENDPOINT` to the form's endpoint URL, in the format `https://formspree.io/f/<form-id>`. Do not use the legacy email-based URL format.
3. Set `APP_URL` to the public base URL of the deployed app, without a trailing slash. The app uses it to set the form submission referrer; for example, `https://supply-calendar.onrender.com`.
4. Add both variables to the local `.env` file for local development and to the deployment environment (for example, Render's Environment settings) for the deployed app.

Example:

```env
FORMSPREE_ENDPOINT=https://formspree.io/f/your-form-id
APP_URL=https://your-app.example.com
```

If Formspree rejects a submission or is unavailable, the registration still succeeds. Contact Us displays an error so the sender can try again.

Signed-in users can change their password from the navigation menu. Administrators can delete other user accounts from the user management tab; deleting the current administrator account is blocked.

New accounts start with the `none` role and see only an access-pending screen. An administrator can assign `viewer`, `manager`, `admin`, or `none` from the user management tab. Users must sign out and back in after a role change.

## How to run local:

```
npm install
npm start
```

Open http://localhost:3000

`npm start` builds the React app from `public/` before starting the API server. For frontend development with hot reload, run `npm run dev` in another terminal while the API server is running.

The app includes `/register`, `/login`, and the protected `/dashboard`. 
Backend code is in `server/`; frontend source files are in `public/`.

## Start working:

To bootstrap the first administrator, create the initial invitation code in MongoDB Compass or Atlas by inserting `{ "_id": "registration", "code": "YourTicket2026" }` into the `invitationcodes` collection. Register with that code, then change the new user's `role` to `admin` directly in the database. The administrator can then view and change the invitation code in the `User management` tab, and promote later users from the admin panel.

## Deployed

https://supply-calendar.onrender.com/

