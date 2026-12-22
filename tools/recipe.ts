/**
 * Writes the txAdmin recipe (`recipe/`) from this server's files: `recipe/server.cfg` (server.cfg with the recipe's
 * server name), `recipe/env.cfg` (env.example.cfg with txAdmin's variables) and `recipe/ai-core.yaml` (the server
 * files, the latest release zip of each `ensure ai-*` line of server.cfg, each downloaded and unzipped on its own, and
 * one `download_github` per third-party resource of `STANDALONE` that server.cfg ensures). Run after changing
 * server.cfg or env.example.cfg: `bun tools/recipe.ts`. One zip per script (owner decision): a single bundle of every
 * script took longer to unzip than txAdmin's task timeout and grows with each new script.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OWNER = "aicore8";
const SERVER_REPO = `https://github.com/${OWNER}/aicore-server`;
const SHARED = ["security.cfg", "misc.cfg", "permission.cfg"];
/** ai-core's `fxDependencies` `/server:<build>`: txAdmin refuses an older FXServer before installing anything. */
const MIN_FX_VERSION = 38039;
/**
 * txAdmin fails a task that runs past its timeout (180 s for downloads, unzip and move_path, 15 s for remove_path,
 * ensure_dir and replace_string), and its deployer unzipped about 5-20 files a second (the same zip unzips in 3 s under
 * plain Node and in 7 s inside an FXServer resource): tgiann-phone-all.zip (about 4800 files) took 6 minutes and failed
 * the install. Every task that touches files gets this timeout instead. One download attempt stays capped at 150 s by
 * txAdmin's HTTP client whatever the task timeout says.
 */
const TASK_TIMEOUT = 1800;
const timeout = `    timeoutSeconds: ${TASK_TIMEOUT}\n`;
/**
 * What an AI agent working on the installed server needs (the script update skill and the others, the rules, the
 * `bun tools/*` commands, the adapters' compatibility notes): the same files a hand install has.
 */
const AGENT_FILES = [
  ".claude",
  "tools",
  "docs/compat",
  "CLAUDE.md",
  "AGENTS.md",
];
/**
 * Third-party resources the server ships with (`resources/[standalone]`, not in git): a repository and branch, or the
 * release zip unzipped there (ox_lib's zip also brings cfxlua-require, which it needs; a TGIANN release zip holds
 * the resource as released, built UI included). Each one is installed only while server.cfg ensures it. tgiann-phone's
 * `tgiann-phone-all.zip` also holds tgiann-phone-lib and tgiann-phone-assets: its release workflow keeps that zip on
 * the latest phone release, which a phone-lib release never replaces as latest. `replace` changes a file of the
 * installed resource (txAdmin's literal `replace_string`: `search` is a regular expression, every match is replaced).
 */
type Replace = { file: string; search: string; replace: string };
const STANDALONE: Record<
  string,
  ({ src: string; ref: string } | { zip: string }) & { replace?: Replace[] }
> = {
  bob74_ipl: { src: "https://github.com/Bob74/bob74_ipl", ref: "master" },
  ox_lib: {
    zip: "https://github.com/overextended/ox_lib/releases/latest/download/ox_lib.zip",
  },
  "tgiann-lib": {
    zip: "https://github.com/TGIANN/tgiann-lib/releases/latest/download/tgiann-lib.zip",
  },
  "tgiann-media-lib": {
    zip: "https://github.com/TGIANN/tgiann-media-lib/releases/latest/download/tgiann-media-lib.zip",
    // Photos and videos on Fivemanage (owner decision): its "server" storage refuses the phone's files, and FiveM Stats
    // is a paid script. The owner pastes the API key into this file.
    replace: [
      {
        file: "configs/configStorageServer.lua",
        search: 'provider = "fivemstats", path',
        replace: 'provider = "fivemanage", path',
      },
    ],
  },
  "tgiann-voice": {
    zip: "https://github.com/TGIANN/tgiann-voice/releases/latest/download/tgiann-voice.zip",
  },
  "tgiann-voice-lib": {
    zip: "https://github.com/TGIANN/tgiann-voice-lib/releases/latest/download/tgiann-voice-lib.zip",
  },
  "tgiann-phone": {
    zip: "https://github.com/TGIANN/tgiann-phone/releases/latest/download/tgiann-phone-all.zip",
  },
};

function replaceOnce(text: string, from: string, to: string): string {
  if (!text.includes(from)) throw new Error(`recipe: "${from}" not found`);
  return text.replace(from, to);
}

// Line ends as LF (the files may be checked out with CRLF).
const read = (file: string) =>
  readFileSync(file, "utf8").split("\r\n").join("\n");
