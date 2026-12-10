/**
 * The tray's state, shared by every piece of this app through a module-level
 * store (the SDK's recommended way for an app's own pieces to talk).
 *
 * Two things live here:
 *
 *   1. What the tray shows: a small history of articles, so a link to another
 *      KB article opens in the tray and Back returns.
 *   2. Which mounted component hosts the tray. A declared header action has no
 *      component of its own, so the tray is drawn by a host component mounted
 *      in a zone on the same page. Several can be mounted (the page's host, and
 *      one inside an open add/edit form); the lowest `rank` wins, so the page's
 *      host keeps the tray when the form closes and nothing remounts.
 */
import type { HelpArticle } from '../content/articles';

export type TrayOrigin = 'page' | 'form';

export interface TrayEntry extends HelpArticle {
  /** Changes on every open, link or reload: forces a fresh fetch. */
  nonce: number;
}

export interface TrayState {
  /** Newest last. Empty when the tray is closed. */
  history: TrayEntry[];
  origin: TrayOrigin;
  /** Bumped when the tray is (re)opened from a button, to re-apply dock rules. */
  openCount: number;
  activeHost: string | null;
}

type Listener = () => void;

let nonce = 0;
let state: TrayState = {
  history: [],
  origin: 'page',
  openCount: 0,
  activeHost: null,
};
const hosts = new Map<string, number>();
const listeners = new Set<Listener>();

function set(next: Partial<TrayState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function electHost() {
  let best: string | null = null;
  let bestRank = Infinity;
  hosts.forEach((rank, id) => {
    if (rank < bestRank) {
      best = id;
      bestRank = rank;
    }
  });
  if (best !== state.activeHost) set({ activeHost: best });
}

export const trayStore = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => state,

  /** Open (or re-open) the tray on an article. Returns false if nothing can draw it. */
  open(article: HelpArticle, origin: TrayOrigin): boolean {
    if (!state.activeHost) return false;
    set({
      history: [{ ...article, nonce: ++nonce }],
      origin,
      openCount: state.openCount + 1,
    });
    return true;
  },
  /** Follow a link inside the tray. */
  push(url: string) {
    set({ history: [...state.history, { url, nonce: ++nonce }] });
  },
  back() {
    if (state.history.length > 1) set({ history: state.history.slice(0, -1) });
  },
  reload() {
    const current = state.history[state.history.length - 1];
    if (!current) return;
    set({
      history: [...state.history.slice(0, -1), { ...current, nonce: ++nonce }],
    });
  },
  close() {
    set({ history: [] });
  },

  registerHost(id: string, rank: number) {
    hosts.set(id, rank);
    electHost();
    return () => {
      hosts.delete(id);
      // No host left: the tray has nowhere to draw, so it is closed rather
      // than reappearing out of nowhere when a host next mounts.
      if (!hosts.size) set({ history: [] });
      electHost();
    };
  },
};
