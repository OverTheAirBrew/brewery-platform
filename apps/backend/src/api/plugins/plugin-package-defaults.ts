export const DEFAULT_PLUGIN_PACKAGE_SCOPES = ['@overtheairbrew'] as const;
export const DEFAULT_PLUGIN_PACKAGE_KEYWORDS = [
  'brewery-platform-plugin',
] as const;

export function mergeCsvDefaults(
  configuredValue: string,
  defaults: readonly string[],
) {
  return [
    ...new Set([
      ...defaults,
      ...configuredValue
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
    ]),
  ];
}
