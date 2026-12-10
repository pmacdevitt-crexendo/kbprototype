/**
 * Fetches an article page live from the knowledge base.
 *
 * Why this works from inside Flow: crexendo.help answers its public article
 * pages with `Access-Control-Allow-Origin: *`, so the portal can read them
 * cross-origin with a plain GET. No API key is involved (the Helpjuice JSON API
 * needs one, and a key must never ship in a browser bundle).
 *
 * Deliberately NOT set: a `credentials` option. The default sends no cookies to
 * another origin, which is what we want, and the platform's bundle analyser
 * rejects any request that asks for ambient credentials.
 *
 * `cache: 'no-store'` makes every click a fresh read of the article, so an edit
 * published a minute ago shows up.
 */
import type { Article } from './types';
import { KB_ORIGIN } from '../content/articles';
import { parseArticle } from './parseArticle';

export class ArticleFetchError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ArticleFetchError';
  }
}

/** True only for https URLs on the knowledge base's own origin. */
export function isKbUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.origin === KB_ORIGIN;
  } catch {
    return false;
  }
}

export async function fetchArticle(
  url: string,
  signal?: AbortSignal,
): Promise<Article> {
  if (!isKbUrl(url)) {
    throw new ArticleFetchError(
      `Refusing to fetch outside ${KB_ORIGIN}: ${url}`,
    );
  }
  // The fragment is ours (section scrolling), not the server's.
  const target = new URL(url);
  target.hash = '';

  let response: Response;
  try {
    response = await fetch(target.href, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'text/html' },
      signal,
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ArticleFetchError('Network error while fetching the article');
  }
  if (!response.ok) {
    throw new ArticleFetchError(
      `The knowledge base answered ${response.status}`,
      response.status,
    );
  }
  const html = await response.text();
  // A redirect to another article keeps working; a redirect off the KB does not.
  const finalUrl =
    response.url && isKbUrl(response.url) ? response.url : target.href;
  return parseArticle(html, finalUrl);
}
