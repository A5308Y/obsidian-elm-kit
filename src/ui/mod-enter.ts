import { ItemView, Scope, type App } from "obsidian";
import { cls } from "../config";

/** What Elm listens to for ⌘/Ctrl+Enter (`Kit.Ui.onModEnter`): `<prefix>-mod-enter`. */
export function modEnterEvent(): string {
  return cls("mod-enter");
}

/** A view or modal: something with its own key scope and content. */
interface ScopedContainer {
  app: App;
  scope: Scope | null;
  contentEl: HTMLElement;
}

/**
 * Delivers ⌘/Ctrl+Enter inside a view or modal to the field that has focus.
 *
 * Obsidian binds Mod+Enter globally ("Open link under cursor in new tab") and its
 * keymap takes the key press before it reaches the page, so a field listening for
 * keydown never sees ⌘+Enter on a Mac. The container's own scope claims the chord
 * first. Ctrl+Enter on a Mac is not Mod and arrives as an ordinary key press, so a
 * listener on the content covers it; a press the scope already took is marked handled
 * and skipped there, so no chord is delivered twice.
 */
export function routeModEnter(container: ScopedContainer): void {
  const eventName = modEnterEvent();
  const scope = new Scope(container.app.scope);
  scope.register(["Mod"], "Enter", (evt) => {
    if (!(evt.target instanceof HTMLElement) || !container.contentEl.contains(evt.target)) return;
    evt.target.dispatchEvent(new CustomEvent(eventName, { bubbles: true }));
    return false;
  });
  container.scope = scope;
  const onKeyDown = (evt: KeyboardEvent): void => {
    if (evt.key !== "Enter" || !(evt.ctrlKey || evt.metaKey) || evt.defaultPrevented) return;
    evt.preventDefault();
    evt.target?.dispatchEvent(new CustomEvent(eventName, { bubbles: true }));
  };
  if (container instanceof ItemView) container.registerDomEvent(container.contentEl, "keydown", onKeyDown);
  // A modal's content goes with it when it closes, and its listener with it.
  else container.contentEl.addEventListener("keydown", onKeyDown);
}
