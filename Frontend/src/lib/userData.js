import { useSyncExternalStore } from "react";
import { bySymbol } from "./catalog";

const KEY = "dm:user";
const EMPTY = { watchlist: [], trades: [], rev: 0, uid: null, dirty: false };

const clean = (data) => ({
  watchlist: (data?.watchlist ?? []).filter((s) => bySymbol.has(s)),
  trades: (data?.trades ?? []).filter((t) => bySymbol.has(t.symbol)),
});

const read = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY));
    return stored ? { ...EMPTY, ...stored, ...clean(stored) } : EMPTY;
  } catch {
    return EMPTY;
  }
};

let state = read();
const listeners = new Set();

const apply = (next) => {
  state = next;
  listeners.forEach((listener) => listener());
};

const set = (next) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable: keeps working until the tab closes
  }
  apply(next);
};

// Another tab changed the data
globalThis.addEventListener?.("storage", (event) => event.key === KEY && apply(read()));

/** Everything from both sides, each item once. */
export const merge = (a, b) => ({
  watchlist: [...new Set([...a.watchlist, ...b.watchlist])],
  trades: [...new Map([...a.trades, ...b.trades].map((t) => [t.id, t])).values()],
});

const edit = (change) => set({ ...state, ...change(state), dirty: true });

export const userData = {
  get: () => state,
  subscribe: (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  toggleWatch: (symbol) => edit(({ watchlist }) => ({
    watchlist: watchlist.includes(symbol) ? watchlist.filter((s) => s !== symbol) : [...watchlist, symbol],
  })),
  addTrade: (trade) => edit(({ trades }) => ({ trades: [...trades, { ...trade, id: crypto.randomUUID() }] })),
  removeTrade: (id) => edit(({ trades }) => ({ trades: trades.filter((t) => t.id !== id) })),
  clear: () => set(EMPTY),
  replace: set,
};

export const useUserData = () => useSyncExternalStore(userData.subscribe, userData.get);

/**
 * Brings this browser and the account together. `api` has load() and save(data).
 * Unsaved or signed-out data is merged in; otherwise the account wins, so removals
 * made on another device stay removed.
 */
export const sync = async (uid, api) => {
  const adopt = (remote, extra) => set({ ...clean(remote), rev: remote.rev, uid, dirty: false, ...extra });

  if (state.uid !== uid || !state.dirty) {
    const remote = await api.load();
    const mine = state.uid === null && (state.watchlist.length || state.trades.length);
    if (!mine && !(state.uid === uid && state.dirty)) return adopt(remote);
    set({ ...(state.uid === uid ? { watchlist: state.watchlist, trades: state.trades } : merge(clean(remote), state)), rev: remote.rev, uid, dirty: true });
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const sent = state;
    const result = await api.save({ rev: sent.rev, watchlist: sent.watchlist, trades: sent.trades });
    if (!result.conflict) {
      // Edits made while saving stay marked for the next save
      const unchanged = state.watchlist === sent.watchlist && state.trades === sent.trades;
      return set({ ...state, rev: result.rev, dirty: !unchanged });
    }
    set({ ...state, ...merge(clean(result.data), state), rev: result.data.rev });
  }
  throw new Error("Could not save to your account");
};
