/**
 * A knowledge base article, reduced to a small tree of content the app knows
 * how to draw with Flow's kit. Nothing from the article's HTML is ever inserted
 * as markup: unknown elements are unwrapped to their text, and scripts, forms,
 * iframes and styles are dropped. That is what makes it safe to show remote
 * content inside the portal.
 */
export type Inline =
  | { t: 'text'; v: string }
  | { t: 'strong' | 'em' | 'code'; c: Inline[] }
  | { t: 'br' }
  | { t: 'link'; href: string; c: Inline[] }
  | { t: 'term'; definition: string; c: Inline[] };

export type CalloutTone = 'info' | 'success' | 'warning' | 'error';

export type Block =
  /** A run of inline content (a paragraph, or loose text in a list item). */
  | { t: 'text'; c: Inline[] }
  | { t: 'heading'; level: 2 | 3 | 4; id?: string; c: Inline[] }
  | { t: 'list'; ordered: boolean; start?: number; items: Block[][] }
  | { t: 'image'; src: string; alt: string; width?: number; height?: number }
  | { t: 'video'; src: string }
  | { t: 'table'; head: Block[][][]; rows: Block[][][] }
  | { t: 'callout'; tone: CalloutTone; c: Block[] }
  | { t: 'accordion'; id?: string; title: string; c: Block[] }
  | { t: 'rule' };

export interface Article {
  /** The URL that was fetched (after redirects, when the browser reports it). */
  url: string;
  title: string;
  description?: string;
  /** As the KB prints it, e.g. "Updated November 17th, 2026". */
  updated?: string;
  articleId?: string;
  blocks: Block[];
  /** When this copy was fetched. */
  fetchedAt: number;
}
