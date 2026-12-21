import type { InPort, OutPort } from "./ports";

/** An operation of an Elm core: what it takes and what it gives. */
export interface CoreOperation {
  payload: unknown;
  result: unknown;
}

export interface CoreRequest {
  id: number;
  op: string;
  payload: unknown;
}

export interface CoreResponse {
  id: number;
  ok?: unknown;
  error?: string;
}

/**
 * A headless Elm program (`Platform.worker`) used as an async function per operation,
 * so rules written in Elm also serve commands that have no view.
 *
 * The worker answers each `{ id, op, payload }` on `requests` with `{ id, ok }` or
 * `{ id, error }` on `responses`. `Api` maps each op to its payload and result:
 *
 *     interface Api { roll: { payload: { seed: number }; result: string } }
 *     const core = new ElmCore<Api>(Elm.Core.init({ flags }).ports, { requests: "coreRequests", responses: "coreResponses" });
 */
export class ElmCore<Api extends { [Op in keyof Api]: CoreOperation }> {
  private readonly requests: InPort<CoreRequest>;
  private readonly pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>();
  private nextId = 1;

  constructor(ports: object, names: { requests: string; responses: string } = { requests: "requests", responses: "responses" }) {
    const all = ports as Record<string, unknown>;
    const requests = all[names.requests] as InPort<CoreRequest> | undefined;
    const responses = all[names.responses] as OutPort | undefined;
    if (!requests || !responses) {
      throw new Error(`The Elm core has no ports "${names.requests}" and "${names.responses}". Elm drops ports a program never uses.`);
    }
    this.requests = requests;
    responses.subscribe((value) => this.receive(value as CoreResponse));
  }

  call<Op extends keyof Api & string>(op: Op, payload: Api[Op]["payload"]): Promise<Api[Op]["result"]> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      this.requests.send({ id, op, payload });
    });
  }

  private receive({ id, ok, error }: CoreResponse): void {
    const call = this.pending.get(id);
    if (!call) return;
    this.pending.delete(id);
    if (error !== undefined) call.reject(new Error(error));
    else call.resolve(ok);
  }
}
