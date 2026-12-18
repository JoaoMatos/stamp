## A visitor of their own

Playwright gives each test a new browser context with no cookies, so each test's `page` is a new visitor: no session, nothing owned, an empty list, whatever earlier runs left in `app_test`. `openList()` in `e2e/support/visitor.ts` opens the list as that visitor.

- A second visitor in the same test: `browser.newContext()`, closed at the end of the test. For API calls from a context without a page, send the `Origin` header a real page would, as `newVisitor()` in `e2e/identity.spec.ts` does; otherwise writes are refused with `403`.
- Never share a visitor between tests, and never look for rows by a fixed title across the whole table: another test, or an earlier run, may have the same title under another session.

## What `pnpm evidence` shows

1. `01-empty-list.png`: a new visitor's empty list.
2. `02-item-added.png`: the list with an item added.
3. `03-after-reload.png`: the item is still there after reloading the page.
4. `04-switched-language.png`: the same list after switching to Portuguese.

The visitor is a throwaway one, created for the run in `app_test`. The trace contains its session cookie, which is worthless outside that database, and the item's title; no other personal data.
