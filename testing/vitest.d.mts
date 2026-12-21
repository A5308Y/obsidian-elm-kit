export interface KitTestConfig {
  resolve: { alias: { obsidian: string } };
  test: { server: { deps: { inline: RegExp[] } } };
}

export function kitTestConfig(options?: { stub?: string }): KitTestConfig;
