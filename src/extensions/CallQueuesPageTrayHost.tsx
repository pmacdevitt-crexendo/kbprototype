/**
 * Mounted in `page-content-after` on the Call Queues page. Shows nothing on
 * the page itself: it is where the tray is drawn from when the header Help
 * button is pressed (a declared header action has no component of its own).
 */
import type { ExtensionComponentProps } from '@netsapiens/flow-sdk';

import { HOST_RANK, TrayHost } from '../tray/TrayHost';

export function CallQueuesPageTrayHost({ context }: ExtensionComponentProps) {
  return <TrayHost context={context} rank={HOST_RANK.page} />;
}
