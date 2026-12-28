/** Nitro presets that run a Node HTTP server of their own. Other platforms compress at their edge. */
const NODE_SERVER_PRESETS = new Set(['node-cluster', 'node-listener', 'node-server']);

/** Whether this module may compress in a build with this Nitro preset. */
export function isNodeServerPreset(preset: string | undefined): boolean {
  return NODE_SERVER_PRESETS.has((preset ?? '').replaceAll('_', '-'));
}
