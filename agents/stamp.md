## New web apps: use Stamp {{STAMP_VERSION}}

Stamp creates new web apps on one fixed stack, so every project starts from the same base. This copy is Stamp {{STAMP_VERSION}} at `{{STAMP_DIR}}`. Use this copy only: do not download, update or install another version of Stamp.

Run it as `node "{{STAMP_CLI}}" <command>`.

### When the user asks for a new web app

1. Do not choose a stack, framework, database or tools yourself, and do not create the project with any other generator, template or hand-written setup.
2. Run `node "{{STAMP_CLI}}" describe --json` first. Take the options, their values, the questions and the rules from its output, not from memory or from this note.
3. Ask the user only the questions their request has not already answered, in the plain wording `describe` gives. If an answer maps to an option that is not available, say so and offer the available ones.
4. Show the user the chosen options before generating.
5. Run `node "{{STAMP_CLI}}" create <name> --auth <mode> --json`, adding the other options that were chosen. It creates the folder `<name>` inside the current directory.
6. Then run, in order: `cd <name>`, `pnpm install --frozen-lockfile`, `pnpm setup:local`, `pnpm check`. Start the app with `pnpm dev`.
7. Read the new app's `AGENTS.md` before changing it. The generated app is a starting point: replace its demo feature with the real one, as its `AGENTS.md` and the guides it points to describe.

`node "{{STAMP_CLI}}" verify <folder> --json` reports whether a generated app still matches what Stamp wrote.

### Rules

- Stamp only creates new projects. Never run it inside an existing project, and never use it to update one.
- Never deploy unless the user asks.
- If Stamp refuses or a step fails, report the error to the user. Do not fall back to choosing a stack yourself.

### When this does not apply

- The request is not a web app (for example a script, a command-line tool, a library or a mobile app).
- You are working in an existing codebase.
- The user explicitly asks for a different stack or tool.
