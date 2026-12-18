## What it does

People create an account with a name, an email and a password. Each account has a private list: add items, mark them as done, delete them. Nobody sees another account's list.

- Signing in lasts 7 days from the last visit. Signing out ends it at once, on every request.
- There is no email delivery yet, so the app does not verify email addresses and cannot reset a forgotten password.
- The interface is available in English and Portuguese. Visitors can switch in the header.

Accounts need two more settings than the database:

| Variable | What it is |
|---|---|
| `BETTER_AUTH_SECRET` | Signs the sign-in cookies. At least 32 characters. `pnpm setup:local` creates a local one; production needs its own (`openssl rand -base64 32`). |
| `BETTER_AUTH_URL` | The public address of the app, such as `https://app.example.com`. Required in production: without it, sign-in only works on `localhost`. |

In production the sign-in cookie is marked `Secure`, so the app needs HTTPS (or `localhost`).
