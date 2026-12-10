/**
 * The help tray: a panel docked to the left or right edge of the portal,
 * showing the live article. Drag its inner edge (or focus the edge and use the
 * arrow keys) to make it wider or narrower; double-click the edge to toggle
 * between the default and a wide reading width.
 *
 * Why not Flow's own side panel (`sdk.openSidePanel`)? Two reasons, both from
 * the SDK's types: it has four fixed widths and no drag, and it is ONE shared
 * drawer, so opening it from inside an add/edit form that is itself in that
 * drawer would replace the form and lose what the user typed. The tray is
 * non-modal and separate, so the form stays open and editable beside it.
 *
 * Built only from kit components (`Paper`, `Box`, `Stack`, `IconButton`,
 * `Tooltip`, `Typography`, `Divider`) with palette paths in `sx`, so it
 * re-themes with Flow's light/dark toggle.
 */
import type { ExtensionContext } from '@netsapiens/flow-sdk';
import type { KeyboardEvent, PointerEvent } from 'react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import type { DockSide, TrayPrefs } from './trayPrefs';
import { COPY } from '../content/copy';
import { ArticleView } from '../kb/ArticleView';
import { openInNewTab } from './openInNewTab';
import {
  clampWidth,
  DEFAULT_PREFS,
  KEYBOARD_STEP,
  loadPrefs,
  MIN_WIDTH,
  savePrefs,
} from './trayPrefs';
import { trayStore } from './trayStore';

const NARROW_VIEWPORT = 600;
const WIDE_READING_WIDTH = 760;

function useViewportWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return width;
}

