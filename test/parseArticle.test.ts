import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { Block, Inline } from '../src/kb/types';
import {
  ArticleFormatError,
  findSectionId,
  parseArticle,
  sectionMatches,
} from '../src/kb/parseArticle';

const URL_ =
  'https://www.crexendo.help/call-routing-and-business-hours/how-to-create-and-edit-call-queues';
const html = readFileSync(join(__dirname, 'fixtures/call-queues.html'), 'utf8');
const article = parseArticle(html, URL_);

const text = (nodes: Inline[]): string =>
  nodes
    .map((n) => (n.t === 'text' ? n.v : n.t === 'br' ? '\n' : text(n.c)))
    .join('');
const all = (blocks: Block[]): Block[] =>
  blocks.flatMap((b) => [
    b,
    ...all(
      b.t === 'accordion' || b.t === 'callout'
        ? b.c
        : b.t === 'list'
          ? b.items.flat()
          : b.t === 'table'
            ? [...b.head, ...b.rows].flat(2)
            : [],
    ),
  ]);

describe('parseArticle', () => {
  it('reads the header', () => {
    expect(article.title).toBe('How To: Create and Edit Call Queues');
    expect(article.description).toMatch(/^Route callers/);
    expect(article.updated).toBe('Updated November 17th, 2026');
    expect(article.articleId).toBe('3426023');
  });

  it('starts with the info callout, without editor chrome', () => {
    const first = article.blocks[0];
    expect(first.t).toBe('callout');
    if (first.t !== 'callout') return;
    expect(first.tone).toBe('info');
    expect(first.c).toHaveLength(1);
    expect(text((first.c[0] as { c: Inline[] }).c)).toBe(
      'Who is this for? Office managers creating or changing call queues.',
    );
  });

  it('collapses whitespace like a browser', () => {
    const p = article.blocks[1];
    expect(p.t).toBe('text');
    if (p.t === 'text')
      expect(text(p.c)).toBe(
        'A call queue holds callers and sends their calls to a group of users, called agents. Office managers can create call queues.',
      );
  });

  it('keeps the video, headings and accordion with its id', () => {
    const blocks = all(article.blocks);
    expect(blocks.find((b) => b.t === 'video')).toMatchObject({
      src: 'https://static.helpjuice.com/helpjuice_production/uploads/x.mp4',
    });
    expect(
      blocks
        .filter((b) => b.t === 'heading')
        .map((b) => b.t === 'heading' && b.id),
    ).toEqual([
      'before-you-start-0',
      'steps-1',
      'related-information-5',
      'change-log-6',
    ]);
    const acc = blocks.find((b) => b.t === 'accordion');
    expect(acc).toMatchObject({
      id: 'create-a-call-queue-2',
      title: 'Create a Call Queue',
    });
  });

  it('splits list items into text and image, and keeps ol start', () => {
    const lists = all(article.blocks).filter((b) => b.t === 'list');
    const steps = lists.find((l) => l.t === 'list' && l.ordered && !l.start);
    if (!steps || steps.t !== 'list') throw new Error('no steps list');
    expect(steps.items[0].map((b) => b.t)).toEqual(['text', 'image']);
    expect(lists.some((l) => l.t === 'list' && l.start === 4)).toBe(true);
  });

  it('parses tables with a head row', () => {
    const table = all(article.blocks).find((b) => b.t === 'table');
    if (!table || table.t !== 'table') throw new Error('no table');
    expect(table.head).toHaveLength(1);
    expect(table.rows).toHaveLength(2);
  });

  it('keeps glossary terms', () => {
    const json = JSON.stringify(article.blocks);
    expect(json).toContain(
      '"t":"term","definition":"An authorized account manager."',
    );
  });

  it('resolves relative links and drops unsafe ones, scripts, iframes, forms and asides', () => {
    const json = JSON.stringify(article.blocks);
    expect(json).toContain(
      '"href":"https://www.crexendo.help/call-routing-and-business-hours/how-to-create-and-edit-auto-attendants"',
    );
    expect(json).not.toContain('javascript:');
    expect(json).not.toContain('insecure.example.com');
    expect(json).not.toContain('onerror');
    expect(json).not.toContain('hacked');
    expect(json).not.toContain('evil.example.com');
    expect(json).not.toContain('Still need help');
    expect(json).not.toContain('"Yes"');
    // The link text survives even though its href was refused.
    expect(json).toContain('Bad link');
  });

  it('finds the section to scroll to by prefix', () => {
    expect(sectionMatches('create-a-call-queue-2', 'create-a-call-queue')).toBe(
      true,
    );
    expect(
      sectionMatches('create-a-call-queue-agents-2', 'create-a-call-queue'),
    ).toBe(false);
    expect(findSectionId(article.blocks, 'create-a-call-queue')).toBe(
      'create-a-call-queue-2',
    );
    expect(findSectionId(article.blocks, 'not-there')).toBeUndefined();
  });

  it('throws a format error when the page is not an article', () => {
    expect(() =>
      parseArticle('<html><body><p>Hi</p></body></html>', URL_),
    ).toThrow(ArticleFormatError);
  });
});
