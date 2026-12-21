/**
 * What differs between the plugins that use the kit: their id, the name notices and logs
 * use, and the prefix of every CSS class and DOM event the kit makes.
 *
 * Each plugin bundles its own copy of the kit, so this is per plugin. The prefix must
 * still differ between plugins: they share one DOM and one stylesheet space, and two
 * plugins on different kit versions must not both style `.x-flat-button`.
 *
 * The build writes the same prefix and name into `Kit.Config` for the Elm side, from
 * `obsidian-elm.config.mjs`; pass the same values here.
 */
export interface KitConfig {
  /** The plugin's manifest id; Obsidian loads its code as `plugin:<id>`. */
  pluginId: string;
  /** Shown in notices and the timing log, e.g. "Dragonglass". */
  name: string;
  /** Lowercase letters, e.g. "dg": classes read `dg-flat-button`. */
  prefix: string;
}

let current: KitConfig = { pluginId: "", name: "This plugin", prefix: "kit" };

/** Call once in the plugin's `onload`, before any view opens. */
export function configureKit(config: KitConfig): void {
  if (!/^[a-z][a-z0-9]*$/.test(config.prefix)) {
    throw new Error(`The kit prefix must be lowercase letters and digits, starting with a letter: "${config.prefix}".`);
  }
  current = { ...config };
}

export function kitConfig(): Readonly<KitConfig> {
  return current;
}

/** A class or event name with the plugin's prefix: `cls("flat-button")` is `dg-flat-button`. */
export function cls(name: string): string {
  return `${current.prefix}-${name}`;
}
