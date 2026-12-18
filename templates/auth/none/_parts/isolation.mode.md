## Data of their own

Nobody signs in and nothing a visitor does is stored, so a test needs no visitor of its own. Before the tests start, `e2e/support/global-setup.ts` loads the example content into `app_test` with `seedCatalog()`; it updates rows that exist and adds the others, so every run starts from the same content. Tests read that content and never change it: `e2e/catalog.spec.ts` checks that every write is refused.

If you add a route that writes, each test that writes must use values no other test uses, and check only its own rows.

## What `pnpm evidence` shows

1. `01-catalogue.png`: the catalogue in English.
2. `02-switched-language.png`: the same page after switching to Portuguese.

The trace holds the pages and requests of that flow. The only cookie is the one that remembers the language.
