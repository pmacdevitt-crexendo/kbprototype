/**
 * Turns a Helpjuice article page into the app's own content tree (types.ts).
 *
 * This is an allowlist, not a sanitiser: only the shapes listed below come out,
 * as data, and the renderer draws them with kit components. Markup from the
 * page is never handed to the DOM, so there is no HTML for a script, event
 * handler or style to hide in.
 *
 * Helpjuice specifics it knows about:
 *   - the body is `.helpjuice-article-body-content`
 *   - `.helpjuice-callout.{info|success|warning|danger}` → an Alert
 *   - `.helpjuice-accordion` with `-title` and `-body` → an Accordion
 *   - `*-delete` and `*-toggle` children are editor chrome and are dropped
 *   - `span.hj-glossary-item[data-definition]` → a glossary term tooltip
 */
import type { Article, Block, CalloutTone, Inline } from './types';

export class ArticleFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ArticleFormatError';
  }
}

const DROP = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'FORM',
  'INPUT',
  'BUTTON',
  'SELECT',
  'TEXTAREA',
  'SVG',
  'CANVAS',
  'TEMPLATE',
  'ASIDE',
  'LINK',
  'META',
  'AUDIO',
  'SOURCE',
  'TRACK',
]);

const INLINE = new Set([
  'A',
  'ABBR',
  'B',
  'BR',
  'CODE',
  'EM',
  'FONT',
  'I',
  'KBD',
  'LABEL',
  'MARK',
  'S',
  'SMALL',
  'SPAN',
  'STRONG',
  'SUB',
  'SUP',
  'U',
]);

/** Descendants that force an inline element to be treated as a container. */
const BLOCK_DESCENDANTS =
  'p,div,ul,ol,table,img,video,figure,h1,h2,h3,h4,h5,h6,section,blockquote,pre,hr';

const EDITOR_CHROME = /(^|\s)helpjuice-[\w-]*(delete|toggle)(\s|$)/;

function isDropped(el: Element): boolean {
  if (DROP.has(el.tagName.toUpperCase())) return true;
  const cls = el.getAttribute('class') ?? '';
  if (EDITOR_CHROME.test(cls)) return true;
  if (/(^|\s)no-print(\s|$)/.test(cls)) return true;
  return el.getAttribute('aria-hidden') === 'true';
}

