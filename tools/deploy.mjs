import { access, copyFile, mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { basename, isAbsolute, join, resolve } from "node:path";
import { promisify } from "node:util";

/**
 * Copies the built plugin (`main.js`, `manifest.json`, `styles.css`) into the vaults
 * that test it: the project's own test vault if there is one, and the vaults listed in
 * the vaults file (`{ "vaults": ["/abs/path", "relative/path"] }`, kept out of git).
 * With `testVaultOnly`, only the test vault. Nothing configured means nothing to do.
 * With `reload`, the plugin is then reloaded in each vault it was copied into.
 */
export async function deploy(config, { testVaultOnly = false, reload = false, run = runCommand } = {}) {
  const root = config.root;
  const manifest = JSON.parse(await readFile(join(root, "manifest.json"), "utf8"));
  if (typeof manifest.id !== "string" || !manifest.id) throw new Error("manifest.json has no id.");
  const artifacts = ["main.js", "manifest.json", "styles.css"].filter((name) => existsSync(join(root, name)));
  const vaults = [];
  if (config.testVault) vaults.push({ name: config.testVault, path: resolve(root, config.testVault), optional: true });
  if (!testVaultOnly && config.vaults) vaults.push(...(await configuredVaults(root, config.vaults)));

  const deployed = new Set();
  const updated = [];
  for (const vault of vaults) {
    const vaultPath = resolve(vault.path);
    if (deployed.has(vaultPath)) continue;
    deployed.add(vaultPath);
    const configDirectory = join(vaultPath, ".obsidian");
    try {
      await access(configDirectory);
    } catch {
      if (vault.optional) {
        console.log(`${vault.name} not found; skipping.`);
        continue;
      }
      throw new Error(`Configured Obsidian vault does not contain .obsidian: ${vaultPath}`);
    }
    const pluginDirectory = join(configDirectory, "plugins", manifest.id);
    await mkdir(pluginDirectory, { recursive: true });
    for (const artifact of artifacts) await copyFile(join(root, artifact), join(pluginDirectory, artifact));
    console.log(`Updated ${config.name} in ${vault.name} (${artifacts.join(", ")}).`);
    updated.push(vaultPath);
  }
  if (!deployed.size) console.log(`No vaults configured (${config.vaults}); nothing deployed.`);
  if (reload) await reloadPlugin(config.name, manifest.id, updated, run);
}

/** How long one vault's reload may take, in milliseconds; Obsidian may have to start first. */
const RELOAD_TIMEOUT = 30_000;

const runCommand = (command, args) => promisify(execFile)(command, args, { timeout: RELOAD_TIMEOUT });

/**
 * Reloads the plugin through Obsidian's command line tool, which finds a vault by its name, the
 * name of its folder. The files are already in place, so a failed reload is only reported: the
 * tool is off until it is enabled in Obsidian's settings.
 */
async function reloadPlugin(name, id, vaultPaths, run) {
  for (const path of vaultPaths) {
    const vault = basename(path);
    try {
      const { stdout = "" } = await run("obsidian", [`vault=${vault}`, "plugin:reload", `id=${id}`]);
      // The tool may report a failure in words only.
      if (/^\s*error\b/i.test(stdout)) throw new Error(stdout.trim());
      console.log(`Reloaded ${name} in ${vault}.`);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
        console.warn(`Not reloaded: the 'obsidian' command wasn't found. Enable it in Obsidian under Settings → General → Command line interface, or reload ${name} by hand.`);
        return;
      }
      console.warn(`Not reloaded in ${vault}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

async function configuredVaults(root, file) {
  let configuration;
  try {
    configuration = JSON.parse(await readFile(resolve(root, file), "utf8"));
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return [];
    throw new Error(`Could not read ${file}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!Array.isArray(configuration.vaults) || !configuration.vaults.every((path) => typeof path === "string" && path.trim())) {
    throw new Error(`'vaults' in ${file} must be an array of non-empty vault paths.`);
  }
  return configuration.vaults.map((configured) => {
    const path = isAbsolute(configured) ? configured : resolve(root, configured);
    return { name: path, path, optional: false };
  });
}
