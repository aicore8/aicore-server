---
paths:
  - "resources/**/package.json"
  - "resources/**/tsdown.config.ts"
  - "resources/**/tsconfig.json"
  - "resources/**/public/**"
  - "resources/**/scripts/*.ts"
  - "resources/**/types/*.d.ts"
  - "template/**"
  - "packages/**"
  - "package.json"
---

# Resource structure (overextended/fivem-ts)

Every script follows https://github.com/overextended/fivem-ts, adapted in `template/resource`. A new script always starts from there (`bun run new <name> "<description>"` in the server folder); never download the boilerplate or copy another resource and clean it up. A change to the build setup (tsdown, postBuild, tsconfig) goes into the template too.

## Layout

- `resource/client`, `resource/server`, `resource/common`: source, entry `index.ts`. Path aliases `common`, `client/*`, `server/*`.
- `locales/*.json`: lang files read by `createLocale` (`en.json` complete base).
- `public/` (optional, only when a resource has static files players download): copied to `dist/` and listed in `files`. No config files there: settings live in the admin panel (`data/*.json`). A resource without static files has no `public/` folder.
- `data/`: panel-edited content (`data/*.json`), server-side only unless the resource lists it in `files`.
- `sql/main.sql`: the resource's tables, installed by `createDatabaseTables` at start.
- `web/`: NUI (Vite), output `dist/web`, `ui_page` added automatically.
- `scripts/`: build helper (`postBuild.ts`, the same file in every resource and the template). tsdown loads it with Node through the config: it imports only Node built-ins and npm packages, never `@aicore8/lib` (its TypeScript source does not resolve there and every build fails).
- `LICENSE` (GPL-3.0), `CLAUDE.md`, `.gitignore`: every resource is its own git repo.

## Files and folders (owner decision: filing comes first in a project this size)

Feature first and colocated: everything of one feature sits in one folder, a helper lives next to the code that uses it, shared code is small and named by purpose. `bun tools/structure.ts [resource ...]` checks every rule below that a tool can see; a change leaves the files it touches clean.

