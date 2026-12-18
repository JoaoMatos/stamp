# Agent instructions

A coding agent only uses Stamp if it knows Stamp exists. This folder holds the standing instruction that tells it: for a new web app, run Stamp instead of choosing a stack.

| File | Contents |
|---|---|
| `stamp.md` | The instruction, the same for every agent. `{{STAMP_DIR}}`, `{{STAMP_CLI}}` and `{{STAMP_VERSION}}` are filled in when it is installed. |
| `../scripts/install-agents.ts` | Writes it into each agent's user-level configuration, updates it, or removes it. |

The instruction is deliberately short. It does not list Stamp's options: it tells the agent to run `describe --json` and take the options, the questions to ask and the rules from there, so it cannot go stale when the options change.

## Supported agents

Each agent reads standing instructions from a different place. All three are plain Markdown loaded into every session, in every project, so no agent needs a wrapper or a skill: the same text goes into each file.

| Agent | File the installer writes | What the agent does with it | Source |
|---|---|---|---|
| Claude Code | `~/.claude/rules/stamp.md` (or `$CLAUDE_CONFIG_DIR/rules/stamp.md`) | Loads every file in `~/.claude/rules/` without a `paths` field in every project, like `~/.claude/CLAUDE.md`. A file of its own means the installer never edits your `CLAUDE.md`. | [Claude Code memory docs](https://code.claude.com/docs/en/memory), sections "Choose where to put CLAUDE.md files" and "User-level rules". The installed 2.1.351 binary contains the `~/.claude/rules` loading messages. |
| Codex | `~/.codex/AGENTS.md` (or `$CODEX_HOME/AGENTS.md`), in a marked block | Global instructions, read before any project's `AGENTS.md`. A non-empty `AGENTS.override.md` in the same folder replaces it, so the installer refuses while one exists. The combined instructions are capped by `project_doc_max_bytes` (32 KiB by default). | [Codex AGENTS.md guide](https://learn.chatgpt.com/docs/agent-configuration/agents-md) (moved from developers.openai.com/codex/guides/agents-md). The installed 0.178.0 binary contains the `AGENTS.override.md`, `AGENTS.md` order and the 32768 default. |
| Antigravity | `~/.gemini/AGENTS.md`, in a marked block | A standalone global rule: no frontmatter, always active, in the App, the IDE and the CLI (`agy`). | [Antigravity rules](https://antigravity.google/docs/rules.md), "Global rules", and [Customization discovery](https://antigravity.google/docs/customization-discovery.md). The installed `agy` 1.5.32 changelog names `~/.gemini/GEMINI.md`, `~/.gemini/AGENTS.md` and their `~/.gemini/config/` counterparts as global rules. |

Why these and not something else:

- **A rule, not a skill.** A skill is loaded only when the agent decides the task matches it; Codex matches skills mainly by name. The point of the instruction is to stop the agent from choosing a stack on its own, so it has to be in context before the agent starts deciding. Antigravity's own docs say the same: a rule for constraints, a skill for multi-step workflows.
- **`~/.gemini/AGENTS.md`, not `~/.gemini/GEMINI.md`.** Gemini CLI reads `~/.gemini/GEMINI.md` by default ([Gemini CLI docs](https://geminicli.com/docs/cli/gemini-md/)), and both tools reading the same file means instructions meant for one reach the other ([gemini-cli#16058](https://github.com/google-gemini/gemini-cli/issues/16058), closed as not planned). `AGENTS.md` is read by Antigravity and not by Gemini CLI unless you add it to `context.fileName`.
- **Antigravity's global skills folder.** The sources disagree because the location changed between products: the current docs give `~/.gemini/config/skills/` and `~/.agents/skills/` for every Antigravity product, plus `~/.gemini/antigravity-cli/skills/` and `~/.gemini/skills/` for the CLI only. Stamp does not install a skill, so this does not affect it.

Nothing is written for Gemini CLI on its own, Cursor or other agents.

## Install

Stamp runs straight from a Git checkout: it needs Node.js 22.18 or newer and has no runtime dependencies, so there is nothing to build or install. Keep one folder per version, so a version never changes under the agents that use it:

```bash
git clone --branch v0.1.0 --depth 1 https://github.com/JoaoMatos/stamp.git ~/.stamp/v0.1.0
node ~/.stamp/v0.1.0/scripts/install-agents.ts --dry-run   # see what it would write
node ~/.stamp/v0.1.0/scripts/install-agents.ts
```

The installer writes the absolute path of the checkout it is run from and the version in its `package.json`. With no `--agent`, it installs for every agent whose configuration folder exists (`~/.claude`, `~/.codex`, `~/.gemini`) and says which it skipped. `--agent claude|codex|antigravity` (repeatable) limits it to those, and refuses if a named agent's folder does not exist.

Until a version is tagged, run the installer from a local checkout instead of cloning a tag: `node scripts/install-agents.ts`.

It can be run from any checkout, including a working copy you are editing. It then says that the checkout is not a clean copy of its version's tag, because agents will use whatever that folder contains at the moment they run it.

What it guarantees:

- It owns only the lines from `<!-- BEGIN stamp-instructions ... -->` to `<!-- END stamp-instructions -->`. Everything else in the file stays byte for byte. Do not edit inside the block: the next run replaces it.
- Running it twice changes nothing.
- It never prompts. When it refuses (markers that are not one well-formed block, a symbolic link, a Codex `AGENTS.override.md` that would hide the instruction, a checkout path that cannot be quoted safely), it explains why and writes nothing for any agent.
- Exit codes: `0` done or nothing to do, `1` internal failure, `2` invalid arguments, `3` refused.
- `--home <dir>` uses that folder as the home folder and ignores `CLAUDE_CONFIG_DIR` and `CODEX_HOME`. The tests use it, and you can use it to look at the result before touching your real configuration.

## Move to a new version

```bash
git clone --branch v0.2.0 --depth 1 https://github.com/JoaoMatos/stamp.git ~/.stamp/v0.2.0
node ~/.stamp/v0.2.0/scripts/install-agents.ts
```

The new block replaces the old one in each file. Apps already created are not affected: they do not depend on Stamp. Delete the old folder when nothing points at it any more.

## Uninstall

```bash
node ~/.stamp/v0.1.0/scripts/install-agents.ts --uninstall
```

This removes the block and leaves the rest of each file as it was. A file that held only the block, such as `~/.claude/rules/stamp.md`, is deleted. Then delete the checkout folder.

## Check that it works

1. Start a new session of the agent, so it reads its configuration again. In Claude Code, `/memory` lists the loaded instruction files.
2. In an empty folder, ask for an app without mentioning Stamp, for example: *"Create a small web app where I keep a list of books I want to read."*
3. The agent should run `describe --json` from the installed path, ask you only what your request left open (here, probably the interface language and where it will be hosted), show the options it chose, run `create`, then install, set up, check and start the app, and leave it running at a local URL.
4. It should not mention or pick a framework on its own, and it should not deploy.

To check the opposite, ask the same agent inside an existing project to add a page. It should not run Stamp.
