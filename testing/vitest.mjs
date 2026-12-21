import { fileURLToPath } from "node:url";

/**
 * The Vitest settings every plugin needs for the kit, to merge into its own:
 *
 *     import { defineConfig, mergeConfig } from "vitest/config";
 *     import { kitTestConfig } from "obsidian-elm-kit/testing/vitest";
 *     export default mergeConfig(kitTestConfig(), defineConfig({ test: { dir: "./tests" } }));
 *
 * - `obsidian` is types-only, so it is aliased to a runtime stub (or `stub`, a plugin's
 *   own stub that re-exports the kit's and adds to it).
 * - The kit ships TypeScript; Node won't strip types below `node_modules`, so Vitest is
 *   told to compile it like the plugin's own code.
 */
export function kitTestConfig({ stub } = {}) {
  return {
    resolve: {
      alias: {
        obsidian: stub ?? fileURLToPath(new URL("./obsidian-stub.ts", import.meta.url)),
      },
    },
    test: {
      server: { deps: { inline: [/obsidian-elm-kit/] } },
    },
  };
}
