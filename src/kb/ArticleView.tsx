/**
 * An article with its title, "Updated" line, loading and error states. Shared
 * by the tray and by the side-panel fallback, so both read the same.
 */
import type { FlowUI } from '@netsapiens/flow-sdk';
import { useEffect } from 'react';

import { COPY } from '../content/copy';
import { ArticleBody } from './ArticleBody';
import { isKbUrl } from './fetchArticle';
import { anchorId, ArticleFormatError, findSectionId } from './parseArticle';
import { useArticle } from './useArticle';

export interface ArticleViewProps {
  ui: FlowUI;
  url: string;
  /** Changes on every open or reload to force a fresh fetch. */
  nonce: number;
  section?: string;
  onKbLink?: (url: string) => void;
  onRetry: () => void;
  onOpenInNewTab: () => void;
  /** Reports the loaded title so the surrounding chrome can show it. */
  onTitle?: (title: string) => void;
}

export function ArticleView(props: ArticleViewProps) {
  const { ui, url, nonce, section, onTitle } = props;
  const state = useArticle(url, nonce);
  const { Box, Stack, Typography, Alert, Chip, Skeleton, Button } = ui;

  const title = state.status === 'ready' ? state.article.title : undefined;
  useEffect(() => {
    if (title) onTitle?.(title);
  }, [title, onTitle]);

  // Scroll to the requested section once the article is on screen.
  const blocks = state.status === 'ready' ? state.article.blocks : undefined;
  useEffect(() => {
    if (!blocks || !section) return;
    const id = findSectionId(blocks, section);
    if (!id) return;
    // Ids are prefixed (anchorId), so this cannot match an element of Flow's.
    // No ref: kit components are not guaranteed to forward one.
    const frame = requestAnimationFrame(() =>
      document
        .getElementById(anchorId(id))
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [blocks, section]);

  if (!Box || !Stack || !Typography) return null;

  if (state.status === 'loading') {
    return (
      <Stack spacing={1.5} aria-busy='true'>
        {Skeleton ? (
          <>
            <Skeleton variant='text' width='70%' height={32} />
            <Skeleton lines={3} />
            <Skeleton variant='rounded' height={160} />
            <Skeleton lines={4} />
          </>
        ) : null}
        <Typography variant='body2' color='text.secondary'>
          {COPY.article.loading}
        </Typography>
      </Stack>
    );
  }

  if (state.status === 'error') {
    const message =
      state.error instanceof ArticleFormatError
        ? COPY.article.formatError
        : COPY.article.networkError;
    return (
      <Stack spacing={2}>
        {Alert ? (
          <Alert
            severity='error'
            title={COPY.article.errorTitle}
            message={message}
            action={{
              label: COPY.article.errorAction,
              onClick: props.onOpenInNewTab,
            }}
          />
        ) : (
          <Typography variant='body2'>{message}</Typography>
        )}
        {Button ? (
          <Box>
            <Button variant='outlined' size='small' onClick={props.onRetry}>
              {COPY.article.retry}
            </Button>
          </Box>
        ) : null}
      </Stack>
    );
  }

  const { article } = state;
  return (
    <Box>
      <Typography variant='h5' component='h2' sx={{ fontWeight: 600, mb: 0.5 }}>
        {article.title}
      </Typography>
      {article.description ? (
        <Typography variant='body2' color='text.secondary' sx={{ mb: 1 }}>
          {article.description}
        </Typography>
      ) : null}
      <Stack
        direction='row'
        spacing={1}
        alignItems='center'
        flexWrap='wrap'
        sx={{ mb: 2 }}
      >
        {Chip ? (
          <Chip
            size='small'
            variant='outlined'
            label={COPY.article.liveSource}
          />
        ) : null}
        {article.updated ? (
          <Typography variant='caption' color='text.secondary'>
            {article.updated}
          </Typography>
        ) : null}
      </Stack>
      <ArticleBody
        ui={ui}
        blocks={article.blocks}
        section={section}
        onKbLink={props.onKbLink}
        isKbUrl={isKbUrl}
      />
    </Box>
  );
}
