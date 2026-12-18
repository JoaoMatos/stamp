## Whose data is it

Each account owns the rows created while it is signed in. The only source of an owner is `lib/identity`; never take one from the body, the URL or a header.

- **Routes**: `const owner = await getOwner();` and `if (owner === null) return problem("unauthorized", 401);` first, in every handler that reads or writes owned data. See `app/api/items/route.ts`.
- **Pages**: `const account = await getAccount();` inside the `<Suspense>` boundary, and a redirect to `/[lang]/sign-in` when it is `null`, as `List` does in `app/[lang]/page.tsx`. Both functions check the session in the database on every call, so signing out takes effect at once.
- Pass the `OwnerId` to every repository function and filter by it. A row that belongs to someone else is answered exactly like a missing one: `problem("not_found", 404)`. See `app/api/items/[id]/route.ts`.
- Better Auth's own routes live under `/api/auth`, in `app/api/auth/[...all]/route.ts`. Do not add routes of your own under that path.
- In the browser tests, give each test an account of its own: `createAccount(page.request)` signs the page in as a new person, and `newMember(browser)` makes a second one. Add a case to `e2e/identity.spec.ts` for every new route that reads or writes owned data: another account gets `404` and changes nothing, and nobody signed in gets `401`.
