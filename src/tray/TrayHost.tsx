/**
 * Draws the tray when this host is the elected one (see trayStore).
 *
 * The tray is portalled to `document.body` so it can sit above Flow's own
 * drawers and dialogs: rendered in place, a `position: fixed` panel would be
 * trapped under whatever stacking context or transform the zone lives in.
 * React context crosses a portal, so the kit components inside still render
 * with the host's theme.
 */
import type { ExtensionContext } from '@netsapiens/flow-sdk';
import { useEffect, useId, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

import { HelpTray } from './HelpTray';
import { trayStore } from './trayStore';

export const HOST_RANK = {
  /** The page's own host: outlives forms opening and closing. */
  page: 0,
  /** A host inside an add/edit form: used only when the page has none. */
  form: 1,
} as const;

export function TrayHost({
  context,
  rank,
}: {
  context: ExtensionContext;
  rank: number;
}) {
  const id = useId();
  useEffect(() => trayStore.registerHost(id, rank), [id, rank]);
  const state = useSyncExternalStore(trayStore.subscribe, trayStore.get);

  if (state.activeHost !== id || state.history.length === 0) return null;
  if (typeof document === 'undefined') return null;
  return createPortal(<HelpTray context={context} />, document.body);
}
