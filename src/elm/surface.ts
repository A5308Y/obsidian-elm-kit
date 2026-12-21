import { subscribeElmCommands, type CommandBridgeOptions } from "./commands";
import type { InPort, OutPort } from "./ports";
import type { ElmClosedEvent, ElmCommandEnvelope, ElmCommandResultEvent } from "./protocol";

/** What a view, modal or rendered block holds: something it can refresh and must destroy. */
export interface Surface {
  destroy(): void;
  refresh?(): void | Promise<void>;
}

export interface SurfaceCommands<C> {
  parse(value: unknown): ElmCommandEnvelope<C> | null;
  execute(command: C): Promise<unknown> | unknown;
  failureMessage?: string;
  notifyErrors?: CommandBridgeOptions<C>["notifyErrors"];
}

export interface SurfacePorts<C> {
  /** The port Elm listens on; events and command results go here. */
  fromHost?: InPort<never>;
  /** The port Elm sends commands on. */
  toHost?: OutPort;
  commands?: SurfaceCommands<C>;
}

/**
 * One running Elm program and everything the host keeps for it: its ports, the
 * listeners to drop when it closes, and the guard that stops anything being sent to
 * a program whose view is gone.
 *
 * Elm can't stop a program: when its view closes, it keeps running unseen, and a
 * `Time.every` goes on ticking and redrawing until Obsidian quits. `destroy` therefore
 * sends `{ type: "closed" }` first, which the program reads with `Kit.Host.isClosing`
 * to turn its subscriptions off. It never empties the node Elm renders into: a redraw
 * already queued would fail on the missing nodes and retry on every frame.
 *
 * `Event` is what the surface sends to Elm besides command results.
 */
export abstract class ElmSurface<Event = never> implements Surface {
  private fromHost: InPort<never> | null = null;
  private readonly cleanups: Array<() => void> = [];
  private version = 0;
  private isClosed = false;

  /** `name` labels the surface in the timing log. */
  constructor(protected readonly name: string) {}

  get closed(): boolean {
    return this.isClosed;
  }

  /**
   * Wires the program's ports: events go to `fromHost`; commands arriving on `toHost`
   * are parsed, run and answered there. Call once, right after `init`.
   */
  protected connect<C>(ports: SurfacePorts<C>): void {
    if (ports.fromHost) this.fromHost = ports.fromHost;
    const commands = ports.commands;
    if (ports.toHost && commands) {
      this.listen(subscribeElmCommands<C>({
        port: ports.toHost,
        parse: (value) => commands.parse(value),
        execute: (command) => commands.execute(command),
        reply: (event) => this.deliver(event),
        surface: this.name,
        ...(commands.failureMessage === undefined ? {} : { failureMessage: commands.failureMessage }),
        ...(commands.notifyErrors === undefined ? {} : { notifyErrors: commands.notifyErrors }),
      }));
    }
  }

  /** Sends an event to Elm, unless the surface is closed or not connected yet. */
  send(event: Event): void {
    this.deliver(event);
  }

  /** Keeps an unsubscriber to call when the surface is destroyed. */
  protected listen(unsubscribe: () => void): void {
    if (this.isClosed) unsubscribe();
    else this.cleanups.push(unsubscribe);
  }

  /**
   * Loads something slow and applies it, unless a newer call started meanwhile or the
   * surface closed: the latest refresh wins, however the loads finish.
   */
  protected async latest<T>(load: () => Promise<T> | T, apply: (value: T) => void): Promise<void> {
    const version = ++this.version;
    const value = await load();
    if (version === this.version && !this.isClosed) apply(value);
  }

  destroy(): void {
    if (this.isClosed) return;
    this.deliver({ type: "closed" });
    this.isClosed = true;
    for (const cleanup of this.cleanups.splice(0).reverse()) {
      try {
        cleanup();
      } catch (error) {
        console.error(error);
      }
    }
  }

  private deliver(event: Event | ElmCommandResultEvent | ElmClosedEvent): void {
    if (!this.isClosed) (this.fromHost as InPort<unknown> | null)?.send(event);
  }
}
