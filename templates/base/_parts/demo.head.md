# Replace the demo

The app ships one small demo feature, so that every layer has a working example to copy: a table, a migration, data access, an API route, a page, text in both languages, unit tests, browser tests and the flow of `pnpm evidence`. The next step is to replace it with the feature the user asked for.

Build the new feature next to the demo, then delete the demo, in the order below. The demo files stay in place until the new ones work, so you can copy their patterns, and `pnpm check` keeps passing between steps. Use one name for the new feature everywhere; it is written `<feature>` below (for example `notes`).
