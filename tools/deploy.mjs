import { access, copyFile, mkdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

/**
 * Copies the built plugin (`main.js`, `manifest.json`, `styles.css`) into the vaults
 * that test it: the project's own test vault if there is one, and the vaults listed in
 * the vaults file (`{ "vaults": ["/abs/path", "relative/path"] }`, kept out of git).
 * With `testVaultOnly`, only the test vault. Nothing configured means nothing to do.
 */
export async function deploy(config, { testVaultOnly = false } = {}) {
  const root = config.root;
  const manifest = JSON.parse(await readFile(join(root, "manifest.json"), "utf8"));
  if (typeof manifest.id !== "string" || !manifest.id) throw new Error("manifest.json has no id.");
  const artifacts = ["main.js", "manifest.json", "styles.css"].filter((name) => existsSync(join(root, name)));
  const vaults = [];
  if (config.testVault) vaults.push({ name: config.testVault, path: resolve(root, config.testVault), optional: true });
  if (!testVaultOnly && config.vaults) vaults.push(...(await configuredVaults(root, config.vaults)));

  const deployed = new Set();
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
  }
  if (!deployed.size) console.log(`No vaults configured (${config.vaults}); nothing deployed.`);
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
