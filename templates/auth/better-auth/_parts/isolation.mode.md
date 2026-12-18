## An account of their own

Each test signs up a new person, so it starts with an account that owns nothing, whatever earlier runs left in `app_test`. The helpers are in `e2e/support/visitor.ts`:

- `newPerson()`: a name, a random `@example.com` email and a password. Never use a fixed email: the second run would find it taken.
- `createAccount(page.request)`: signs up through the API; the page is signed in afterwards. `openList()` does that and opens the list.
- `newMember(browser)`: a second browser with its own account. `newVisitor(browser)`: a second browser nobody is signed in to. `registerPerson(browser)`: an account that is signed in nowhere. Close the contexts you open.
- `actAsNewVisitor(page)`: call it before signing in or up through the page. Better Auth limits sign-in attempts per client address, read from `X-Forwarded-For`, and all the tests run on one machine; each helper gives its browser an address of its own, so tests never use up each other's attempts.

## What `pnpm evidence` shows

1. `01-sign-up.png`: the sign-up form, filled in.
2. `02-signed-in.png`: the new account's empty list.
3. `03-item-added.png`: the list with an item added.
4. `04-signed-out.png`: the sign-in page after signing out.
5. `05-signed-in-again.png`: the same item, after signing in again.

The account is a throwaway one with a random `@example.com` address, created for the run in `app_test`. Its email shows in the screenshots, and the trace contains its password as typed and its session cookie. They are worthless outside that database; no other personal data is recorded.
