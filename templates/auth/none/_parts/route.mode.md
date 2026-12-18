## Who may call it

This app has no sign-in and no sessions: every page and every route is public, and the same for everyone.

- A route that only reads is safe to add. `app/api/entries/route.ts` is the example: it validates `?lang=` with `hasLocale()` and answers `400 invalid_input` otherwise.
- A route that writes is open to anyone on the internet. Do not add one without deciding, with the user, who is allowed to call it and how the app will know. Export only the methods a route needs: Next.js answers the others with `405`.
- A page that reads the database calls `await connection()` before the query, as `Entries` does in `app/[lang]/page.tsx`.
- In the browser tests, a test needs no visitor of its own: nothing it does is stored. Check reads against the content that `e2e/support/global-setup.ts` loads, as `e2e/catalog.spec.ts` does.
