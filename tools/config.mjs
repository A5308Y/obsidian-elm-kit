import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** The kit's own folder, wherever it is installed or linked. */
export const KIT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Reads `obsidian-elm.config.mjs` from the plugin's folder and fills in the defaults.
 *
 *     export default {
 *       prefix: "dg",                     // CSS classes, DOM events, Kit.Config
 *       name: "Dragonglass",              // notices, log prefix, build messages
 *       entry: "src/main.ts",
 *       elm: { entries: ["src/elm/Board.elm"] },
 *       styles: "src/styles.css",         // base.css (prefixed) + this → styles.css
 *       define: { __BUILD__: "build-time" },
 *     };
 */
export async function loadConfig(root = process.cwd()) {
  const path = join(root, "obsidian-elm.config.mjs");
  if (!existsSync(path)) throw new Error(`No obsidian-elm.config.mjs in ${root}.`);
  const raw = (await import(pathToFileURL(path).href)).default;
  return normalizeConfig(raw, root);
}

export function normalizeConfig(raw, root) {
  if (!raw || typeof raw !== "object") throw new Error("obsidian-elm.config.mjs must export a config object as default.");
  if (typeof raw.prefix !== "string" || !/^[a-z][a-z0-9]*$/.test(raw.prefix)) {
    throw new Error("'prefix' must be lowercase letters and digits, starting with a letter, e.g. \"dg\".");
  }
  if (typeof raw.name !== "string" || !raw.name.trim()) throw new Error("'name' must name the plugin, e.g. \"Dragonglass\".");
  const elm = raw.elm ?? {};
  if (!Array.isArray(elm.entries) || !elm.entries.every((entry) => typeof entry === "string")) {
    throw new Error("'elm.entries' must list the Elm main modules, e.g. [\"src/elm/Board.elm\"].");
  }
  return {
    root,
    prefix: raw.prefix,
    name: raw.name,
    entry: raw.entry ?? "src/main.ts",
    outfile: raw.outfile ?? "main.js",
    elm: {
      entries: elm.entries,
      generated: elm.generated ?? ".generated",
      // A project-local Elm home keeps packages per project; `null` uses ~/.elm.
      home: elm.home === undefined ? ".elm-home" : elm.home,
      version: elm.version ?? "0.19.2",
      watch: elm.watch ?? [...new Set(elm.entries.map((entry) => dirname(entry)))],
    },
    styles: raw.styles ?? null,
    stylesOut: raw.stylesOut ?? "styles.css",
    define: raw.define ?? {},
    externals: raw.externals ?? [],
    minify: raw.minify ?? false,
    typecheck: raw.typecheck ?? true,
    vaults: raw.vaults ?? ".vaults.json",
    testVault: raw.testVault ?? "Test Vault",
    hooks: raw.hooks ?? {},
  };
}

/** Requires a package as the plugin has it installed: its esbuild, its TypeScript. */
export function pluginRequire(root) {
  return createRequire(join(root, "package.json"));
}
