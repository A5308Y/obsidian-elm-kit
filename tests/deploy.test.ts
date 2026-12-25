import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error The build tools are plain JavaScript without types.
import { normalizeConfig } from "../tools/config.mjs";
// @ts-expect-error The build tools are plain JavaScript without types.
import { deploy } from "../tools/deploy.mjs";

let root: string;
let config: unknown;
const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

beforeEach(async () => {
  log.mockClear();
  warn.mockClear();
  root = await mkdtemp(join(tmpdir(), "kit-deploy-"));
  for (const vault of ["Test Vault", "Main Vault"]) await mkdir(join(root, vault, ".obsidian"), { recursive: true });
  await writeFile(join(root, "manifest.json"), JSON.stringify({ id: "my-plugin" }));
  await writeFile(join(root, "main.js"), "built");
  await writeFile(join(root, ".vaults.json"), JSON.stringify({ vaults: ["Main Vault"] }));
  config = normalizeConfig({ prefix: "my", name: "My Plugin", elm: { entries: [] } }, root);
});
afterEach(() => rm(root, { recursive: true, force: true }));

const built = (vault: string) => readFile(join(root, vault, ".obsidian/plugins/my-plugin/main.js"), "utf8");
const reloadOf = (vault: string) => ["obsidian", ["plugin:reload", "id=my-plugin"], join(root, vault)];

describe("deploying", () => {
  it("reloads nothing unless asked", async () => {
    const run = vi.fn();
    await deploy(config, { run });
    expect(await built("Main Vault")).toBe("built");
    expect(run).not.toHaveBeenCalled();
  });

  it("reloads the plugin in each vault it updated", async () => {
    const run = vi.fn(async () => ({ stdout: "" }));
    await deploy(config, { reload: true, run });
    expect(run.mock.calls).toEqual([reloadOf("Test Vault"), reloadOf("Main Vault")]);
  });

  it("targets each vault by its working directory when their names match", async () => {
    const other = join("other", "Test Vault");
    await mkdir(join(root, other, ".obsidian"), { recursive: true });
    await writeFile(join(root, ".vaults.json"), JSON.stringify({ vaults: [other] }));
    const run = vi.fn(async () => ({ stdout: "" }));
    await deploy(config, { reload: true, run });
    expect(run.mock.calls).toEqual([reloadOf("Test Vault"), reloadOf(other)]);
  });

  it("leaves out vaults it didn't update", async () => {
    const run = vi.fn(async () => ({ stdout: "" }));
    await deploy(config, { testVaultOnly: true, reload: true, run });
    expect(run.mock.calls).toEqual([reloadOf("Test Vault")]);
    await rm(join(root, "Test Vault"), { recursive: true });
    run.mockClear();
    await deploy(config, { reload: true, run });
    expect(run.mock.calls).toEqual([reloadOf("Main Vault")]);
  });

  it("still succeeds without the command line tool, and says so once", async () => {
    const run = vi.fn(async () => { throw Object.assign(new Error("spawn obsidian ENOENT"), { code: "ENOENT" }); });
    await deploy(config, { reload: true, run });
    expect(await built("Main Vault")).toBe("built");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain("Command line interface");
  });

  it("reports a vault that couldn't be reloaded and goes on with the next", async () => {
    const run = vi.fn(async () => ({ stdout: "" })).mockResolvedValueOnce({ stdout: "Error: Vault not found." });
    await deploy(config, { reload: true, run });
    expect(warn.mock.calls).toEqual([["Not reloaded in Test Vault: Error: Vault not found."]]);
    expect(log).toHaveBeenCalledWith("Reloaded My Plugin in Main Vault.");
  });
});
