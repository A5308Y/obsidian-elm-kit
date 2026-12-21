import { spawnSync } from "node:child_process";
import { watch } from "node:fs";
import { builtinModules } from "node:module";
import { join, resolve } from "node:path";
import { KIT_ROOT, pluginRequire } from "./config.mjs";
import { buildCss } from "./css.mjs";
import { buildElm } from "./build-elm.mjs";

const DEFAULT_EXTERNALS = ["obsidian", "electron", "@codemirror/state", "@codemirror/view", "@lezer/common", ...builtinModules];

function esbuildOptions(config, production) {
  const define = {};
  for (const [name, value] of Object.entries(config.define)) {
    // "build-time": when this build was made, so two devices can be compared.
    define[name] = JSON.stringify(value === "build-time" ? new Date().toISOString() : value);
  }
  return {
    absWorkingDir: config.root,
    entryPoints: [config.entry],
    bundle: true,
    external: [...DEFAULT_EXTERNALS, ...config.externals],
    format: "cjs",
    target: "es2022",
    logLevel: "info",
    sourcemap: production ? false : "inline",
    minify: production && config.minify,
    treeShaking: true,
    outfile: config.outfile,
    define,
  };
}

export function typecheck(config) {
  if (!config.typecheck) return;
  const tsc = pluginRequire(config.root).resolve("typescript/bin/tsc");
  const result = spawnSync(process.execPath, [tsc, "--noEmit"], { stdio: "inherit", cwd: config.root });
  if (result.status !== 0) throw new Error("TypeScript found errors.");
}

/** A production build: Elm optimised, styles, type check, then the bundle. */
export async function build(config) {
  await config.hooks.beforeBuild?.({ production: true });
  buildElm(config, { optimize: true });
  buildCss(config);
  typecheck(config);
  const esbuild = pluginRequire(config.root)("esbuild");
  await esbuild.build(esbuildOptions(config, true));
}

/** Watches TypeScript (esbuild), the Elm sources (the plugin's and the kit's) and the styles. */
export async function dev(config) {
  await config.hooks.beforeBuild?.({ production: false });
  buildElm(config);
  buildCss(config);
  const esbuild = pluginRequire(config.root)("esbuild");
  const context = await esbuild.context(esbuildOptions(config, false));
  await context.watch();

  let timer;
  const rebuildElm = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        buildElm(config);
        void context.rebuild();
      } catch (error) {
        console.error(error instanceof Error ? error.message : error);
      }
    }, 80);
  };
  for (const folder of [...config.elm.watch.map((path) => resolve(config.root, path)), join(KIT_ROOT, "elm")]) {
    watch(folder, { recursive: true }, rebuildElm);
  }
  if (config.styles) {
    watch(resolve(config.root, config.styles), () => buildCss(config));
    watch(join(KIT_ROOT, "css"), { recursive: true }, () => buildCss(config));
  }
}
