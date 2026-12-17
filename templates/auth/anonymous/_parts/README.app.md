## What it does

Each visitor gets a private list: add items, mark them as done, delete them. No account is needed. The list is tied to a cookie in the visitor's browser, so another browser starts with an empty list.

- A session starts the first time a visitor adds an item, and lasts 30 days from its last use.
- `pnpm db:prune` deletes expired sessions and their items. Schedule it where you host the app.
- The interface is available in English and Portuguese. Visitors can switch in the header.

The session cookie is marked `Secure` in production, so a production build needs HTTPS (or `localhost`) for the list to be remembered.
