export { configureKit, kitConfig, cls, type KitConfig } from "./config";

export type { ElmApp, ElmProgram, InPort, OutPort } from "./elm/ports";
export {
  PROTOCOL_VERSION,
  hasCommandType,
  isOneOf,
  isRecord,
  isStringArray,
  parseCommandEnvelope,
  parserFor,
  type CommandValidator,
  type ElmClosedEvent,
  type ElmCommandEnvelope,
  type ElmCommandResultEvent,
} from "./elm/protocol";
export { assertNever, subscribeElmCommands, type CommandBridgeOptions } from "./elm/commands";
export { ElmSurface, type Surface, type SurfaceCommands, type SurfacePorts } from "./elm/surface";
export { ElmItemView, type ElmItemViewOptions } from "./elm/item-view";
export { ElmModal, ElmRenderChild, type ElmModalOptions } from "./elm/modal";
export { ElmCore, type CoreOperation, type CoreRequest, type CoreResponse } from "./elm/core";

export { modEnterEvent, routeModEnter } from "./ui/mod-enter";
export { confirmDialog, type ConfirmOptions } from "./ui/confirm";
export { showUndoNotice, trashWithUndo } from "./ui/undo";
export { ErrorBar } from "./ui/error-bar";
export { ChoiceModal, FilePickerModal, openWebLink, pickChoice, type Choice } from "./ui/pickers";

export { SyncedJsonFile, type SyncedJsonOptions } from "./state/synced-json-file";
export { byKey, mergeKeyed, recordMap, same } from "./state/merge";
export { SecretStore, secretId } from "./state/secret-store";

export { addLocalDays, displayDate, displayDateTime, isOverdue, localDate, localDateTime, parseDateOnly } from "./utils/date";
export { ERROR_REPORT_LIMIT, describeErrors, errorDetails, errorSignature, isOwnError, recordError, type ErrorReport } from "./utils/error-report";
export { baseName, ensureFolder, isPathInDirectory, normalizeVaultPath, parentPath, safeName } from "./utils/path";
export { RANK_STEP, ranksForOrder, type Ranked } from "./utils/ranking";
export { logTiming, setTimingLog, timed, timingLog } from "./utils/timing";
export { createUlid, freshSeed } from "./utils/ulid";
