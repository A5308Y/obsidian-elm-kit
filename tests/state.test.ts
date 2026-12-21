import { describe, expect, it } from "vitest";
import type { App } from "obsidian";
import { SecretStore, SyncedJsonFile, byKey, mergeKeyed, secretId } from "../src/index";

interface Store {
  done: string[];
}

/** Keys only grow: what either device marked done stays done. */
function mergeDone(base: Store, mine: Store, theirs: Store): Store {
  const merged = mergeKeyed(
    byKey(base.done, (key) => key),
    byKey(mine.done, (key) => key),
    byKey(theirs.done, (key) => key),
    (_base, mineValue) => mineValue,
  );
  return { done: [...merged.keys()].sort() };
}

function device(files: Map<string, string>) {
  let store: Store = { done: [] };
  const app = {
    vault: {
      adapter: {
        read: async (path: string) => {
          const value = files.get(path);
          if (value === undefined) throw new Error("no such file");
          return value;
        },
        write: async (path: string, data: string) => void files.set(path, data),
        exists: async () => true,
        mkdir: async () => undefined,
      },
    },
  } as unknown as App;
  const file = new SyncedJsonFile<Store>(app, {
    path: () => "Plugin/store.json",
    parse: (raw) => raw as Store,
    empty: () => ({ done: [] }),
    merge: mergeDone,
    current: () => store,
    replace: (next) => {
      store = next;
    },
  });
  return {
    file,
    get store() {
      return store;
    },
    set store(next: Store) {
      store = next;
    },
  };
}

describe("a store file written by two devices", () => {
  it("keeps both devices' changes, and each sees the other's after its next write or reload", async () => {
    const files = new Map([["Plugin/store.json", JSON.stringify({ done: [] })]]);
    const phone = device(files);
    const mac = device(files);
    phone.store = await phone.file.load();
    mac.store = await mac.file.load();

    phone.store = { done: ["a"] };
    await phone.file.write(phone.store);
    mac.store = { done: ["b"] };
    await mac.file.write(mac.store);

    expect(JSON.parse(files.get("Plugin/store.json")!)).toEqual({ done: ["a", "b"] });
    expect(mac.store.done).toEqual(["a", "b"]);
    await phone.file.reload();
    expect(phone.store.done).toEqual(["a", "b"]);
  });

  it("writes this device's copy when the file is half-written", async () => {
    const files = new Map([["Plugin/store.json", JSON.stringify({ done: ["a"] })]]);
    const phone = device(files);
    phone.store = await phone.file.load();
    files.set("Plugin/store.json", "{\"done\": [\"a");
    phone.store = { done: ["a", "b"] };
    await phone.file.write(phone.store);
    expect(JSON.parse(files.get("Plugin/store.json")!)).toEqual({ done: ["a", "b"] });
  });
});

describe("secrets", () => {
  function storage() {
    const secrets = new Map<string, string>();
    const app = {
      secretStorage: {
        getSecret: (id: string) => secrets.get(id) ?? null,
        setSecret: (id: string, value: string) => void secrets.set(id, value),
      },
    } as unknown as App;
    return { app, secrets };
  }

  it("reads this device's secret first, then an old settings copy, and moves old copies over", () => {
    const { app, secrets } = storage();
    const legacy: Record<string, string> = { work: "old-pass", home: "" };
    const store = new SecretStore(app, (key) => legacy[key], (key) => secretId("plugin-mail", key));

    expect(store.get("work")).toBe("old-pass");
    expect(store.migrate(["work", "home"])).toBe(1);
    expect(secrets.get("plugin-mail-work")).toBe("old-pass");
    store.set("work", " new ");
    expect(store.get("work")).toBe("new");
    store.forget("work");
    expect(store.has("work")).toBe(false);
  });

  it("makes ids secret storage accepts", () => {
    expect(secretId("Plugin", "01HX_AB")).toBe("plugin-01hx-ab");
  });
});
