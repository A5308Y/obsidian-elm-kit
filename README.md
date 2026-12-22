# obsidian-elm-kit

The shared half of Obsidian plugins whose views are written in Elm. It holds:

- **the TypeScript host:** mounting Elm in views, modals and rendered blocks, the command
  envelope, and the helpers every such plugin needs;
- **the matching Elm modules** (`Kit.*`);
- **base styles** (`css/base.css`), with the look the plugins share;
- **the build:** `obsidian-elm` compiles Elm with typed ports, writes the styles,
  type-checks, bundles and deploys to vaults.

Rules for plugins built on it are in [CLAUDE.md](CLAUDE.md).

## Using it in a plugin

```json
"devDependencies": {
  "obsidian-elm-kit": "github:<owner>/obsidian-elm-kit#v0.1.0",
  "esbuild": "^0.28.2",
  "obsidian": "^1.13.1",
  "typescript": "^5.9.3",
  "vitest": "^5.0.1"
},
"scripts": {
  "dev": "obsidian-elm dev",
  "build": "obsidian-elm build",
  "deploy": "obsidian-elm build --deploy",
  "deploy:reload": "obsidian-elm build --deploy --reload",
  "test": "obsidian-elm elm-config && vitest run && elm-test"
}
```

`--reload` reloads the plugin in every vault the deploy updated. It needs Obsidian's command
line tool (Settings → General → Command line interface), and starts Obsidian if it isn't
running.

esbuild bundles the kit into the plugin's `main.js`, so plugins don't share it at runtime
and each can be on its own version. The kit ships TypeScript; esbuild compiles it and the
plugin's `tsc` checks it.

`obsidian-elm.config.mjs`:

```js
export default {
  prefix: "dg",                        // classes and events: dg-flat-button, dg-mod-enter
  name: "Dragonglass",                 // notices, logs
  entry: "src/main.ts",
  elm: { entries: ["src/elm/Board.elm", "src/elm/Inbox.elm"] },
  styles: "src/styles.css",            // base.css (prefixed) + this → styles.css
  define: { __DRAGONGLASS_BUILD__: "build-time" },
  // Optional: outfile, externals, minify, typecheck, vaults (".vaults.json"),
  // testVault ("Test Vault"), elm.generated (".generated"), elm.home (".elm-home", or
  // null for ~/.elm), hooks: { beforeBuild({ production }) }.
};
```

`elm.json`:

```json
"source-directories": ["src/elm", "node_modules/obsidian-elm-kit/elm", ".generated/elm"]
```

It needs `elm/browser`, `elm/core`, `elm/html` and `elm/json` as direct dependencies.

`.gitignore`: `.generated/`, `main.js`, `styles.css`, `.vaults.json`.

`tsconfig.json` (`compilerOptions`), so the plugin and a linked kit share one `obsidian`:

```json
"baseUrl": ".",
"paths": { "obsidian": ["node_modules/obsidian"] }
```

`vitest.config.ts`:

```ts
import { defineConfig, mergeConfig } from "vitest/config";
import { kitTestConfig } from "obsidian-elm-kit/testing/vitest";
export default mergeConfig(kitTestConfig(), defineConfig({ test: { dir: "./tests" } }));
```

### A view

```ts
import { ElmItemView, ElmSurface, assertNever, configureKit, parserFor } from "obsidian-elm-kit";
import { Elm } from "../.generated/elm-runtime.js";

class BoardSurface extends ElmSurface<BoardEvent> {
  constructor(node: HTMLElement, private readonly services: Services) {
    super("Board");
    const app = Elm.Board.init({ node, flags: services.snapshot() });
    this.connect<BoardCommand>({
      fromHost: app.ports.boardFromHost,
      toHost: app.ports.boardToHost,
      commands: { parse: parserFor(isBoardCommand), execute: (command) => this.execute(command) },
    });
    this.listen(services.subscribe(() => this.refresh()));   // dropped on destroy
  }
  refresh(): void { this.send({ type: "snapshot", snapshot: this.services.snapshot() }); }
  private async execute(command: BoardCommand): Promise<unknown> {
    switch (command.type) { /* … */ default: return assertNever(command); }
  }
}

export class BoardView extends ElmItemView<BoardSurface> {
  constructor(leaf: WorkspaceLeaf, private readonly services: Services) { super(leaf, { modEnter: true }); }
  getViewType() { return "my-board"; }
  getDisplayText() { return "Board"; }
  protected mount(node: HTMLElement) { return new BoardSurface(node, this.services); }
}

// main.ts, onload():
configureKit({ pluginId: this.manifest.id, name: "Dragonglass", prefix: "dg" });
```

On the Elm side, `Kit.Host` issues and resolves requests and wraps commands; `Kit.Ui`
has the accessible-name helpers, `flat`, `cls` and `onModEnter`. See `example/` for a
complete, minimal plugin.

## Working on the kit and a plugin together

In the plugin: `npm link ../obsidian-elm-kit` (or `npm i file:../obsidian-elm-kit`).
`obsidian-elm dev` also rebuilds when the kit's Elm modules or base styles change. Before
committing, go back to the tag: `npm i github:<owner>/obsidian-elm-kit#vX.Y.Z`.

## Releasing

1. `npm test` (type check, Vitest, elm-test, and a build of `example/`).
2. Note the change in `CHANGELOG.md`, bump `version` in `package.json`, tag `vX.Y.Z`, push.
3. In each plugin: `npm i github:<owner>/obsidian-elm-kit#vX.Y.Z`, then `npm run build`.
   Dependabot opens these PRs once the plugin's repository has it configured.
