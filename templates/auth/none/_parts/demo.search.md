## No leftovers

Search for what is left of the demo. Run it from the app's folder; it must print nothing:

```bash
grep -rnIE '[Cc]atalog|[Ee]ntr(y|ies)[A-Z]|[a-z]Entr(y|ies)\b|\bEntry\b|"entries"|api/entries|\bentries[.,)]|[Ss]eed' . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.next --exclude-dir=drizzle --exclude-dir=test-results --exclude-dir=playwright-report --exclude=pnpm-lock.yaml --exclude=stamp.json --exclude=replace-the-demo.md
```

The migrations in `drizzle/` are left out on purpose: they keep creating and dropping `entries`, because an applied migration is never edited. `stamp.json` is the record of what was generated. If you kept `pnpm db:seed` for your own content, the matches for `seed` in its files and in the "Example content" section of `docs/deploy/README.md` are expected.
