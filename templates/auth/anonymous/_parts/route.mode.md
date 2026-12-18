## Whose data is it

Each visitor has a session, tied to a cookie, and owns the rows created under it. The only source of an owner is `lib/identity`; never take one from the body, the URL or a header.

- **Reads**: `const owner = await getOwner();`. It is `null` for a visitor who has never written: answer as if they own nothing, as `GET /api/items` does with an empty list.
- **Writes**: validate the body first, then `const owner = await getOrCreateOwner();`. It starts a session on the first write and sets the cookie, which only a Route Handler can do. Validating first means an invalid request never starts a session.
- Pass the `OwnerId` to every repository function and filter by it. A row that belongs to someone else is answered exactly like a missing one: `problem("not_found", 404)`. See `app/api/items/[id]/route.ts`.
- A page calls `getOwner()` inside its `<Suspense>` boundary, as `Items` does in `app/[lang]/page.tsx`. Reading the cookie also keeps the page from running while building.
- In the browser tests, each test's `page` is a new visitor with no session; `browser.newContext()` makes a second one. Add a case to `e2e/identity.spec.ts` for every new route that reads or writes owned data: another visitor gets `404` and changes nothing.
