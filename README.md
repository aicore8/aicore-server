# ai-core server

The server data folder of ai-core: a public (GPL-3.0) FiveM framework and script collection in TypeScript, built so that anyone can extend it with an AI and configure everything from one in-game admin panel.

## Layout

| Path | What |
|---|---|
| `server.cfg`, `security.cfg`, `misc.cfg`, `permission.cfg` | Server config. Secrets go into `env.cfg` (copy `env.example.cfg`). |
| `resources/[standalone]/` | Third-party resources the server ships with, downloaded by the txAdmin recipe: bob74_ipl (GTA Online interiors), tgiann-phone with tgiann-phone-lib and tgiann-phone-assets (the phone), tgiann-lib, tgiann-media-lib and tgiann-voice-lib, which the phone needs, ox_lib, which these need, and tgiann-voice (voice, stands in for pma-voice; ai-core sets it from its panel). `ai-mysql` stands in for oxmysql; no ai-* resource uses ox_lib. |
| `resources/[ai]/` | ai-core resources, each `ai-*` folder its own git repo. |
| `packages/` | The `@aicore8/*` npm packages (own git repo). |
| `template/` | Template for new resources (`bun run new <name> "<description>"`). |
| `tools/setup.ts` | Clones `packages/` and the `ai-*` resources for a development setup: `bun run setup`. |
| `tools/rcon.ts` | RCON client: `bun run rcon "restart ai-core"`. |
| `CLAUDE.md`, `AGENTS.md`, `.claude/rules/`, `.claude/skills/` | Instructions and knowledge for AI assistants (and a good read for people). |

## Requirements

| Dependency | Version | Why |
|---|---|---|
| FXServer (artifact) | 38039 or newer | `onPedDeath` (citizenfx/fivem 1424ad0): the server sees player deaths itself. ai-core refuses to start on older builds. |

## Development setup

1. Install [bun](https://bun.sh) and MariaDB.
2. Copy `env.example.cfg` to `env.cfg`, fill in the license key and the database connection, create the database.
3. In this folder: `bun run setup` (clones `packages/` and every `ai-*` resource of `server.cfg`, each its own git repo), then `bun install` and `bun run build`.
4. Start FXServer (txAdmin) with this folder as the server data folder.

Editor: open this folder in VS Code (or Cursor) and install the recommended extensions it offers: Prettier and oxc for TypeScript, [cfx-lua-ls](https://marketplace.visualstudio.com/items?itemName=tgiann.cfx-lua-ls) for Lua. cfx-lua-ls reads the whole server: framework objects and exports complete with their parameters, `aiLib.` lists only the modules the file's side can load, and FiveM mistakes (natives on the wrong side, unchecked client values, events with the wrong arguments) show as you type. `bun run lua-check` runs the same checks over ai-core's bridge and ai-lib's Lua.

## Working with an AI

The project is built so that someone who cannot code can ask an AI to change a script or write a new one and get a result that fits. Open this folder in Claude Code (or another agent: it reads `AGENTS.md`) and ask in your own words. The AI finds:

- `CLAUDE.md`: goals, structure, decisions, the build and check process.
- `.claude/rules/`: topic rules that load when matching files are edited.
- `.claude/skills/aicore-fivem`, `aicore-ui`, `aicore-mysql`: FiveM engine, NUI and SQL knowledge.
- `resources/[ai]/<script>/CLAUDE.md`: what each script does and why.
- `docs/compat/`: framework surfaces and notes on third-party scripts.

## Releases

Every repository (each `ai-*` script, `packages`, this server repo) releases on its own through [release-please](https://github.com/googleapis/release-please) (shared workflow in [aicore8/.github](https://github.com/aicore8/.github)):

1. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org): `feat(inventory): drag items between stashes`, `fix: refund the fee when a spawn fails`, `perf:`, `refactor:`, `docs:`, `chore:`. `feat!:` or a `BREAKING CHANGE:` footer marks a breaking change.
2. On every push to `main` release-please keeps one release pull request open with the next version, `CHANGELOG.md` and the `version` line of `package.json` and `fxmanifest.lua` updated.
3. Merging that pull request tags the version and publishes the GitHub release, its notes grouped as New Features, Bug Fixes, Performance, Code Refactoring, Documentation and Miscellaneous Chores. ai-core's update check reads these releases.

## Credits

AI Core learned from and builds on the open-source FiveM community: ESX, QBCore, Qbox, Overextended (ox_lib, oxmysql, ox_inventory, ox_target...) and many scripts. See [CREDITS.md](CREDITS.md).

## License

GPL-3.0-only.
