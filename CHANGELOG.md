# Changelog

Plugins pin the kit to a tag (`github:<owner>/obsidian-elm-kit#vX.Y.Z`). A major version
changes the Elm ↔ host protocol or the API; minor versions add; patches fix.

## 0.4.0

- The build expects Elm 0.19.3 unless a plugin says otherwise. A plugin that moves with it
  changes `elm-version` in its `elm.json` files and takes `elm-test` 0.19.3-0; one that stays
  sets `elm.version` to `"0.19.2"` in its `obsidian-elm.config.mjs`.

## 0.3.1

- `base.css`: an open "More" (`Ui.moreToggle`) keeps its quiet fill while hovered. It took the
  accent of an active toggle under normal text, hard to read in dark mode.

## 0.3.0

- `obsidian-elm build --deploy --reload` and `obsidian-elm deploy --reload` reload the plugin
  in each vault they updated, through Obsidian's command line tool. Without the tool the
  deploy still succeeds and says that the plugin wasn't reloaded.

## 0.2.0

The shared look, taken from Dragonglass. A plugin that uses `.<p>-view`, `ElmModal` or
`.<p>-button-scope` gets the new controls with its next build, without changing its code:

- `base.css`: controls with a hairline and 8px corners (10px on mobile, instead of
  Obsidian's pills), the spacing and chip variables (`--<p>-space-1` … `-5`,
  `--<p>-chip-*`, `--<p>-control-radius`), one bar per view (`.<p>-toolbar.<p>-one-bar`,
  `.<p>-bar-end`, `.<p>-more-controls`) and `.<p>-quiet-danger`.
- Elm: `Kit.Ui.moreToggle`.

## 0.1.0

First version, taken from Dragonglass and obsidian_star:

- The Elm host: `ElmSurface`, `ElmItemView`, `ElmModal`, `ElmRenderChild`, `ElmCore`,
  the command envelope (`PROTOCOL_VERSION` 2) and `subscribeElmCommands`.
- UI helpers: `routeModEnter`, `confirmDialog`, `showUndoNotice` / `trashWithUndo`,
  `ErrorBar`, `ChoiceModal`, `FilePickerModal`, `openWebLink`.
- State: `SyncedJsonFile` and the merge helpers, `SecretStore`.
- Utilities: dates (shown the German way), paths and `ensureFolder`, ranks, ULIDs, timing.
- Elm: `Kit.Host`, `Kit.Ui`, `Kit.Picker`, `Kit.Ranking`, `Kit.Date`, `Kit.Links`.
- `base.css` with the plugin's prefix, and the `obsidian-elm` command: build, dev,
  build-elm (with typed ports), css, typecheck, deploy.
