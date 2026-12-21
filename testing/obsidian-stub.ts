/**
 * The runtime half of the `obsidian` package, for tests.
 *
 * The real package ships types and no runtime entry, because the app supplies the API
 * at load time. That makes anything above the pure rules unloadable under Vitest without
 * a stand-in. This is that stand-in, aliased by `kitTestConfig()`; a plugin that needs
 * more re-exports it from a stub of its own and adds what its tests call.
 *
 * Anything a test has no business reaching for throws rather than pretending: a silent
 * no-op here would look like a passing test of behaviour that never ran. The view and
 * modal classes exist so modules that extend them can load; constructing one throws.
 */

/** Obsidian's own path tidying: forward slashes, no doubles, no leading or trailing slash. */
export function normalizePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part.length > 0)
    .join("/");
}

export class Notice {
  constructor(public readonly message: string | DocumentFragment, public readonly duration?: number) {}

  hide(): void {
    // Nothing is displayed in a test, so there is nothing to hide.
  }
}

export function requestUrl(): never {
  throw new Error("A test reached the network through requestUrl. Inject a fake request instead.");
}

export const Platform = { isDesktopApp: true, isMobile: false, isMacOS: true };

/** Only for `instanceof` checks; tests don't build a vault tree. */
export class TAbstractFile {
  constructor(public readonly path: string) {}
}

export class TFile extends TAbstractFile {}

export class TFolder extends TAbstractFile {}

function unavailable(what: string): never {
  throw new Error(`${what} is not available in tests. Test the rules and the surface, not Obsidian's UI.`);
}

export class Component {
  constructor() {
    unavailable("Component");
  }
}

export class ItemView extends Component {}

export class MarkdownRenderChild extends Component {}

export class Modal {
  constructor() {
    unavailable("Modal");
  }
}

export class FuzzySuggestModal<T> extends Modal {
  declare readonly item?: T;
}

export class Setting {
  constructor() {
    unavailable("Setting");
  }
}

export class Scope {
  constructor() {
    unavailable("Scope");
  }
}
