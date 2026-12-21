import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { KIT_ROOT } from "./config.mjs";

/** The kit's base styles with the plugin's prefix in place of `{{prefix}}`. */
export function baseCss(prefix) {
  return readFileSync(join(KIT_ROOT, "css", "base.css"), "utf8").replaceAll("{{prefix}}", prefix);
}

/**
 * Writes the plugin's `styles.css`: the kit's base styles first, then the plugin's own,
 * so a plugin rule can always override a base one.
 */
export function buildCss(config) {
  if (!config.styles) return;
  const own = readFileSync(resolve(config.root, config.styles), "utf8");
  const header = `/* Built by obsidian-elm from obsidian-elm-kit's base.css and ${config.styles}; edit those, not this file. */\n\n`;
  writeFileSync(resolve(config.root, config.stylesOut), `${header}${baseCss(config.prefix)}\n${own}`);
}
