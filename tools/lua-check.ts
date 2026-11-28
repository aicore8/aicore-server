#!/usr/bin/env bun
/**
 * cfx-lua-ls diagnostics for the project's Lua: ai-core's bridge and ai-lib's Lua side by default.
 *
 *   bun run lua-check
 *   bun run lua-check resources/[ai]/ai-lib --level hint
 *
 * Checks the whole `resources` folder, so every manifest, ai-lib, the frameworks' copies and the
 * TypeScript resources' exports are seen, then prints only the given resources' findings and exits 1
 * when there are any. ai-core's `bridge/lib/` (a build copy of ai-lib) is left out: fix ai-lib itself.
 * The binary: CFX_LUA_LS, else the newest cfx-lua-ls extension of VS Code / Cursor / Windsurf / VSCodium,
 * else `cfx-lua-ls` on PATH (releases: https://github.com/TGIANN/cfx-lua-ls/releases).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { level: { type: "string", default: "warning" } },
});

const serverRoot = resolve(import.meta.dir, "..");
const resources = join(serverRoot, "resources");
const wanted =
  positionals.length > 0
    ? positionals.map((p) => resolve(process.cwd(), p))
    : [join(resources, "[ai]", "ai-core"), join(resources, "[ai]", "ai-lib")];
const copy = join(resources, "[ai]", "ai-core", "bridge", "lib") + sep;

function binary(): string {
  if (process.env.CFX_LUA_LS) return process.env.CFX_LUA_LS;
  const exe = process.platform === "win32" ? "cfx-lua-ls.exe" : "cfx-lua-ls";
  const found: { dir: string; version: string }[] = [];
  for (const editor of [
    ".vscode",
    ".vscode-insiders",
    ".cursor",
    ".windsurf",
    ".vscode-oss",
  ]) {
    const dir = join(homedir(), editor, "extensions");
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      const m = /^tgiann\.cfx-lua-ls-(\d+\.\d+\.\d+)/.exec(name);
      if (m && existsSync(join(dir, name, "server", exe)))
        found.push({ dir: join(dir, name), version: m[1] });
    }
  }
  found.sort((a, b) =>
    a.version.localeCompare(b.version, undefined, { numeric: true }),
  );
  const newest = found.at(-1);
  return newest ? join(newest.dir, "server", exe) : "cfx-lua-ls";
}

type Diagnostic = {
  file: string;
  line: number;
  column: number;
  code: string;
  message: string;
  severity: string;
};

const exe = binary();
// File paths in the JSON are relative to the working directory.
const run = spawnSync(
  exe,
  [
    "check",
    "--format",
    "json",
    "--level",
    values.level ?? "warning",
    resources,
  ],
  {
    cwd: serverRoot,
    encoding: "utf8",
    maxBuffer: 1 << 28,
  },
);
if (run.error) {
  console.error(
    `lua-check: cannot run ${exe}: ${run.error.message}\nInstall the cfx-lua-ls extension or set CFX_LUA_LS.`,
  );
  process.exit(2);
}
let diagnostics: Diagnostic[];
try {
  diagnostics = (JSON.parse(run.stdout) as { diagnostics: Diagnostic[] })
    .diagnostics;
} catch {
  console.error(`lua-check: no JSON from ${exe}:\n${run.stderr}`);
  process.exit(2);
}

const shown = diagnostics.filter((d) => {
  const file = resolve(serverRoot, d.file);
  return (
    !file.startsWith(copy) &&
    wanted.some((w) => file === w || file.startsWith(w + sep))
  );
});
for (const d of shown) {
  const file = relative(serverRoot, resolve(serverRoot, d.file)).replaceAll(
    "\\",
    "/",
  );
  console.log(
    `${file}:${d.line}:${d.column}: ${d.severity} [${d.code}] ${d.message}`,
  );
}
console.log(
  `-- ${shown.length} diagnostics at --level ${values.level} (${exe})`,
);
process.exit(shown.length > 0 ? 1 : 0);
