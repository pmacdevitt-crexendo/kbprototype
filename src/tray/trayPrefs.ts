/**
 * The reader's tray width and side, kept per user in the app's own Flow storage
 * (`context.storage`, host 46.0+). On an older host they simply reset each
 * session. Never localStorage: the portal origin is shared with every app.
 */
import type { FlowStorage } from '@netsapiens/flow-sdk';

export type DockSide = 'left' | 'right';

export interface TrayPrefs {
  width: number;
  /** Side when opened from a page. */
  pageSide: DockSide;
  /**
   * Side when opened from an add/edit form. Left by default: Flow's forms sit
   * on the right, and the point is to read the steps beside the form.
   */
  formSide: DockSide;
}

export const DEFAULT_PREFS: TrayPrefs = {
  width: 480,
  pageSide: 'right',
  formSide: 'left',
};

export const MIN_WIDTH = 360;
/** Never wider than this, nor than the window less a sliver of page. */
export const MAX_WIDTH = 1200;
export const PAGE_SLIVER = 64;
export const KEYBOARD_STEP = 40;

const KEY = 'tray-prefs';

export function clampWidth(width: number, viewport: number): number {
  const max = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, viewport - PAGE_SLIVER));
  return Math.round(Math.min(max, Math.max(MIN_WIDTH, width)));
}

function isSide(value: unknown): value is DockSide {
  return value === 'left' || value === 'right';
}

export async function loadPrefs(storage?: FlowStorage): Promise<TrayPrefs> {
  if (!storage) return DEFAULT_PREFS;
  try {
    const saved = await storage.get<Partial<TrayPrefs>>(KEY);
    return {
      width:
        typeof saved?.width === 'number' && Number.isFinite(saved.width)
          ? saved.width
          : DEFAULT_PREFS.width,
      pageSide: isSide(saved?.pageSide)
        ? saved.pageSide
        : DEFAULT_PREFS.pageSide,
      formSide: isSide(saved?.formSide)
        ? saved.formSide
        : DEFAULT_PREFS.formSide,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(storage: FlowStorage | undefined, prefs: TrayPrefs) {
  storage?.set(KEY, prefs).catch(() => undefined);
}
