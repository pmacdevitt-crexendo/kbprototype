# Kit gaps — `flowContext.ui`

These are the components this app needed and didn't find in the kit, what it used instead, and what that cost. Please share this file with the Flow SDK team.

## A resizable, non-modal side panel

- **Reached for:** `sdk.openSidePanel` / `ui.Drawer` with a draggable width.
- **Used instead:** `ui.Paper` with `position: fixed`, portalled to `document.body`, plus a `ui.Box` drag handle with pointer and keyboard handlers (`src/tray/HelpTray.tsx`).
- **Cost:** about 150 lines, and a z-index chosen relative to `theme.zIndex.modal`. Keyboard focus can't enter the tray while a Flow form drawer is open, because the drawer's focus trap holds it.
- **Would have been solved by:** a `SidePanelConfig.resizable` flag (with min/max), plus a non-modal panel that can open _beside_ an already-open form panel instead of replacing it.

## Link

- **Reached for:** `ui.Link`.
- **Used instead:** `ui.Box component='a'` with `color: 'primary.main'` (`src/kb/ArticleBody.tsx`).
- **Cost:** the link's underline and hover styling are ours, not Flow's.

## Media and ordered lists

- **Reached for:** an image, a video, and a numbered list with a `start` number.
- **Used instead:** `ui.Box component='img' | 'video' | 'ol' | 'ul' | 'li'`, styled with palette paths only.
- **Would have been solved by:** a `ui.Image` component, and a `start` prop on `ui.List`.
