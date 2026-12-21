import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

/**
 * Compiles every Elm main into one ES module esbuild can bundle, with types.
 *
 * - `<generated>/elm/Kit/Config.elm` carries the prefix and name to the kit's Elm
 *   modules; the plugin's `elm.json` lists `<generated>/elm` as a source directory.
 * - `<generated>/elm-runtime.js` wraps Elm's output: it assigns to `this.Elm`, so it
 *   runs with `this` bound to a local object and nothing leaks onto the global scope.
 * - `<generated>/elm-runtime.d.ts` types `Elm.<Module>.init` and its ports, so the
 *   import needs no `@ts-expect-error`.
 *
 * All mains compile into one bundle, so port names must be unique across them.
 */
export function buildElm(config, { optimize = false } = {}) {
  const root = config.root;
  const generated = resolve(root, config.elm.generated);
  writeKitConfig(config);
  const mains = config.elm.entries.map((entry) => readMain(resolve(root, entry), entry));
  assertUniquePorts(mains);

  const env = { ...process.env };
  if (config.elm.home) env.ELM_HOME = resolve(root, config.elm.home);
  const version = spawnSync("elm", ["--version"], { encoding: "utf8", env, cwd: root });
  if (version.status !== 0 || version.stdout.trim() !== config.elm.version) {
    throw new Error(`${config.name} requires elm ${config.elm.version} on PATH${version.stdout ? `, found ${version.stdout.trim()}` : ""}.`);
  }
  const output = join(generated, "elm.js");
  const args = ["make", ...config.elm.entries, `--output=${output}`];
  if (optimize) args.push("--optimize");
  const result = spawnSync("elm", args, { stdio: "inherit", env, cwd: root });
  if (result.status !== 0) throw new Error("elm make failed.");

  const compiled = readFileSync(output, "utf8");
  writeFileSync(
    join(generated, "elm-runtime.js"),
    `const scope = {};\n(function () {\n${compiled}\n}).call(scope);\nexport const Elm = scope.Elm;\n`,
  );
  writeFileSync(join(generated, "elm-runtime.d.ts"), runtimeTypes(mains));
}

/** Writes `Kit.Config` alone, for `elm-test` or an editor before the first build. */
export function writeKitConfig(config) {
  const folder = resolve(config.root, config.elm.generated, "elm", "Kit");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "Config.elm"), kitConfigModule(config.prefix, config.name));
}

export function kitConfigModule(prefix, name) {
  return `module Kit.Config exposing (cls, name, prefix)

{-| Written by \`obsidian-elm build-elm\` from obsidian-elm.config.mjs; don't edit.
-}


prefix : String
prefix =
    ${elmString(prefix)}


name : String
name =
    ${elmString(name)}


{-| A class or event name with the plugin's prefix.
-}
cls : String -> String
cls suffix =
    prefix ++ "-" ++ suffix
`;
}

function elmString(value) {
  return JSON.stringify(value).replace(/\\u([0-9a-fA-F]{4})/g, "\\u{$1}");
}

/** A main's module name and ports, read from its source. */
export function readMain(path, label = path) {
  return parseMain(readFileSync(path, "utf8"), label);
}

export function parseMain(source, label) {
  const header = /^(?:port\s+)?module\s+([A-Z][\w.]*)\s+exposing/m.exec(source);
  if (!header) throw new Error(`${label} has no module header.`);
  const ports = [];
  for (const match of source.matchAll(/^port\s+([a-z][A-Za-z0-9_]*)\s*:\s*([^\n]+)/gm)) {
    ports.push({ name: match[1], direction: /\bSub\b/.test(match[2]) ? "in" : "out" });
  }
  return { label, module: header[1], ports };
}

export function assertUniquePorts(mains) {
  const owners = new Map();
  for (const main of mains) {
    for (const port of main.ports) {
      const previous = owners.get(port.name);
      if (previous) throw new Error(`Elm port '${port.name}' is declared by both ${previous} and ${main.label}. Port names must be unique across compiled entry points.`);
      owners.set(port.name, main.label);
    }
  }
}

/**
 * The declaration of the compiled module. Ports are typed `unknown`: what travels on
 * them is each surface's protocol, checked where it is parsed. Elm drops ports that a
 * program never uses, so a declared port can still be missing at runtime.
 */
export function runtimeTypes(mains) {
  const tree = {};
  for (const main of mains) {
    const path = main.module.split(".");
    let node = tree;
    for (const part of path.slice(0, -1)) node = node[part] ??= {};
    node[path.at(-1)] = { program: main };
  }
  return `// Written by \`obsidian-elm build-elm\`; don't edit.
import type { InPort, OutPort } from "obsidian-elm-kit";

export declare const Elm: ${typeOf(tree, "")};
`;
}

function typeOf(node, indent) {
  const inner = `${indent}  `;
  const fields = Object.entries(node).map(([key, value]) => {
    if (value.program) {
      const ports = value.program.ports
        .map((port) => `${inner}    ${port.name}: ${port.direction === "in" ? "InPort<unknown>" : "OutPort<unknown>"};`)
        .join("\n");
      return `${inner}${key}: {\n${inner}  init(options?: { node?: HTMLElement; flags?: unknown }): {\n${inner}    ports: {\n${ports.replace(/^/gm, "  ")}\n${inner}    };\n${inner}  };\n${inner}};`;
    }
    return `${inner}${key}: ${typeOf(value, inner)};`;
  });
  return `{\n${fields.join("\n")}\n${indent}}`;
}
