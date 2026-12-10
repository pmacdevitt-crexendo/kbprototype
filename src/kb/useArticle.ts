import { useEffect, useState } from 'react';

import type { Article } from './types';
import { fetchArticle } from './fetchArticle';

export type ArticleState =
  | { status: 'loading' }
  | { status: 'ready'; article: Article }
  | { status: 'error'; error: Error };

/**
 * Loads an article. `nonce` changes on every button press or Reload, so even
 * the same URL is fetched again rather than served from memory.
 */
export function useArticle(url: string, nonce: number): ArticleState {
  const [state, setState] = useState<ArticleState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    fetchArticle(url, controller.signal)
      .then((article) => setState({ status: 'ready', article }))
      .catch((error: Error) => {
        if (error.name !== 'AbortError') setState({ status: 'error', error });
      });
    return () => controller.abort();
  }, [url, nonce]);

  return state;
}
