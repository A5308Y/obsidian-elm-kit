import { defineConfig, mergeConfig } from "vitest/config";
import { kitTestConfig } from "./testing/vitest.mjs";

export default mergeConfig(kitTestConfig(), defineConfig({ test: { include: ["tests/**/*.test.ts"] } }));
