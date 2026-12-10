/**
 * The one entry point every help button calls.
 *
 * Normally it opens the tray. If no tray host is mounted on this page (a Flow
 * build that does not render the `page-content-after` zone here), it falls back
 * to Flow's own side panel, at its widest, so the button still shows the live
 * article. The fallback is only ever taken from the page's header button: a
 * form button hosts the tray itself, so it never opens the shared side panel
 * on top of the form it sits in.
 */
import type { ExtensionContext } from '@netsapiens/flow-sdk';

import type { HelpArticle } from '../content/articles';
import type { TrayOrigin } from './trayStore';
import { COPY } from '../content/copy';
import { appSdk } from '../integration/appSdk';
import { createArticleSidePanel } from './ArticleSidePanel';
import { trayStore } from './trayStore';

export function openHelp(
  article: HelpArticle,
  origin: TrayOrigin,
  context?: Pick<ExtensionContext, 'openSidePanel'>,
): void {
  if (trayStore.open(article, origin)) return;

  const config = {
    title: COPY.tray.fallbackTitle,
    width: 'xl' as const,
    icon: 'material-symbols:menu-book-outline',
    component: createArticleSidePanel(article),
  };
  if (context?.openSidePanel) context.openSidePanel(config);
  else appSdk.current?.openSidePanel(config);
}
