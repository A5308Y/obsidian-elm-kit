import { Plugin, type WorkspaceLeaf } from "obsidian";
import {
  ElmItemView,
  ElmSurface,
  ErrorBar,
  assertNever,
  configureKit,
  hasCommandType,
  parserFor,
  showUndoNotice,
} from "obsidian-elm-kit";
import { Elm } from "../.generated/elm-runtime.js";

const VIEW_TYPE = "elm-kit-example";

type CounterCommand = { type: "save"; count: number } | { type: "reset" };
type CounterEvent = { type: "saved"; count: number };

const isCounterCommand = (value: unknown): value is CounterCommand => hasCommandType(["save", "reset"], value);

/** The host side of `Counter.elm`: it keeps the count Elm saves. */
class CounterSurface extends ElmSurface<CounterEvent> {
  constructor(node: HTMLElement, private readonly plugin: ExamplePlugin) {
    super("Counter");
    const app = Elm.Counter.init({ node, flags: { count: plugin.count } });
    this.connect<CounterCommand>({
      fromHost: app.ports.counterFromHost,
      toHost: app.ports.counterToHost,
      commands: { parse: parserFor(isCounterCommand), execute: (command) => this.execute(command) },
    });
  }

  private execute(command: CounterCommand): void {
    switch (command.type) {
      case "save":
        this.plugin.count = command.count;
        this.send({ type: "saved", count: command.count });
        return;
      case "reset": {
        const before = this.plugin.count;
        this.plugin.count = 0;
        this.send({ type: "saved", count: 0 });
        showUndoNotice("Counter reset.", async () => {
          this.plugin.count = before;
          this.send({ type: "saved", count: before });
        });
        return;
      }
      default:
        assertNever(command);
    }
  }
}

class CounterView extends ElmItemView<CounterSurface> {
  constructor(leaf: WorkspaceLeaf, private readonly plugin: ExamplePlugin) {
    super(leaf, { modEnter: true });
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return "Elm Kit Example";
  }

  protected mount(node: HTMLElement): CounterSurface {
    return new CounterSurface(node, this.plugin);
  }
}

export default class ExamplePlugin extends Plugin {
  count = 0;

  async onload(): Promise<void> {
    configureKit({ pluginId: this.manifest.id, name: "Elm Kit Example", prefix: "ex" });
    new ErrorBar(this.app, [VIEW_TYPE]).register(this);
    this.registerView(VIEW_TYPE, (leaf) => new CounterView(leaf, this));
    this.addCommand({
      id: "open",
      name: "Open the counter",
      callback: () => void this.app.workspace.getLeaf("tab").setViewState({ type: VIEW_TYPE, active: true }),
    });
  }
}