export function HelpTray({ context }: { context: ExtensionContext }) {
  const state = useSyncExternalStore(trayStore.subscribe, trayStore.get);
  const current = state.history[state.history.length - 1];
  const viewport = useViewportWidth();
  const narrow = viewport < NARROW_VIEWPORT;

  const [prefs, setPrefs] = useState<TrayPrefs>(DEFAULT_PREFS);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const [title, setTitle] = useState<string>(COPY.tray.fallbackTitle);
  const [dragging, setDragging] = useState(false);

  const currentUrl = current?.url;
  useEffect(() => {
    setTitle(COPY.tray.fallbackTitle);
  }, [currentUrl]);

  const storage = context.storage;
  useEffect(() => {
    let live = true;
    loadPrefs(storage).then((saved) => live && setPrefs(saved));
    return () => {
      live = false;
    };
  }, [storage]);

  const side: DockSide =
    state.origin === 'form' ? prefs.formSide : prefs.pageSide;
  const width = narrow ? viewport : clampWidth(prefs.width, viewport);

  const update = useCallback(
    (next: Partial<TrayPrefs>, persist: boolean) => {
      const merged = { ...prefsRef.current, ...next };
      setPrefs(merged);
      if (persist) savePrefs(storage, merged);
    },
    [storage],
  );

  // ── Resize by dragging the inner edge ─────────────────────────────────
  const widthFromPointer = (clientX: number) =>
    side === 'right' ? window.innerWidth - clientX : clientX;

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!dragging) return;
    update(
      { width: clampWidth(widthFromPointer(event.clientX), viewport) },
      false,
    );
  };
  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    if (!dragging) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    setDragging(false);
    update({}, true);
  };
  const onHandleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // "Grow" means away from the docked edge.
    const grow = side === 'right' ? 'ArrowLeft' : 'ArrowRight';
    const shrink = side === 'right' ? 'ArrowRight' : 'ArrowLeft';
    let next: number | undefined;
    if (event.key === grow) next = width + KEYBOARD_STEP;
    else if (event.key === shrink) next = width - KEYBOARD_STEP;
    else if (event.key === 'Home') next = MIN_WIDTH;
    else if (event.key === 'End') next = viewport;
    if (next === undefined) return;
    event.preventDefault();
    update({ width: clampWidth(next, viewport) }, true);
  };
  const onHandleDoubleClick = () => {
    const wide = width < WIDE_READING_WIDTH - 20;
    update(
      {
        width: clampWidth(
          wide ? WIDE_READING_WIDTH : DEFAULT_PREFS.width,
          viewport,
        ),
      },
      true,
    );
  };

  const swapSide = () => {
    const nextSide: DockSide = side === 'right' ? 'left' : 'right';
    update(
      state.origin === 'form' ? { formSide: nextSide } : { pageSide: nextSide },
      true,
    );
  };

  // Escape closes the tray, but only when focus is inside it, so it never
  // also closes a form the user is working in.
  const onRootKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      trayStore.close();
    }
  };

  const ui = context.ui;
  if (!ui || !current) return null;
  const { Paper, Box, Stack, Typography, IconButton, Tooltip, Divider } = ui;
  if (!Paper || !Box || !Stack || !Typography || !IconButton) return null;

  const action = (label: string, icon: string, onClick: () => void) => {
    const button = (
      <IconButton
        icon={icon}
        aria-label={label}
        size='small'
        onClick={onClick}
      />
    );
    return Tooltip ? (
      <Tooltip key={label} title={label}>
        <Box component='span'>{button}</Box>
      </Tooltip>
    ) : (
      <Box key={label} component='span'>
        {button}
      </Box>
    );
  };

  return (
    <Paper
      component='aside'
      role='complementary'
      aria-label={COPY.tray.regionLabel}
      elevation={8}
      square
      onKeyDown={onRootKeyDown}
      data-testid='kb-help-tray'
      sx={{
        position: 'fixed',
        top: 0,
        bottom: 0,
        [side]: 0,
        width,
        // Above Flow's drawers and dialogs, so it can sit beside an open form.
        zIndex: (theme: { zIndex: { modal: number } }) =>
          theme.zIndex.modal + 2,
        display: 'flex',
        flexDirection: 'column',
        p: 0,
        bgcolor: 'background.paper',
        [side === 'right' ? 'borderLeft' : 'borderRight']: 1,
        borderColor: 'divider',
        // No text selection or transitions while dragging.
        userSelect: dragging ? 'none' : undefined,
      }}
    >
      {!narrow && (
        <Box
          role='separator'
          aria-orientation='vertical'
          aria-label={COPY.tray.resizeHandle}
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={clampWidth(Infinity, viewport)}
          aria-valuenow={width}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onHandleKeyDown}
          onDoubleClick={onHandleDoubleClick}
          data-testid='kb-help-tray-resize'
          sx={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            [side === 'right' ? 'left' : 'right']: -6,
            width: 12,
            cursor: 'col-resize',
            touchAction: 'none',
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            outline: 'none',
            '& > span': {
              width: 4,
              height: 48,
              borderRadius: 2,
              bgcolor: dragging ? 'primary.main' : 'divider',
            },
            '&:hover > span, &:focus-visible > span': {
              bgcolor: 'primary.main',
            },
          }}
        >
          <Box component='span' />
        </Box>
      )}

      <Stack
        direction='row'
        alignItems='center'
        spacing={0.5}
        sx={{ px: 1.5, py: 1, minHeight: 56 }}
      >
        {state.history.length > 1 &&
          action(COPY.tray.back, 'material-symbols:arrow-back', trayStore.back)}
        <Typography
          variant='subtitle1'
          component='h2'
          noWrap
          title={title}
          sx={{ flex: 1, minWidth: 0, fontWeight: 600, pl: 0.5 }}
        >
          {title}
        </Typography>
        {action(COPY.tray.openInNewTab, 'material-symbols:open-in-new', () =>
          openInNewTab(current.url),
        )}
        {action(COPY.tray.reload, 'material-symbols:refresh', trayStore.reload)}
        {!narrow &&
          action(
            side === 'right' ? COPY.tray.dockLeft : COPY.tray.dockRight,
            side === 'right'
              ? 'material-symbols:dock-to-left-outline'
              : 'material-symbols:dock-to-right-outline',
            swapSide,
          )}
        {action(COPY.tray.close, 'material-symbols:close', trayStore.close)}
      </Stack>
      {Divider ? <Divider /> : null}

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 2.5, py: 2 }}>
        <ArticleView
          // A new key per entry resets scroll and state for each article.
          key={`${current.url}#${current.nonce}`}
          ui={ui}
          url={current.url}
          nonce={current.nonce}
          section={current.section}
          onKbLink={trayStore.push}
          onRetry={trayStore.reload}
          onOpenInNewTab={() => openInNewTab(current.url)}
          onTitle={setTitle}
        />
      </Box>
    </Paper>
  );
}
