/**
 * Fallback only (see openHelp.ts): the live article in Flow's own side panel.
 * Fixed width, no drag, and links to other articles open in a new tab.
 */
import type { SidePanelContentProps } from '@netsapiens/flow-sdk';
import type { ComponentType } from 'react';
import { useEffect, useState } from 'react';

import type { HelpArticle } from '../content/articles';
import { COPY } from '../content/copy';
import { ArticleView } from '../kb/ArticleView';
import { openInNewTab } from './openInNewTab';

export function createArticleSidePanel(
  article: HelpArticle,
): ComponentType<SidePanelContentProps> {
  return function ArticleSidePanel({
    context,
    setActions,
  }: SidePanelContentProps) {
    const [nonce, setNonce] = useState(0);

    useEffect(() => {
      setActions?.([
        {
          id: 'open-in-new-tab',
          label: COPY.tray.openInNewTab,
          onClick: () => openInNewTab(article.url),
        },
        { id: 'close', label: COPY.tray.close },
      ]);
    }, [setActions]);

    if (!context.ui) return null;
    return (
      <ArticleView
        ui={context.ui}
        url={article.url}
        nonce={nonce}
        section={article.section}
        onRetry={() => setNonce((n) => n + 1)}
        onOpenInNewTab={() => openInNewTab(article.url)}
      />
    );
  };
}
