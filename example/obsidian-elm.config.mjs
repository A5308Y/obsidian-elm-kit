export default {
  prefix: "ex",
  name: "Elm Kit Example",
  entry: "src/main.ts",
  elm: { entries: ["src/elm/Counter.elm"], home: null },
  styles: "src/styles.css",
  define: { __EXAMPLE_BUILD__: "build-time" },
};
