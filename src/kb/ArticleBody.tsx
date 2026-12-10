/**
 * Draws an article's content tree with Flow's kit, so it follows the portal's
 * theme (including dark mode) and nothing from the remote page reaches the DOM
 * as markup. Colours are palette paths in `sx` only.
 *
 * `Box component='ol' | 'img' | 'video' | 'a'` is used where the kit has no
 * dedicated component (a numbered list with a start number, media, a link).
 * They carry no colour of their own except palette paths. See KIT-GAPS.md.
 */
import type { FlowUI } from '@netsapiens/flow-sdk';
import type { MouseEvent, ReactNode } from 'react';

import type { Block, Inline } from './types';
import { anchorId, sectionMatches } from './parseArticle';

export interface ArticleBodyProps {
  ui: FlowUI;
  blocks: Block[];
  /** Section id prefix to keep expanded (and to scroll to). */
  section?: string;
  /** Called on a plain click of a link to another KB article. */
  onKbLink?: (url: string) => void;
  /** Whether a URL is a KB article the tray can show itself. */
  isKbUrl?: (url: string) => boolean;
}

export function ArticleBody(props: ArticleBodyProps) {
  return <>{renderBlocks(props.blocks, props, 'b')}</>;
}

function renderBlocks(
  blocks: Block[],
  props: ArticleBodyProps,
  key: string,
  dense = false,
): ReactNode[] {
  return blocks.map((block, i) =>
    renderBlock(block, props, `${key}.${i}`, dense),
  );
}

