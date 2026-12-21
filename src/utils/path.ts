import { TFolder, normalizePath, type App } from "obsidian";

const INVALID_FILENAME = /[\\/:*?"<>|\[\]#^]/g;

/** A vault path with forward slashes and without empty, `.` or `..` parts. */
export function normalizeVaultPath(value: string): string {
  return value
    .replace(/\\/g, "/")
    .split("/")
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
}

/** A title made safe as a file name on every platform Obsidian runs on. */
export function safeName(title: string, fallback = "Untitled"): string {
  const result = title
    .replace(INVALID_FILENAME, "-")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "")
    .trim()
    .slice(0, 120);
  return result || fallback;
}

export function parentPath(path: string): string {
  const index = path.lastIndexOf("/");
  return index < 0 ? "" : path.slice(0, index);
}

export function baseName(path: string): string {
  const index = path.lastIndexOf("/");
  return index < 0 ? path : path.slice(index + 1);
}

/** Whether `path` lies somewhere below `directory`, ignoring case. */
export function isPathInDirectory(path: string, directory: string): boolean {
  const normalizedPath = normalizeVaultPath(path).toLocaleLowerCase();
  const normalizedDirectory = normalizeVaultPath(directory).toLocaleLowerCase();
  return Boolean(normalizedDirectory && normalizedPath.startsWith(`${normalizedDirectory}/`));
}

/** Creates a vault folder and the folders above it, as far as they are missing. */
export async function ensureFolder(app: App, path: string): Promise<void> {
  const folder = normalizePath(path);
  if (!folder || folder === "/") return;
  let current = "";
  for (const part of folder.split("/")) {
    current = current ? `${current}/${part}` : part;
    const existing = app.vault.getAbstractFileByPath(current);
    if (existing instanceof TFolder) continue;
    if (existing) throw new Error(`${current} is a file, so it can't hold ${folder}.`);
    await app.vault.createFolder(current);
  }
}
