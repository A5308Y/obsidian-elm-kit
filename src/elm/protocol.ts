/**
 * The envelope between Elm and its host. Elm sends every command as
 * `{ protocolVersion, requestId, command }` (`Kit.Host.envelope`), and the host answers
 * each one with exactly one `command-result` for that id (`Kit.Host.outcomeDecoder`).
 * What a command is stays with each plugin; this is only the wrapping.
 */

/** Must equal `Kit.Host.protocolVersion`; both ship in the same kit tag. */
export const PROTOCOL_VERSION = 2;

export interface ElmCommandEnvelope<C> {
  protocolVersion: number;
  requestId: string;
  command: C;
}

export type ElmCommandResultEvent =
  | { type: "command-result"; requestId: string; ok: true; value?: unknown }
  | { type: "command-result"; requestId: string; ok: false; error: string };

/** Sent as a view closes, so its Elm program switches off its timers (`Kit.Host.isClosing`). */
export type ElmClosedEvent = { type: "closed" };

export type CommandValidator<C> = (value: unknown) => value is C;

export function parseCommandEnvelope<C>(value: unknown, validator: CommandValidator<C>): ElmCommandEnvelope<C> | null {
  if (!isRecord(value)) return null;
  const candidate = value as Partial<ElmCommandEnvelope<unknown>>;
  if (candidate.protocolVersion !== PROTOCOL_VERSION || typeof candidate.requestId !== "string") return null;
  if (!validator(candidate.command)) return null;
  return candidate as ElmCommandEnvelope<C>;
}

export function parserFor<C>(validator: CommandValidator<C>): (value: unknown) => ElmCommandEnvelope<C> | null {
  return (value) => parseCommandEnvelope(value, validator);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function isOneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

/** A command with one of the given `type`s, for surfaces that check the rest in `execute`. */
export function hasCommandType<T extends string>(types: readonly T[], value: unknown): value is { type: T } {
  return isRecord(value) && isOneOf(types, value.type);
}
