import { MarkdownRenderChild, Modal, type App } from "obsidian";
import { cls } from "../config";
import { routeModEnter } from "../ui/mod-enter";
import type { Surface } from "./surface";

export interface ElmModalOptions {
  /** Delivers ⌘/Ctrl+Enter to Elm (`Kit.Ui.onModEnter`). */
  modEnter?: boolean;
}

/**
 * A modal that shows one Elm surface. Its classes are `<prefix>-modal-shell` on the
 * modal and `<prefix>-modal` on the content (styled in `base.css`). Elm closes it
 * through a command whose handler calls `this.close()`.
 */
export abstract class ElmModal<S extends Surface> extends Modal {
  protected surface: S | null = null;

  constructor(app: App, private readonly elmOptions: ElmModalOptions = {}) {
    super(app);
  }

  protected abstract mount(node: HTMLElement): S;

  /** Called after the modal closed, however it was closed. */
  protected dismissed(): void {}

  override onOpen(): void {
    this.modalEl.addClass(cls("modal-shell"));
    this.contentEl.addClass(cls("modal"));
    if (this.elmOptions.modEnter) routeModEnter(this);
    this.surface = this.mount(this.contentEl.createDiv());
  }

  override onClose(): void {
    this.surface?.destroy();
    this.surface = null;
    this.dismissed();
  }
}

/**
 * An Elm surface inside rendered Markdown, e.g. for a code block processor
 * (`registerMarkdownCodeBlockProcessor`): it lives as long as the rendered block.
 */
export abstract class ElmRenderChild<S extends Surface> extends MarkdownRenderChild {
  protected surface: S | null = null;

  protected abstract mount(node: HTMLElement): S;

  override onload(): void {
    this.surface = this.mount(this.containerEl.createDiv());
  }

  override onunload(): void {
    this.surface?.destroy();
    this.surface = null;
  }
}
