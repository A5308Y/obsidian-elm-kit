import { ItemView, type WorkspaceLeaf } from "obsidian";
import { routeModEnter } from "../ui/mod-enter";
import type { Surface } from "./surface";

export interface ElmItemViewOptions {
  /** Delivers ⌘/Ctrl+Enter to Elm (`Kit.Ui.onModEnter`). */
  modEnter?: boolean;
}

/**
 * A tab that shows one Elm surface. Opening mounts it, opening again refreshes it, and
 * closing destroys it. Something meant for the surface before it exists (a command
 * that opened the view, say) waits in `withSurface` until it does.
 */
export abstract class ElmItemView<S extends Surface> extends ItemView {
  protected surface: S | null = null;
  private waiting: Array<(surface: S) => void> = [];

  constructor(leaf: WorkspaceLeaf, options: ElmItemViewOptions = {}) {
    super(leaf);
    if (options.modEnter) routeModEnter(this);
  }

  /** Starts the Elm program in `node` and returns its surface. */
  protected abstract mount(node: HTMLElement): S;

  /**
   * The node Elm renders into: a fresh child of `contentEl` unless a view overrides it.
   * Elm takes over the node it is given.
   */
  protected elmNode(): HTMLElement {
    this.contentEl.empty();
    return this.contentEl.createDiv();
  }

  override async onOpen(): Promise<void> {
    this.refresh();
  }

  override async onClose(): Promise<void> {
    this.surface?.destroy();
    this.surface = null;
  }

  refresh(): void {
    if (this.surface) {
      void this.surface.refresh?.();
      return;
    }
    const surface = this.mount(this.elmNode());
    this.surface = surface;
    for (const apply of this.waiting.splice(0)) apply(surface);
  }

  /** Runs `apply` on the surface now, or as soon as the view has mounted it. */
  protected withSurface(apply: (surface: S) => void): void {
    if (this.surface) apply(this.surface);
    else this.waiting.push(apply);
  }
}