function safeUrl(
  raw: string | null,
  base: string,
  schemes: string[],
): string | undefined {
  if (!raw) return undefined;
  try {
    const url = new URL(raw.trim(), base);
    return schemes.includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function num(raw: string | null): number | undefined {
  const n = raw ? Number.parseInt(raw, 10) : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

const clean = (s: string) => s.replace(/[\s\u00a0]+/g, ' ');
const plainText = (el: Element) => clean(el.textContent ?? '').trim();

// ── Inline ──────────────────────────────────────────────────────────────

function parseInline(node: Node, base: string): Inline[] {
  if (node.nodeType === 3) {
    const v = clean(node.nodeValue ?? '');
    return v ? [{ t: 'text', v }] : [];
  }
  if (node.nodeType !== 1) return [];
  const el = node as Element;
  if (isDropped(el)) return [];
  const tag = el.tagName.toUpperCase();
  const kids = () =>
    Array.from(el.childNodes).flatMap((child) => parseInline(child, base));

  switch (tag) {
    case 'BR':
      return [{ t: 'br' }];
    case 'STRONG':
    case 'B':
      return wrap('strong', kids());
    case 'EM':
    case 'I':
      return wrap('em', kids());
    case 'CODE':
    case 'KBD':
      return wrap('code', kids());
    case 'A': {
      const href = safeUrl(el.getAttribute('href'), base, [
        'https:',
        'http:',
        'mailto:',
      ]);
      const c = kids();
      if (!href || !hasText(c)) return c;
      return [{ t: 'link', href, c }];
    }
    case 'SPAN': {
      const definition = el.getAttribute('data-definition');
      if (el.classList.contains('hj-glossary-item') && definition) {
        return [{ t: 'term', definition: clean(definition).trim(), c: kids() }];
      }
      return kids();
    }
    default:
      return kids();
  }
}

function wrap(t: 'strong' | 'em' | 'code', c: Inline[]): Inline[] {
  return hasText(c) ? [{ t, c }] : c;
}

function hasText(c: Inline[]): boolean {
  return c.some((n) =>
    n.t === 'text' ? n.v.trim() !== '' : n.t === 'br' ? false : hasText(n.c),
  );
}

/**
 * Collapse whitespace across a run the way a browser would: no leading or
 * trailing space, no double space at an element boundary, none after a break.
 */
function tidyRun(run: Inline[]): Inline[] {
  let pendingSpace = false;
  let atStart = true;
  const walk = (nodes: Inline[]): Inline[] => {
    const out: Inline[] = [];
    for (const n of nodes) {
      if (n.t === 'text') {
        let v = n.v;
        if (v.startsWith(' ') && (atStart || pendingSpace)) v = v.slice(1);
        if (!v) continue;
        out.push({ t: 'text', v });
        pendingSpace = v.endsWith(' ');
        atStart = false;
      } else if (n.t === 'br') {
        trimEnd(out);
        out.push(n);
        atStart = true;
        pendingSpace = false;
      } else {
        const c = walk(n.c);
        if (hasText(c)) out.push({ ...n, c });
      }
    }
    return out;
  };
  const out = walk(run);
  trimEnd(out);
  while (out.length && out[0].t === 'br') out.shift();
  while (out.length && out[out.length - 1].t === 'br') out.pop();
  return out;
}

function trimEnd(nodes: Inline[]): void {
  const last = nodes[nodes.length - 1];
  if (!last) return;
  if (last.t === 'text') {
    last.v = last.v.replace(/ +$/, '');
    if (!last.v) {
      nodes.pop();
      trimEnd(nodes);
    }
  } else if (last.t !== 'br') {
    trimEnd(last.c);
  }
}

// ── Blocks ──────────────────────────────────────────────────────────────

function parseFlow(nodes: Iterable<Node>, base: string): Block[] {
  const blocks: Block[] = [];
  let run: Inline[] = [];
  const flush = () => {
    const c = tidyRun(run);
    if (hasText(c)) blocks.push({ t: 'text', c });
    run = [];
  };

  for (const node of nodes) {
    if (node.nodeType === 3) {
      run.push(...parseInline(node, base));
      continue;
    }
    if (node.nodeType !== 1) continue;
    const el = node as Element;
    if (isDropped(el)) continue;
    const tag = el.tagName.toUpperCase();

    if (INLINE.has(tag) && !el.querySelector(BLOCK_DESCENDANTS)) {
      run.push(...parseInline(el, base));
      continue;
    }
    flush();
    blocks.push(...parseBlock(el, base));
  }
  flush();
  return blocks;
}

function parseBlock(el: Element, base: string): Block[] {
  const tag = el.tagName.toUpperCase();
  const cls = el.classList;

  if (cls.contains('helpjuice-callout')) {
    const body = el.querySelector(':scope > .helpjuice-callout-body') ?? el;
    const c = parseFlow(body.childNodes, base);
    return c.length ? [{ t: 'callout', tone: calloutTone(cls), c }] : [];
  }

  if (cls.contains('helpjuice-accordion')) {
    const titleEl = el.querySelector(':scope > .helpjuice-accordion-title');
    const bodyEl = el.querySelector(':scope > .helpjuice-accordion-body');
    const title = titleEl ? plainText(titleEl) : '';
    const c = parseFlow((bodyEl ?? el).childNodes, base);
    if (!title) return c;
    return [{ t: 'accordion', id: titleEl?.id || undefined, title, c }];
  }

  switch (tag) {
    case 'H1':
    case 'H2':
    case 'H3':
    case 'H4':
    case 'H5':
    case 'H6': {
      const v = plainText(el);
      if (!v) return [];
      const level = tag === 'H1' || tag === 'H2' ? 2 : tag === 'H3' ? 3 : 4;
      return [
        { t: 'heading', level, id: el.id || undefined, c: [{ t: 'text', v }] },
      ];
    }
    case 'UL':
    case 'OL': {
      const items = Array.from(el.children)
        .filter((li) => li.tagName.toUpperCase() === 'LI')
        .map((li) => parseFlow(li.childNodes, base))
        .filter((item) => item.length > 0);
      if (!items.length) return [];
      const start = tag === 'OL' ? num(el.getAttribute('start')) : undefined;
      return [{ t: 'list', ordered: tag === 'OL', start, items }];
    }
    case 'IMG': {
      const src = safeUrl(el.getAttribute('src'), base, ['https:']);
      if (!src) return [];
      return [
        {
          t: 'image',
          src,
          alt: clean(el.getAttribute('alt') ?? '').trim(),
          width: num(el.getAttribute('width')),
          height: num(el.getAttribute('height')),
        },
      ];
    }
    case 'VIDEO': {
      const raw =
        el.getAttribute('src') ??
        el.querySelector('source[src]')?.getAttribute('src') ??
        null;
      const src = safeUrl(raw, base, ['https:']);
      return src ? [{ t: 'video', src }] : [];
    }
    case 'TABLE':
      return parseTable(el, base);
    case 'HR':
      return [{ t: 'rule' }];
    case 'PRE': {
      const v = (el.textContent ?? '').trim();
      return v
        ? [{ t: 'text', c: [{ t: 'code', c: [{ t: 'text', v }] }] }]
        : [];
    }
    default:
      // div, p, figure, section, blockquote, li outside a list, and any
      // inline element that happens to hold a block: unwrap to its content.
      return parseFlow(el.childNodes, base);
  }
}

function calloutTone(cls: DOMTokenList): CalloutTone {
  if (cls.contains('success')) return 'success';
  if (cls.contains('warning')) return 'warning';
  if (cls.contains('danger') || cls.contains('error')) return 'error';
  return 'info';
}

function parseTable(table: Element, base: string): Block[] {
  const rows = Array.from(table.querySelectorAll('tr')).filter(
    (tr) => tr.closest('table') === table,
  );
  const cells = (tr: Element) =>
    Array.from(tr.children)
      .filter((c) => /^T[DH]$/i.test(c.tagName))
      .map((c) => parseFlow(c.childNodes, base));

  const head: Block[][][] = [];
  const body: Block[][][] = [];
  rows.forEach((tr, index) => {
    const inHead = tr.parentElement?.tagName.toUpperCase() === 'THEAD';
    const allTh =
      index === 0 &&
      tr.children.length > 0 &&
      Array.from(tr.children).every((c) => c.tagName.toUpperCase() === 'TH');
    (inHead || (allTh && !head.length) ? head : body).push(cells(tr));
  });
  return head.length || body.length ? [{ t: 'table', head, rows: body }] : [];
}

// ── Page ────────────────────────────────────────────────────────────────

/**
 * Parse a fetched article page.
 *
 * @param html the page's HTML
 * @param url  the URL it came from, for resolving relative links and images
 */
export function parseArticle(html: string, url: string): Article {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const body = doc.querySelector('.helpjuice-article-body-content');
  if (!body) {
    throw new ArticleFormatError(
      'No .helpjuice-article-body-content element on the page',
    );
  }

  const titleEl =
    doc.querySelector('h1.article-title') ?? doc.querySelector('h1');
  const title =
    (titleEl && plainText(titleEl)) ||
    clean(doc.title.replace(/\s*\|.*$/, '')).trim();

  const descriptionEl = doc.querySelector('.article-description');
  const updated = Array.from(doc.querySelectorAll('.article-meta-item'))
    .map(plainText)
    .find((t) => /^updated\b/i.test(t));

  return {
    url,
    title,
    description: descriptionEl
      ? plainText(descriptionEl) || undefined
      : undefined,
    updated,
    articleId:
      doc.querySelector('meta[name="question-id"]')?.getAttribute('content') ??
      undefined,
    blocks: parseFlow(body.childNodes, url),
    fetchedAt: Date.now(),
  };
}

/** Whether a section id (`create-a-call-queue-2`) matches a prefix. */
export function sectionMatches(
  id: string | undefined,
  prefix: string,
): boolean {
  if (!id) return false;
  return id === prefix || new RegExp(`^${escapeRe(prefix)}-\\d+$`).test(id);
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The first heading or accordion id (depth-first) matching the prefix. */
export function findSectionId(
  blocks: Block[],
  prefix: string,
): string | undefined {
  for (const block of blocks) {
    if (
      (block.t === 'heading' || block.t === 'accordion') &&
      sectionMatches(block.id, prefix)
    ) {
      return block.id;
    }
    const children =
      block.t === 'accordion' || block.t === 'callout'
        ? block.c
        : block.t === 'list'
          ? block.items.flat()
          : [];
    const found = findSectionId(children, prefix);
    if (found) return found;
  }
  return undefined;
}

/** Prefix for ids in the tray, so article ids never collide with Flow's own. */
export const anchorId = (id: string) => `kbh-${id}`;
