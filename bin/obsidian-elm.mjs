#!/usr/bin/env node
import { loadConfig } from "../tools/config.mjs";
import { buildElm, writeKitConfig } from "../tools/build-elm.mjs";
import { build, dev, typecheck } from "../tools/bundle.mjs";
import { buildCss } from "../tools/css.mjs";
import { deploy } from "../tools/deploy.mjs";

const USAGE = `obsidian-elm <command>

  build        Elm (optimised), styles, type check and bundle; --deploy also deploys
               (with --reload it reloads the plugin there too)
  dev          build, then rebuild on every change
  build-elm    compile the Elm mains (--optimize) and write their types
  elm-config   write only Kit.Config, e.g. before elm-test
  css          write styles.css
  typecheck    tsc --noEmit
  deploy       copy the built plugin into the vaults (--test-vault-only, --reload)`;

const [command, ...flags] = process.argv.slice(2);

try {
  const config = await loadConfig();
  switch (command) {
    case "build":
      await build(config);
      if (flags.includes("--deploy")) await deploy(config, { reload: flags.includes("--reload") });
      break;
    case "dev":
      await dev(config);
      break;
    case "build-elm":
      buildElm(config, { optimize: flags.includes("--optimize") });
      break;
    case "elm-config":
      writeKitConfig(config);
      break;
    case "css":
      buildCss(config);
      break;
    case "typecheck":
      typecheck(config);
      break;
    case "deploy":
      await deploy(config, { testVaultOnly: flags.includes("--test-vault-only"), reload: flags.includes("--reload") });
      break;
    default:
      console.log(USAGE);
      process.exit(command ? 1 : 0);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
