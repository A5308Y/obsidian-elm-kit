/**
 * The shapes of a compiled Elm program as the host sees it. `obsidian-elm build-elm`
 * writes `elm-runtime.d.ts` in these terms, one entry per compiled module, so an Elm
 * import type-checks without `@ts-expect-error`.
 */

/** A port Elm sends on (`port x : Value -> Cmd msg`); the host listens. */
export interface OutPort<T = unknown> {
  subscribe(listener: (value: T) => void): void;
  unsubscribe(listener: (value: T) => void): void;
}

/** A port Elm listens on (`port x : (Value -> msg) -> Sub msg`); the host sends. */
export interface InPort<T = unknown> {
  send(value: T): void;
}

export interface ElmApp<Ports = Record<string, OutPort | InPort>> {
  ports: Ports;
}

export interface ElmProgram<Ports = Record<string, OutPort | InPort>> {
  init(options?: { node?: HTMLElement; flags?: unknown }): ElmApp<Ports>;
}
