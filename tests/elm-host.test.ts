import { beforeEach, describe, expect, it, vi } from "vitest";

const notices = vi.hoisted(() => [] as string[]);

vi.mock("obsidian", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  Notice: class {
    constructor(message: string) {
      notices.push(message);
    }
  },
}));

import {
  ElmCore,
  ElmSurface,
  configureKit,
  parseCommandEnvelope,
  parserFor,
  subscribeElmCommands,
  type ElmCommandEnvelope,
  type ElmCommandResultEvent,
  type InPort,
  type OutPort,
} from "../src/index";

interface TestCommand {
  type: "run";
  value: string;
}

const isTestCommand = (value: unknown): value is TestCommand =>
  Boolean(value) && typeof value === "object" && (value as { type?: unknown }).type === "run";

function parser(value: unknown): ElmCommandEnvelope<TestCommand> | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<ElmCommandEnvelope<TestCommand>>;
  return candidate.requestId && candidate.command?.type === "run"
    ? candidate as ElmCommandEnvelope<TestCommand>
    : null;
}

function fakeOutPort(): { port: OutPort; emit(value: unknown): void; subscribed(): boolean } {
  let listener: ((value: unknown) => void) | null = null;
  return {
    port: {
      subscribe(next) {
        listener = next;
      },
      unsubscribe(current) {
        if (listener === current) listener = null;
      },
    },
    emit(value) {
      listener?.(value);
    },
    subscribed() {
      return listener !== null;
    },
  };
}

function fakeInPort(): InPort & { sent: unknown[] } {
  const sent: unknown[] = [];
  return { sent, send: (value) => void sent.push(value) };
}

beforeEach(() => {
  notices.length = 0;
  configureKit({ pluginId: "test-plugin", name: "Test Plugin", prefix: "tp" });
});

describe("Elm command host", () => {
  it("owns subscription, execution, reply, and teardown", async () => {
    const outgoing = fakeOutPort();
    const replies: ElmCommandResultEvent[] = [];
    const execute = vi.fn(async (command: TestCommand) => command.value.toUpperCase());
    const unsubscribe = subscribeElmCommands({
      port: outgoing.port,
      parse: parser,
      execute,
      reply: (event) => replies.push(event),
      surface: "Test",
      failureMessage: "Failed.",
    });

    outgoing.emit({ requestId: "request-1", command: { type: "run", value: "done" } });
    await vi.waitFor(() => expect(replies).toEqual([
      { type: "command-result", requestId: "request-1", ok: true, value: "DONE" },
    ]));
    expect(execute).toHaveBeenCalledWith({ type: "run", value: "done" });

    unsubscribe();
    expect(outgoing.subscribed()).toBe(false);
  });

  it("reports failures and ignores invalid messages, in the plugin's name", async () => {
    const outgoing = fakeOutPort();
    const replies: ElmCommandResultEvent[] = [];
    subscribeElmCommands<TestCommand>({
      port: outgoing.port,
      parse: parser,
      execute: async () => {
        throw new Error("Operation failed.");
      },
      reply: (event) => replies.push(event),
      surface: "Test",
    });

    outgoing.emit({ requestId: "invalid" });
    outgoing.emit({ requestId: "request-2", command: { type: "run", value: "fail" } });

    await vi.waitFor(() => expect(replies).toEqual([
      { type: "command-result", requestId: "request-2", ok: false, error: "Operation failed." },
    ]));
    expect(notices).toEqual([
      "Test Plugin ignored an invalid Elm command.",
      "Operation failed.",
    ]);
  });
});

describe("the envelope", () => {
  it("accepts only the current protocol version and a valid command", () => {
    const parse = parserFor(isTestCommand);
    const command = { type: "run", value: "x" };
    expect(parse({ protocolVersion: 2, requestId: "1", command })).toEqual({ protocolVersion: 2, requestId: "1", command });
    expect(parse({ protocolVersion: 1, requestId: "1", command })).toBeNull();
    expect(parse({ protocolVersion: 2, requestId: 1, command })).toBeNull();
    expect(parseCommandEnvelope({ protocolVersion: 2, requestId: "1", command: { type: "other" } }, isTestCommand)).toBeNull();
    expect(parse([])).toBeNull();
  });
});

type TestEvent = { type: "count"; count: number };

class CounterSurface extends ElmSurface<TestEvent> {
  readonly ran: string[] = [];

  constructor(fromHost: InPort, toHost: OutPort, listen: () => () => void) {
    super("Counter");
    this.connect<TestCommand>({
      fromHost,
      toHost,
      commands: { parse: parserFor(isTestCommand), execute: (command) => void this.ran.push(command.value) },
    });
    this.listen(listen());
  }

  load(count: number, delay: number): Promise<void> {
    return this.latest(
      () => new Promise<number>((resolve) => setTimeout(() => resolve(count), delay)),
      (loaded) => this.send({ type: "count", count: loaded }),
    );
  }
}

describe("a surface", () => {
  it("answers commands, sends events, and on destroy says closed once, then nothing", async () => {
    const fromHost = fakeInPort();
    const toHost = fakeOutPort();
    const stopped = vi.fn();
    const surface = new CounterSurface(fromHost, toHost.port, () => stopped);

    toHost.emit({ protocolVersion: 2, requestId: "7", command: { type: "run", value: "go" } });
    await vi.waitFor(() => expect(fromHost.sent).toEqual([{ type: "command-result", requestId: "7", ok: true }]));
    expect(surface.ran).toEqual(["go"]);

    surface.send({ type: "count", count: 1 });
    surface.destroy();
    surface.destroy();
    surface.send({ type: "count", count: 2 });

    expect(fromHost.sent.slice(1)).toEqual([{ type: "count", count: 1 }, { type: "closed" }]);
    expect(stopped).toHaveBeenCalledTimes(1);
    expect(toHost.subscribed()).toBe(false);
    expect(surface.closed).toBe(true);
  });

  it("applies only the latest of several slow loads, and none after closing", async () => {
    const fromHost = fakeInPort();
    const surface = new CounterSurface(fromHost, fakeOutPort().port, () => () => undefined);
    await Promise.all([surface.load(1, 20), surface.load(2, 1)]);
    expect(fromHost.sent).toEqual([{ type: "count", count: 2 }]);

    const late = surface.load(3, 5);
    surface.destroy();
    await late;
    expect(fromHost.sent).toEqual([{ type: "count", count: 2 }, { type: "closed" }]);
  });
});

describe("an Elm core", () => {
  interface Api {
    double: { payload: { n: number }; result: number };
  }

  function fakeWorker() {
    const responses = fakeOutPort();
    const requests: InPort = {
      send: (value) => {
        const { id, payload } = value as { id: number; payload: { n: number } };
        queueMicrotask(() => responses.emit(payload.n < 0 ? { id, error: "negative" } : { id, ok: payload.n * 2 }));
      },
    };
    return { coreRequests: requests, coreResponses: responses.port };
  }

  it("turns each operation into a promise", async () => {
    const core = new ElmCore<Api>(fakeWorker(), { requests: "coreRequests", responses: "coreResponses" });
    await expect(core.call("double", { n: 4 })).resolves.toBe(8);
    await expect(core.call("double", { n: -1 })).rejects.toThrow("negative");
  });

  it("says which ports are missing", () => {
    expect(() => new ElmCore<Api>({})).toThrow(/"requests" and "responses"/);
  });
});