- `resource/<side>/index.ts` is the side's entry and only imports the feature modules (side-effect imports, in start order); no handlers, state or helpers (`web/src/main.tsx` only mounts the app).
- A feature with more than one file gets its folder: `server/<feature>/`, `client/<feature>/` (`server/race/`, `client/customs/`). Its `index.ts` registers the feature (events, callbacks, exports, panel `onChange`) and calls into the files beside it: state classes, logic, database access (`repo.ts`), parsers (`parse.ts`). A one-file feature stays a file at the side root (`server/pvp.ts`) until it grows a second file.
- One concept per file, named by what it holds (`cooldowns.ts`, `payout.ts`, `spawnPoint.ts`); never `utils`, `helpers`, `misc`, `functions`, `stuff`, `common` files or folders inside a side (the one exception: `web/src/lib/utils.ts`, where shadcn/ui's generator expects `cn`).
- Where shared code goes: used by one feature → inside it; by two features of one side → a purpose-named file at the side root (`server/money.ts`); by both sides → `common/<purpose>.ts`; by two resources → `@aicore8/lib` (`lib.md`); a contract between resources → `@aicore8/shared`.
- `common/` holds the resource's contracts: the constants file (event / callback / NUI names), the shared types with their parsers per domain (`common/<domain>.ts`), `locale.ts`, `resource.ts`.
- Admin panel schema: `server/schema.ts` while under the size limit, else `server/schema/` with one file per panel tab exporting `<tab>Tab: TabSpec` (and `<file>File: FileSpec` in the first tab that uses that data file), constants used by one tab inside it, shared ones in a purpose-named file (`blip.ts`, `defaults.ts`), and `schema/index.ts` building the `PanelSchema` with the same keys and tab order (imports of `./schema` stay).
- No barrel files that only re-export (the exceptions: the packages' public `src/index.ts`, the lib side indexes and a resource's `resource/common/index.ts`, the `common` alias entry from the template); import the file that defines a thing. No import cycles; a feature imports another feature's entry-free files (types, `repo.ts`), never through a chain back to itself.
- Moving or splitting a file: run the benches that import it afterwards (`bench/*.ts` of every resource, `packages/lib` `bun run bench`). They import resource files by path, stub natives by hand and are in no `typecheck`, so a moved path, a new native read at import or a new settings field breaks them silently.
- About 200 lines per file at most (split past 150 along concepts, not into arbitrary halves). Exceptions the checker skips: generated files (`tables.ts`, `*.d.ts`), data tables, copied third-party files, `bench/`, `web/src/dev/` mocks.
- `web/src/`: `features/<screen>/` (components, slice, actions of one screen), `components/` (UI pieces used by several screens), `lib/` (cross-screen helpers named by purpose), `store/`, `dev/` (browser mocks).

## Build and manifest

- `fxmanifest.lua` is generated from `package.json` (name, author, version, license, description, `fxDependencies` → `dependencies`, files). Never edit it; a manifest addition changes `scripts/postBuild.ts`.
- `fxDependencies` may hold runtime constraints (`/onesync`, `/server:<build>`). `fxProvide` writes `provide` lines, `fxFiles` adds files outside `public/`, `fxVersion` overrides the manifest version (a stand-in reporting the version it mirrors), `fxLoadscreen: true` makes the web page the `loadscreen` (with `loadscreen_manual_shutdown 'yes'`) instead of the `ui_page` (ai-loading), `fxImport: true` builds bundles other resources load (`@<name>/dist/client.js`, listed in `files`) and runs none of them in the resource itself (ai-lib: its own UI script is an `fxClientScripts` entry, `dist/ui.js`). A side without `resource/<side>/index.ts` builds nothing: no `resource/client/index.ts` = server-only (no `client_script`), no `resource/server/index.ts` = client-only (no `server_script`; drop that side from the `typecheck` script). Never keep an empty index file for a side.
- `package.json` `repository` (`github:aicore8/<name>`) becomes the manifest's `repository` line; ai-core's update check compares the version with that repository's latest GitHub release (tag `v1.2.3` or `1.2.3`). Releases are made by release-please (`release-please-config.json`, `.release-please-manifest.json`, `.github/workflows/release.yml` calling the shared workflow in `aicore8/.github`; every repo and the template have them): Conventional Commits on `main` keep a release pull request open, merging it tags `v1.2.3` and publishes the GitHub release. `.github/workflows/check.yml` (shared `check.yml` in `aicore8/.github`) runs typecheck, lint and build on a clean runner for every pull request and push to `main`; every repo and the template have it. The release workflow builds the resource on a clean runner and attaches `<name>-vX.Y.Z.zip` and `<name>.zip` to the release (the txAdmin recipe installs `releases/latest/download/<name>.zip`, one download and unzip per script): the built files plus the source, `@aicore8/*` pinned to `^` the aicore-packages `main` versions and `web/` as the resource's own workspace, so `bun install && bun run build` works in the unzipped folder. `<name>-runtime.zip` holds only what the server runs (no source, build setup or `CLAUDE.md`).
- `package.json` `description` must not contain `'`: it is written into fxmanifest inside single quotes and the resource fails with "Could not parse resource metadata".
- Commands (in the resource): `bun run build` (tsdown, then the client error wrapper), `bun run typecheck`, `bun run lint`, `bun run dev` (watch). In the server folder the same scripts run for every resource through `tools/run.ts` (a few at a time, each timed, exits when all children exit; `bun run build ai-core ai-fuel` for some): a full build takes about 40 s. Never back to `bun run --filter`: it hangs on a child's stray pipe.
- The workspace root is the server folder (`package.json` there). Workspace globs write `[ai]` as `[[]ai]` (a literal `[`); bun's glob skips dot folders, so nothing in the workspace may live in a dot folder. Keep `node_modules` out of `resources/`: FXServer treats every folder there as a resource ("does not have a resource manifest").
- Never delete a `node_modules` folder by hand (`rm -rf`, Explorer, `Remove-Item -Recurse`): bun links the workspace packages into it as Windows junctions, and a recursive delete follows them and wipes the real `packages/*` sources. Change dependencies and run `bun install`; it relinks what is needed.
- Never `ln -s` a folder in Git Bash: without Windows symlink support it copies the folder, `node_modules` links included, and deleting that copy recursively follows them into `packages/*`. Point a tool at the real path instead.
- Never copy a `node_modules` into a scratch folder or a git worktree to compare builds: its links point into the shared bun store (`node_modules/.bun/`), and removing the copy (`git worktree remove --force`, a recursive delete) empties the store entries (`@citizenfx/*`, `@types/node`, `mysql2`), breaking every resource's typecheck until `bun install --frozen-lockfile`. Compare against `git stash` / a second clone with its own `bun install` instead.
- Never move or rename a resource folder that has a `node_modules` either (`Move-Item`, `mv`, Explorer): a cross-folder move follows the junctions and carries the real `packages/*` sources along (it emptied `packages/` once; git restored it). To retire a resource: `git clone` its repo to the archive place (tracked files only), remove each junction under its `node_modules/@aicore8/` with `cmd /c rmdir <link>` (removes the link, not the target), then delete the folder and run `bun install`.
- Order after a change: typecheck → lint → build. tsdown does not type check.
- `git init` a new resource before its first lint: without its own `.git`, oxlint applies the server repo's `.gitignore` (which ignores `resources/[ai]/`) and finds no files.
- Bun cannot resolve tsconfig path aliases (`common/*`) for files under a folder named `[ai]`: a script run with bun that imports resource code (a bench) is bundled first with `Bun.build` and an `onResolve` plugin for the aliases (ai-inventory `bench/run.ts`).
- A resource with a NUI (`web/`, workspace name `<resource>-web`) builds it first: `"build": "bun run --cwd web build && bun tsdown -- && aicore-client-errors dist/client.js"` (postBuild lists `dist/web` files in the manifest, so the web output must exist before tsdown). The web build runs `tsc --noEmit` itself. Browser preview: `bun run webdev` with mock answers in `web/src/dev/`.
- Client bundle `iife` / es2023 (browser platform, no Node API), minified; server `cjs` / Node 22, compressed without mangling or whitespace removal and without comments (names and lines stay readable in FXServer errors). The client bundle writes a hidden source map (`dist/client.js.map`, no `sourceMappingURL`, never in `files`, shipped in the release zip); ai-core resolves client error positions with it (`resource/server/sourceMaps.ts`). Every npm package is bundled in.
- The server bundle starts with the `exports = globalThis.exports;` banner: FXServer wraps server scripts in a CommonJS function whose `exports` parameter shadows FiveM's `exports`. Keep it.
- Client errors reach the server: `aicore-client-errors dist/client.js` (from `@aicore8/build`) puts a reporter in front of the client bundle and a try/catch around it; ai-core logs them on channel `clientErrors` as `[client error] <resource>: ...` with the player. Nothing to add by hand.
- A resource with `sql/main.sql` runs `aicore-db-types` in its build before tsdown (typed tables, `database.md`); the generated `resource/server/tables.ts` is committed.
- A new `bin` in a workspace package (`packages/build`) is not picked up by `bun install` on its own: add it to that package's `bin` block in `bun.lock` too, then `bun install` links it.
- tsdown `clean: false` in every `tsdown.config.ts`: the web build writes `dist/web` first and tsdown's clean would delete it (postBuild then waits 20 minutes and the manifest gets no `ui_page`). Locally the clean never runs (`[ai]` in the path is read as a glob class), so the bug shows only on CI and in release zips.
- tsdown `deps` options take RegExp (`alwaysBundle: [/.*/]`); a string `"/.*/"` is read as a package name and dependencies stay external ("No name was provided for external module").
- `dist/` and `fxmanifest.lua` are not in git (each resource's `.gitignore`): the release zip carries them, so servers run without bun; a local build writes them.
- Dependencies on our packages are `"@aicore8/lib": "workspace:*"` in every resource and the template: a resource from git builds only inside a workspace (the server folder, or the release workflow's `packages/*` + resource workspace; the release zip pins real versions instead), and an npm range breaks as soon as aicore-packages releases a minor (`^0.1.0` does not take 0.2.0; bun then asks npm and fails with 404). Inside aicore-packages the packages keep npm ranges, release-please bumps them together.

## public/ reaches clients

- Every file in `public/` is in `files` and players can download it. Server-only data (webhooks, API keys, reward tables, price formulas) never goes into `public/`; it goes into a server-side file; webhooks and API keys are panel-edited in the git-ignored `data/secrets.json`, never convars.
- Stream files (ydr, ytd, ycd, gfx) go into the resource's `stream/` folder, not into the manifest.