function renderBlock(
  block: Block,
  props: ArticleBodyProps,
  key: string,
  dense: boolean,
): ReactNode {
  const { ui } = props;
  const { Box, Typography, Alert, Divider, Tooltip } = ui;
  const {
    Table,
    TableHead,
    TableBody,
    TableRow,
    TableCell,
    Accordion,
    AccordionSummary,
    AccordionDetails,
  } = ui;
  if (!Box || !Typography) return null;

  switch (block.t) {
    case 'text':
      return (
        <Typography
          key={key}
          variant='body2'
          component={dense ? 'div' : 'p'}
          sx={{ mb: dense ? 0.5 : 1.5, '&:last-child': { mb: 0 } }}
        >
          {renderInlines(block.c, props, key, Tooltip)}
        </Typography>
      );

    case 'heading':
      return (
        <Typography
          key={key}
          id={block.id ? anchorId(block.id) : undefined}
          variant={block.level === 2 ? 'h6' : 'subtitle1'}
          component={`h${block.level + 1}`}
          sx={{ mt: 3, mb: 1, fontWeight: 600, scrollMarginTop: 16 }}
        >
          {renderInlines(block.c, props, key, Tooltip)}
        </Typography>
      );

    case 'list':
      return (
        <Box
          key={key}
          component={block.ordered ? 'ol' : 'ul'}
          start={block.start}
          sx={{ pl: 3, my: 1.5, '& > li': { mb: 1 } }}
        >
          {block.items.map((item, i) => (
            <Box
              key={`${key}.${i}`}
              component='li'
              sx={{ typography: 'body2' }}
            >
              {renderBlocks(item, props, `${key}.${i}`, true)}
            </Box>
          ))}
        </Box>
      );

    case 'image':
      return (
        <Box
          key={key}
          component='img'
          src={block.src}
          alt={block.alt}
          loading='lazy'
          referrerPolicy='no-referrer'
          width={block.width}
          height={block.height}
          sx={{
            display: 'block',
            maxWidth: '100%',
            height: 'auto',
            my: 1.5,
            borderRadius: 1,
            border: 1,
            borderColor: 'divider',
          }}
        />
      );

    case 'video':
      return (
        <Box
          key={key}
          component='video'
          src={block.src}
          controls
          preload='metadata'
          sx={{ display: 'block', width: '100%', my: 1.5, borderRadius: 1 }}
        />
      );

    case 'table': {
      if (!Table || !TableHead || !TableBody || !TableRow || !TableCell) {
        // No table kit on this host: fall back to one line per row.
        return (
          <Box key={key} sx={{ my: 1.5 }}>
            {block.rows.map((row, r) => (
              <Box key={`${key}.${r}`} sx={{ mb: 1 }}>
                {row.map((cell, c) =>
                  renderBlocks(cell, props, `${key}.${r}.${c}`, true),
                )}
              </Box>
            ))}
          </Box>
        );
      }
      const cellSx = { verticalAlign: 'top', py: 1 };
      return (
        <Box
          key={key}
          sx={{
            my: 1.5,
            overflowX: 'auto',
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
          }}
        >
          <Table size='small'>
            {block.head.length > 0 && (
              <TableHead>
                {block.head.map((row, r) => (
                  <TableRow key={`${key}.h${r}`}>
                    {row.map((cell, c) => (
                      <TableCell
                        key={`${key}.h${r}.${c}`}
                        sx={{ ...cellSx, fontWeight: 600 }}
                      >
                        {renderBlocks(cell, props, `${key}.h${r}.${c}`, true)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableHead>
            )}
            <TableBody>
              {block.rows.map((row, r) => (
                <TableRow key={`${key}.${r}`}>
                  {row.map((cell, c) => (
                    <TableCell key={`${key}.${r}.${c}`} sx={cellSx}>
                      {renderBlocks(cell, props, `${key}.${r}.${c}`, true)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      );
    }

    case 'callout':
      if (!Alert) {
        return (
          <Box
            key={key}
            sx={{ my: 1.5, pl: 2, borderLeft: 3, borderColor: 'divider' }}
          >
            {renderBlocks(block.c, props, key, true)}
          </Box>
        );
      }
      return (
        <Box key={key} sx={{ my: 1.5 }}>
          <Alert severity={block.tone}>
            {renderBlocks(block.c, props, key, true)}
          </Alert>
        </Box>
      );

    case 'accordion': {
      const id = block.id ? anchorId(block.id) : undefined;
      // Helpjuice publishes its accordions open; keep them open so nothing is
      // hidden from a reader who is following steps beside a form.
      if (Accordion && AccordionSummary && AccordionDetails) {
        return (
          <Box key={key} id={id} sx={{ my: 1.5, scrollMarginTop: 16 }}>
            <Accordion defaultExpanded>
              <AccordionSummary>{block.title}</AccordionSummary>
              <AccordionDetails>
                {renderBlocks(block.c, props, key)}
              </AccordionDetails>
            </Accordion>
          </Box>
        );
      }
      return (
        <Box key={key} id={id} sx={{ scrollMarginTop: 16 }}>
          <Typography
            variant='h6'
            component='h3'
            sx={{
              mt: 3,
              mb: 1,
              fontWeight: 600,
              color:
                props.section && sectionMatches(block.id, props.section)
                  ? 'primary.main'
                  : undefined,
            }}
          >
            {block.title}
          </Typography>
          {renderBlocks(block.c, props, key)}
        </Box>
      );
    }

    case 'rule':
      return Divider ? <Divider key={key} sx={{ my: 2 }} /> : null;
  }
}

function renderInlines(
  nodes: Inline[],
  props: ArticleBodyProps,
  key: string,
  Tooltip: FlowUI['Tooltip'],
): ReactNode[] {
  const { Box } = props.ui;
  return nodes.map((node, i) => {
    const k = `${key}.i${i}`;
    switch (node.t) {
      case 'text':
        return node.v;
      case 'br':
        return <br key={k} />;
      case 'strong':
        return (
          <strong key={k}>{renderInlines(node.c, props, k, Tooltip)}</strong>
        );
      case 'em':
        return <em key={k}>{renderInlines(node.c, props, k, Tooltip)}</em>;
      case 'code':
        return <code key={k}>{renderInlines(node.c, props, k, Tooltip)}</code>;
      case 'link': {
        const children = renderInlines(node.c, props, k, Tooltip);
        if (!Box) return children;
        const inTray = props.isKbUrl?.(node.href) && props.onKbLink;
        return (
          <Box
            key={k}
            component='a'
            href={node.href}
            target='_blank'
            rel='noopener noreferrer'
            onClick={(event: MouseEvent<HTMLAnchorElement>) => {
              // A plain click on another KB article opens it in the tray;
              // Cmd/Ctrl/Shift/middle click still opens a new tab.
              if (
                !inTray ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              ) {
                return;
              }
              event.preventDefault();
              props.onKbLink?.(node.href);
            }}
            sx={{
              color: 'primary.main',
              textDecoration: 'underline',
              textUnderlineOffset: '2px',
              '&:hover': { textDecorationThickness: '2px' },
            }}
          >
            {children}
          </Box>
        );
      }
      case 'term': {
        const children = renderInlines(node.c, props, k, Tooltip);
        if (!Tooltip || !Box) return children;
        return (
          <Tooltip key={k} title={node.definition}>
            <Box
              component='span'
              tabIndex={0}
              sx={{
                borderBottom: 1,
                borderBottomStyle: 'dotted',
                borderColor: 'text.secondary',
                cursor: 'help',
              }}
            >
              {children}
            </Box>
          </Tooltip>
        );
      }
    }
  });
}