const cfg = read("server.cfg");
// release-please bumps the marked version line in its release pull request (extra-files, release-please-config.json).
const version = (
  JSON.parse(read(".release-please-manifest.json")) as Record<string, string>
)["."];
const ensures = [...cfg.matchAll(/^ensure (ai-[\w-]+)/gm)].map((m) => m[1]);
const standalone = Object.entries(STANDALONE).filter(([name]) =>
  new RegExp(`^ensure ${name}(?![\\w-])`, "m").test(cfg),
);

mkdirSync("recipe", { recursive: true });
writeFileSync(
  "recipe/server.cfg",
  cfg.replace(/^sv_hostname ".*"$/m, 'sv_hostname "{{serverName}}"'),
);

let env = read("env.example.cfg");
env = replaceOnce(
  env,
  "# Copy this file to env.cfg and fill in the values.\n",
  "# Written by the txAdmin recipe. Edit it here: env.cfg is not in git.\n",
);
env = env.replace(/^sv_licenseKey ".*"$/m, 'sv_licenseKey "{{svLicense}}"');
env = env.replace(/^sv_maxclients \d+$/m, "sv_maxclients {{maxClients}}");
env = env.replace(
  /^endpoint_add_tcp .*\nendpoint_add_udp .*$/m,
  "{{serverEndpoints}}",
);
env = env.replace(
  /^set mysql_connection_string ".*"$/m,
  'set mysql_connection_string "{{dbConnectionString}}"',
);
for (const v of [
  "svLicense",
  "maxClients",
  "serverEndpoints",
  "dbConnectionString",
])
  if (!env.includes(`{{${v}}}`))
    throw new Error(`recipe: env.cfg lacks {{${v}}}`);
writeFileSync("recipe/env.cfg", env);

const move = (src: string, dest: string) =>
  `  - action: move_path\n    src: ${src}\n    dest: ${dest}\n${timeout}`;
const yaml = [
  "$engine: 3",
  `$minFxVersion: ${MIN_FX_VERSION}`,
  "$onesync: on",
  "name: ai-core",
  `version: ${version} # x-release-please-version`,
  "author: TGIANN",
  "description: ai-core, a TypeScript FiveM framework with one admin panel for every script. ESX, QB and Qbox scripts run on it unchanged through its built-in bridge.",
  "",
  "tasks:",
  "  # The database: ai-core and every ai-* script create and update their own tables at start (no SQL to import)",
  "  - action: connect_database",
  "",
  "  # Server files: cfg templates and the files every install shares",
  `  - action: download_github\n    src: ${SERVER_REPO}\n    ref: main\n    dest: ./tmp/server\n${timeout}`,
  ...SHARED.map((f) => move(`./tmp/server/${f}`, `./${f}`)),
  move("./tmp/server/recipe/server.cfg", "./server.cfg"),
  move("./tmp/server/recipe/env.cfg", "./env.cfg"),
  move("./tmp/server/env.example.cfg", "./env.example.cfg"),
  "",
  "  # Files for working on the server with an AI agent (skills, rules, tools, compatibility notes)",
  ...AGENT_FILES.map((f) => move(`./tmp/server/${f}`, `./${f}`)),
  "  # License, slots, endpoints, the database and the server name into the cfg files",
  `  - action: replace_string\n    mode: all_vars\n    file:\n      - ./server.cfg\n      - ./env.cfg\n${timeout}`,
  "  # Third-party resources the server uses",
  ...standalone.map(
    ([name, from]) =>
      ("zip" in from
        ? `  - action: download_file\n    url: ${from.zip}\n    path: ./tmp/${name}.zip\n${timeout}` +
          `  - action: unzip\n    src: ./tmp/${name}.zip\n    dest: ./resources/[standalone]\n${timeout}`
        : `  - action: download_github\n    src: ${from.src}\n    ref: ${from.ref}\n    dest: ./resources/[standalone]/${name}\n${timeout}`) +
      (from.replace ?? [])
        .map(
          (r) =>
            `  - action: replace_string\n    mode: literal\n    file: ./resources/[standalone]/${name}/${r.file}\n` +
            `    search: ${JSON.stringify(r.search)}\n    replace: ${JSON.stringify(r.replace)}\n${timeout}`,
        )
        .join(""),
  ),
  "  # ai-core and its scripts: each one's latest release zip, built and ready (no build tools needed), with its source",
  `  - action: ensure_dir\n    path: ./resources/[ai]\n${timeout}`,
  ...ensures.map(
    (r) =>
      `  - action: download_file\n    url: https://github.com/${OWNER}/${r}/releases/latest/download/${r}.zip\n    path: ./tmp/${r}.zip\n${timeout}` +
      `  - action: unzip\n    src: ./tmp/${r}.zip\n    dest: ./resources/[ai]\n${timeout}`,
  ),
  "  # Clean up",
  `  - action: remove_path\n    path: ./tmp\n${timeout}`,
].join("\n");
writeFileSync("recipe/ai-core.yaml", yaml);
console.log(
  `recipe: ${ensures.length} ai-* resources, ${standalone.length} third-party`,
);
