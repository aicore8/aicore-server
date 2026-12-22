# ai-core txAdmin recipe

Installs a ready ai-core server with txAdmin: the server files (cfg templates, security, permissions), the database connection and every ai-* script.

## Install

1. Install FXServer and open txAdmin (https://docs.fivem.net/docs/server-manual/setting-up-a-server-txadmin/).
2. In txAdmin's setup choose **Popular Recipes > Remote URL Template** and paste:
   `https://raw.githubusercontent.com/aicore8/aicore-server/main/recipe/ai-core.yaml`
3. Fill in the server name, the license key (https://portal.cfx.re/) and a MariaDB / MySQL database. ai-core and the scripts create their own tables at the first start: there is no SQL file to import.
4. Start the server, join, and follow the welcome card: it shows the line to make yourself an admin (`permission.cfg`). The admin panel (F10) has a setup guide.

The server list name, description, tags, language, banners and Discord link are set at https://portal.cfx.re/servers, not in `server.cfg`.

## What it writes

- `server.cfg`: the resource list (`ensure` lines) and config includes, `sv_hostname` from the name you enter.
- `env.cfg`: license, slots, endpoints and the database connection (machine-specific, not in git; `env.example.cfg` is the template).
- `security.cfg`, `misc.cfg`, `permission.cfg`: shared settings. Never loosen `security.cfg`: every ai-* script is written for its strict values.
- `resources/[ai]/ai-*`: each script from the latest release zip of its repository (built and ready, with its source), so no build tools are needed.
- `resources/[standalone]/bob74_ipl`: GTA Online interiors and map fixes (github.com/Bob74/bob74_ipl), which ai-* places use (apartments, offices, banks).
- `resources/[standalone]/tgiann-voice`: proximity voice, radio and phone calls on Legacy and Enhanced (github.com/TGIANN/tgiann-voice, GPL-3.0). It stands in for pma-voice, and ai-core sets it from its panel.
- `resources/[standalone]/tgiann-phone`, `tgiann-phone-lib` and `tgiann-phone-assets`: the phone (github.com/TGIANN/tgiann-phone, GPL-3.0), from the `tgiann-phone-all.zip` of its latest release. Every ai-* script reaches it through ai-core's phone layer. Its items are `phone`, `sim`, `invoice` and `pos_terminal`; ai-inventory ships them, the phone's own Phone Store sells phones and SIM cards, the general stores sell `phone`. `/phoneadmin` opens its admin panel.
- `resources/[standalone]/tgiann-lib`, `tgiann-media-lib` and `tgiann-voice-lib`: the libraries the phone needs (github.com/TGIANN/tgiann-lib, tgiann-media-lib, tgiann-voice-lib, LGPL-3.0). tgiann-lib runs on ai-core directly (players, money, jobs, inventory through ai-lib), so it starts after ai-core and ai-lib.
- tgiann-media-lib stores the phone's photos and videos on Fivemanage: the recipe sets every `provider` in `tgiann-media-lib/configs/configStorageServer.lua` to `fivemanage`. Paste your Fivemanage API key into `config.mediaStorage.fivemanage.apiKey` there; until then the phone cannot save photos (its "server" storage does not take the phone's files).
- tgiann-voice-lib records voice memos and calls by joining FXServer's embedded Mumble server, so `server.cfg` sets `mumble_allowExternalConnections true`: any Mumble client can then reach the server's voice on the game port. Recording works on Legacy only (Enhanced has no Mumble). Recordings stay in `tgiann-voice-lib/recordings/`.
- `resources/[standalone]/ox_lib`: the library the TGIANN resources need (github.com/overextended/ox_lib). ai-* resources use ai-lib instead, never ox_lib.

Third-party scripts (ESX / QB / Qbox) go into `resources/` with their dependencies; ai-core presents itself as `es_extended`, `qb-core` and `qbx_core`.

## Maintainers

`recipe/` is generated from the server's own files: run `bun tools/recipe.ts` after changing `server.cfg` (a new `ensure ai-*` line becomes a download; a third-party resource the server ships gets its repository in `STANDALONE` in `tools/recipe.ts`) or `env.example.cfg`, and commit the result.
