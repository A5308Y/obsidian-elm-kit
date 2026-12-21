import type { App } from "obsidian";

/**
 * Secrets kept in Obsidian's secret storage on each device, never in the plugin's data
 * file, which syncs with the vault. Settings hold at most the secret's id.
 *
 * `legacy` reads a copy an older version kept in the settings, if there is one: `get`
 * falls back to it, and `migrate` copies it into this device's storage. The settings
 * copy stays until the person removes it, so a device that hasn't started since still
 * finds it.
 *
 * Secret storage can't delete; an empty secret counts as none.
 */
export class SecretStore {
  constructor(
    private readonly app: App,
    private readonly legacy: (key: string) => string | undefined = () => undefined,
    private readonly idFor: (key: string) => string = (key) => key,
  ) {}

  get(key: string): string {
    return this.stored(key) || this.legacy(key) || "";
  }

  /** Whether this device has the secret in its own storage. */
  has(key: string): boolean {
    return Boolean(this.stored(key));
  }

  set(key: string, secret: string): void {
    this.app.secretStorage.setSecret(this.idFor(key), secret.trim());
  }

  forget(key: string): void {
    this.set(key, "");
  }

  /** Copies the settings' copies of these keys that this device doesn't have yet. Returns how many. */
  migrate(keys: readonly string[]): number {
    let copied = 0;
    for (const key of keys) {
      const old = this.legacy(key);
      if (!old || this.has(key)) continue;
      this.set(key, old);
      copied += 1;
    }
    return copied;
  }

  private stored(key: string): string {
    return this.app.secretStorage.getSecret(this.idFor(key)) ?? "";
  }
}

/** Secret ids are lowercase letters, digits and dashes. */
export function secretId(...parts: string[]): string {
  return parts.join("-").toLowerCase().replace(/[^a-z0-9-]/g, "-");
}
