## Finish

1. **Evidence.** Rewrite `e2e/evidence/flow.ts` so that `pnpm evidence` walks the main flow of the new feature. Keep one `capture("<step>")` per step that the user would want to see.
2. **Feature map.** Rewrite the "Features" section of `AGENTS.md`: one row per feature with its route, code and tests. Rewrite "What it does" in `README.md`.
3. **The other guides.** The guides in `docs/` use the demo as their example. Point them at the new feature's files.
4. **Check**, and fix anything that fails:

   ```bash
   pnpm check
   pnpm test:e2e
   pnpm evidence
   ```
