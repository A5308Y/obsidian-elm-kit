import { Notice } from "obsidian";
import { kitConfig } from "../config";
import { logTiming, timingLog } from "../utils/timing";
import type { OutPort } from "./ports";
import type { ElmCommandEnvelope, ElmCommandResultEvent } from "./protocol";

export interface CommandBridgeOptions<C> {
  port: OutPort;
  parse(value: unknown): ElmCommandEnvelope<C> | null;
  execute(command: C): Promise<unknown> | unknown;
  reply(event: ElmCommandResultEvent): void;
  /** The error when a command fails with something other than an `Error`. */
  failureMessage?: string;
  /** Whether a failure also shows a notice; per command, for views that report some failures themselves. */
  notifyErrors?: boolean | ((command: C) => boolean);
  /** The view's name in the timing log. */
  surface: string;
}

/**
 * The request/reply lifecycle every Elm surface shares: parse the envelope, run the
 * command, answer with exactly one `command-result`, and say so when it failed.
 * Returns the unsubscriber to call when the surface closes.
 */
export function subscribeElmCommands<C>(options: CommandBridgeOptions<C>): () => void {
  const listener = (value: unknown): void => {
    void receiveElmCommand(value, options);
  };
  options.port.subscribe(listener);
  return () => options.port.unsubscribe(listener);
}

async function receiveElmCommand<C>(value: unknown, options: CommandBridgeOptions<C>): Promise<void> {
  const envelope = options.parse(value);
  if (!envelope) {
    new Notice(`${kitConfig().name} ignored an invalid Elm command.`);
    return;
  }
  const start = timingLog() ? performance.now() : 0;
  const type = (envelope.command as { type?: unknown }).type;
  try {
    const result = await options.execute(envelope.command);
    if (start) logTiming(`${options.surface}: ${String(type)}`, performance.now() - start);
    options.reply({
      type: "command-result",
      requestId: envelope.requestId,
      ok: true,
      ...(result === undefined ? {} : { value: result }),
    });
  } catch (error) {
    if (start) logTiming(`${options.surface}: ${String(type)} failed`, performance.now() - start);
    const message = error instanceof Error ? error.message : options.failureMessage ?? "That didn't work.";
    options.reply({ type: "command-result", requestId: envelope.requestId, ok: false, error: message });
    const notify = typeof options.notifyErrors === "function" ? options.notifyErrors(envelope.command) : options.notifyErrors !== false;
    if (notify) new Notice(message);
  }
}

/** For the `default` of a command `switch`: the compiler proves every command is handled. */
export function assertNever(value: never): never {
  throw new Error(`Unhandled Elm command: ${JSON.stringify(value)}`);
}
