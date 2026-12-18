import { HydraulicNetwork } from './types';

/**
 * Returns true if the network contains any user-created assets, layers,
 * zones, operational definitions, or bookmarks (i.e. a project in progress).
 */
export function hasProjectWork(network: HydraulicNetwork | null | undefined): boolean {
  if (!network) return false;
  if (Object.keys(network.nodes ?? {}).length > 0) return true;
  if (Object.keys(network.links ?? {}).length > 0) return true;
  if (Object.keys(network.customerPoints ?? {}).length > 0) return true;
  if ((network.zones?.length ?? 0) > 0) return true;
  if ((network.selectionSets?.length ?? 0) > 0) return true;
  if ((network.bookmarks?.length ?? 0) > 0) return true;
  if (Object.keys(network.patterns ?? {}).length > 0) return true;
  if (Object.keys(network.curves ?? {}).length > 0) return true;
  if ((network.controls?.length ?? 0) > 0) return true;
  if ((network.rules?.length ?? 0) > 0) return true;
  return false;
}

/**
 * Determines whether the Welcome modal should appear immediately after
 * the initial loading screen finishes:
 * - True when the user has not created anything yet (empty project) and ?autostart=1 is not set.
 * - False when an active project with work is restored from autosave or ?autostart=1 is set.
 */
export function shouldShowWelcomeOnStartup(
  network: HydraulicNetwork | null | undefined,
  autostartSkip: boolean
): boolean {
  if (autostartSkip) return false;
  return !hasProjectWork(network);
}
