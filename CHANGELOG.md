# Changelog

Plugins pin the kit to a tag (`github:<owner>/obsidian-elm-kit#vX.Y.Z`). A major version
changes the Elm ↔ host protocol or the API; minor versions add; patches fix.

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
