## No leftovers

Search for what is left of the demo. Run it from the app's folder; it must print nothing:

```bash
grep -rnIE 'ItemList|item-list|openList|New item|`items`|[a-z]Items?\b|[Ii]tems?(Schema|Messages|Error|Result|Id)\b|lib/items|api/items|"items"|\bitems[.,)]' . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.next --exclude-dir=drizzle --exclude-dir=test-results --exclude-dir=playwright-report --exclude=pnpm-lock.yaml --exclude=stamp.json --exclude=replace-the-demo.md
```

The migrations in `drizzle/` are left out on purpose: they keep creating and dropping `items`, because an applied migration is never edited. `stamp.json` is the record of what was generated.
