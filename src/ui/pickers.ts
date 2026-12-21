import { FuzzySuggestModal, type App, type FuzzyMatch, type TFile } from "obsidian";
import { cls } from "../config";

export interface Choice {
  id: string;
  label: string;
}

/** Fuzzy-picks one of a list of labelled choices. */
export class ChoiceModal<C extends Choice = Choice> extends FuzzySuggestModal<C> {
  constructor(app: App, private readonly choices: readonly C[], placeholder: string, private readonly choose: (choice: C) => void) {
    super(app);
    this.setPlaceholder(placeholder);
  }

  getItems(): C[] {
    return [...this.choices];
  }

  getItemText(choice: C): string {
    return choice.label;
  }

  onChooseItem(choice: C): void {
    this.choose(choice);
  }
}

/** Opens a `ChoiceModal`; `choose` runs only when something is picked. */
export function pickChoice<C extends Choice>(app: App, choices: readonly C[], placeholder: string, choose: (choice: C) => void): void {
  new ChoiceModal(app, choices, placeholder, choose).open();
}

/** Fuzzy-picks a file, showing its name and, below it, its folder. */
export class FilePickerModal extends FuzzySuggestModal<TFile> {
  constructor(
    app: App,
    private readonly files: readonly TFile[],
    private readonly choose: (file: TFile) => void,
    placeholder = "Search files…",
  ) {
    super(app);
    this.limit = 50;
    this.setPlaceholder(placeholder);
  }

  getItems(): TFile[] {
    return [...this.files];
  }

  getItemText(file: TFile): string {
    return file.path;
  }

  override renderSuggestion(match: FuzzyMatch<TFile>, el: HTMLElement): void {
    const file = match.item;
    el.createDiv({ text: file.extension === "md" ? file.basename : file.name });
    el.createDiv({ cls: cls("suggestion-meta"), text: file.parent?.path && file.parent.path !== "/" ? file.parent.path : "Vault root" });
  }

  onChooseItem(file: TFile): void {
    this.choose(file);
  }
}

/** Opens a web link in the browser. Only http and https links are opened. */
export function openWebLink(raw: string): void {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Only http and https links can be opened.");
  window.open(url.toString(), "_blank", "noopener,noreferrer");
}
