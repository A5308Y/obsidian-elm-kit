import { describe, expect, it } from "vitest";
// @ts-expect-error The build tools are plain JavaScript without types.
import { assertUniquePorts, kitConfigModule, parseMain, runtimeTypes } from "../tools/build-elm.mjs";
// @ts-expect-error The build tools are plain JavaScript without types.
import { normalizeConfig } from "../tools/config.mjs";
// @ts-expect-error The build tools are plain JavaScript without types.
import { baseCss } from "../tools/css.mjs";

interface Main {
  label: string;
  module: string;
  ports: Array<{ name: string; direction: "in" | "out" }>;
}

const parse = parseMain as (source: string, label: string) => Main;

describe("reading Elm mains", () => {
  it("finds the module and its ports with their direction", () => {
    const main = parse(
      [
        "port module Board.Main exposing (main)",
        "port boardToHost : Value -> Cmd msg",
        "port boardFromHost : (Value -> msg) -> Sub msg",
      ].join("\n"),
      "Board.elm",
    );
    expect(main).toEqual({
      label: "Board.elm",
      module: "Board.Main",
      ports: [{ name: "boardToHost", direction: "out" }, { name: "boardFromHost", direction: "in" }],
    });
  });

  it("refuses a port name two mains share", () => {
    const one = parse("port module A exposing (main)\nport toHost : Value -> Cmd msg", "A.elm");
    const two = parse("port module B exposing (main)\nport toHost : Value -> Cmd msg", "B.elm");
    expect(() => assertUniquePorts([one, two])).toThrow(/declared by both A.elm and B.elm/);
  });

  it("types each program's init and ports, nested by module name", () => {
    const types = (runtimeTypes as (mains: Main[]) => string)([
      parse("port module Core exposing (main)\nport requests : (Value -> msg) -> Sub msg\nport responses : Value -> Cmd msg", "Core.elm"),
      parse("module Views.Board exposing (main)", "Views/Board.elm"),
    ]);
    expect(types).toContain("import type { InPort, OutPort } from \"obsidian-elm-kit\";");
    expect(types).toMatch(/Core: \{\s+init\(options\?: \{ node\?: HTMLElement; flags\?: unknown \}\)/);
    expect(types).toContain("requests: InPort<unknown>;");
    expect(types).toContain("responses: OutPort<unknown>;");
    expect(types).toMatch(/Views: \{\s+Board: \{/);
  });
});

describe("the prefix", () => {
  it("is written into Kit.Config for Elm", () => {
    const source = (kitConfigModule as (prefix: string, name: string) => string)("dg", "Drägon \"glass\"");
    expect(source).toContain("prefix =\n    \"dg\"");
    expect(source).toContain("name =\n    \"Drägon \\\"glass\\\"\"");
  });

  it("replaces every placeholder in the base styles", () => {
    const css = (baseCss as (prefix: string) => string)("sf");
    expect(css).toContain(".sf-flat-button {");
    expect(css).toContain("--sf-hover-tint");
    expect(css).not.toContain("{{prefix}}");
  });

  it("must be lowercase letters, and the config names its Elm mains", () => {
    const normalize = normalizeConfig as (raw: unknown, root: string) => Record<string, unknown>;
    expect(() => normalize({ prefix: "DG", name: "X", elm: { entries: [] } }, "/p")).toThrow(/prefix/);
    expect(() => normalize({ prefix: "dg", name: "X" }, "/p")).toThrow(/elm.entries/);
    expect(normalize({ prefix: "dg", name: "X", elm: { entries: ["src/elm/A.elm"] } }, "/p")).toMatchObject({
      entry: "src/main.ts",
      elm: { generated: ".generated", home: ".elm-home", watch: ["src/elm"] },
      vaults: ".vaults.json",
    });
  });
});
