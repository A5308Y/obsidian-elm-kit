# obsidian-elm-kit: rules for plugins with Elm views

These rules hold in every plugin built on the kit. A plugin's own CLAUDE.md links
here and adds only what is its own. `<p>` is the plugin's prefix (`prefix` in
`obsidian-elm.config.mjs`, e.g. `dg`).

## How a plugin is put together

- Rules live in pure modules (TypeScript or Elm) with tests; Elm renders and keeps view
  state; the host (TypeScript) does the effects: vault, settings, network, notices.
- Each Elm main is a surface: an `ElmSurface` subclass starts it (`Elm.X.init`), wires its
  ports with `connect`, runs its commands, and sends it events. Views extend
  `ElmItemView`, modals `ElmModal`, rendered blocks `ElmRenderChild`.
- Elm sends commands in `Kit.Host.envelope`; the host answers each with exactly one
  `command-result` (`connect`'s `commands` does this). Adding a command touches three
  places: the Elm encoder, the plugin's command type and validator, and `execute`.
- A headless Elm program is an `ElmCore`: one promise per operation.
- All Elm mains compile into one bundle, so port names must be unique across them
  (the build checks). Elm drops ports a program never uses.
- `.generated/` is written by `obsidian-elm build-elm`: `elm-runtime.js` with its types,
  and `elm/Kit/Config.elm`. Never edit it; `elm.json` lists `node_modules/obsidian-elm-kit/elm`
  and `.generated/elm` as source directories.
- The built `styles.css` is the kit's `base.css` (prefixed) followed by the plugin's
  `src/styles.css`: edit those, never `styles.css`.

## Flat buttons use `Kit.Ui.flat` (`.<p>-flat-button`)

Obsidian paints every `<button>` with a gray surface, border and shadow through
`button:not(.clickable-icon)`. That outranks a single-class rule like
`.<p>-foo { background: transparent; }`, so the reset silently does nothing.

- Any button that should look like text, a link or an icon (titles, disclosures,
  collapse toggles, row actions, picker options) gets `Ui.flat`.
- Don't repeat `background`/`border`/`box-shadow` resets in the component rule.
- A hover or selected background on a flat button needs `!important` and a more
  specific selector than the class.
- Buttons meant to look like buttons (`mod-cta`, toolbar buttons) keep Obsidian's surface.

## The shared look

"THE SHARED LOOK" at the end of `css/base.css` is what makes plugins on the kit look alike.
Change it there, not in a plugin.

- Buttons and fields are outlined rounded rectangles (`--<p>-control-radius`: 8px, 10px on
  mobile). The block sets Obsidian's own variables on `.<p>-view`, `ElmModal` and
  `.<p>-button-scope`: don't restyle single buttons, and don't bring back mobile pills.
- Filled accent (`mod-cta`) is the one main step on a screen, outlined everything else,
  `Ui.flat` minor steps, `.<p>-quiet-danger` a delete beside the main step.
- Spacing takes `--<p>-space-1` … `-5` (4px steps), small rounded labels `--<p>-chip-*`.
- A view has one bar, `.<p>-toolbar.<p>-one-bar`: what is used all the time, with the main
  step at the right (`.<p>-bar-end`). The rest goes in `.<p>-more-controls`, opened by
  `Ui.moreToggle` with `.is-controls-open` on the view's root. Obsidian names the view, so
  the bar has no title.

## No tooltips; accessible names as hidden text

- No `title` attributes, no `setTooltip`, no `aria-label`: Obsidian shows a hover tooltip
  for each. Put needed information in visible text.
- Icon-only buttons: `button [ Ui.flat, ... ] (Ui.iconLabel "•••" "Actions for …")`.
- Controls without a visible label: `Ui.labelled "Name" (input [ ... ] [])`.
- Groups: `aria-labelledby` pointing at a `Ui.srOnly`-style hidden span with an id.
- Focus rings use `outline`. `.<p>-flat-button` removes the box-shadow Obsidian uses for
  its own ring, so a flat button relies on the shared `:focus-visible` outline in `base.css`;
  add the plugin's own focusable rows to it in the plugin's stylesheet.
- A focusable row or card with single-key shortcuts must ignore keys whose target is
  one of its buttons, or Enter on a child button also fires the row's shortcut.
- Don't signal state by colour alone (an error carries "⚠").
- Use Obsidian's font-size variables; the smallest is `--font-ui-smaller`.
- `.<p>-labelled` is `display: contents`, so a rule written as `parent > input` must also
  allow `parent > .<p>-labelled > input`.

## ⌘/Ctrl+Enter

Obsidian's keymap takes ⌘+Enter before an Elm keydown handler sees it. Use
`Ui.onModEnter msg` in Elm and `modEnter: true` on the `ElmItemView` / `ElmModal`
(or `routeModEnter` elsewhere).

## Elm views that keep time

- Elm can't stop a program: when a view closes, its program keeps running unseen, and
  any `Time.every` goes on ticking and redrawing until Obsidian quits. `ElmSurface.destroy`
  sends `{ type: "closed" }`; a program with a timer checks `Host.isClosing` in its host
  message branch, sets `closed`, and returns `Sub.none` from `subscriptions` once closed.
  Every host-event decoder must accept `closed` (or ignore unknown types).
- Never empty the node Elm renders into on close: the redraw that "closed" (or a last tick)
  queues then fails on missing nodes, and a failed Elm draw retries on every animation
  frame. Obsidian removes the view's DOM itself.
- Uncaught errors from the plugin show in an `ErrorBar` above its views, outside the
  DOM Elm owns.

## Dates are shown the German way

- Shown dates read `26.11.2026` / `26.11.2026 08:30`: `Kit.Date.display` in Elm,
  `displayDate` / `displayDateTime` in TypeScript. Never `toLocaleString`.
- Stored, compared and parsed dates stay ISO. Only what is drawn goes through the helpers.

## Destructive actions: Undo first, dialogs for the rest

- A reversible single change happens immediately and offers Undo: `showUndoNotice` /
  `trashWithUndo`.
- Anything irreversible or touching many files asks first with `confirmDialog`.
- Don't use `window.confirm`.

## Data several devices write

- A JSON store in the vault that more than one device writes goes through
  `SyncedJsonFile` with a pure three-way `merge` (tested). Never write such a file
  directly. A new field in a store needs a rule in its merge, or one device's value
  silently wins.
- The plugin settings file is written whole by each device, so anything several devices
  edit doesn't belong there.
- Credentials go in Obsidian's secret storage (`SecretStore`), per device; settings hold
  only the secret's name.

## Changing the kit

- The kit is used by several plugins at pinned tags: keep changes backwards compatible
  within a major version, and note every change in `CHANGELOG.md`.
- `PROTOCOL_VERSION` (`src/elm/protocol.ts`) and `Kit.Host.protocolVersion` change together.
- `ranksForOrder` (`src/utils/ranking.ts`) and `Kit.Ranking` are step-for-step copies:
  change both together.
- Checks: `npm test` (type check, Vitest, elm-test, and a build of `example/`).
