import { QueryClient, queryOptions, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { request } from "./api";
import { INDEX } from "./catalog";

const MINUTE = 60_000;
const SNAPSHOT_KEY = "dm:market";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * MINUTE,
      gcTime: 60 * MINUTE,
      refetchOnWindowFocus: false,
      // The free server sleeps when idle and needs up to a minute to wake
      retry: (failures, error) => failures < 6 && !(error.status >= 400 && error.status < 500),
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
    },
  },
});

const readSnapshot = () => {
  try {
    return JSON.parse(localStorage.getItem(SNAPSHOT_KEY)) ?? undefined;
  } catch {
    return undefined;
  }
};

const marketQuery = queryOptions({
  queryKey: ["market"],
  queryFn: async ({ signal }) => {
    const data = await request("/market", { signal });
    try {
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(data));
    } catch {
      // storage full or unavailable
    }
    return data;
  },
  // The last visit's data shows at once while fresh data loads
  initialData: readSnapshot,
  initialDataUpdatedAt: 0,
});

// Prices saved with the site at build time, for a first visit while the server wakes up
const builtInQuery = queryOptions({
  queryKey: ["market", "built-in"],
  queryFn: async ({ signal }) => {
    const response = await fetch("/snapshot.json", { signal });
    return response.ok ? response.json() : null;
  },
  staleTime: Infinity,
  retry: false,
});

/** Every stock with its latest figures: { data, bySymbol, isError, refetch }. */
export const useMarket = () => {
  const live = useQuery(marketQuery);
  const builtIn = useQuery({ ...builtInQuery, enabled: !live.data });
  const data = live.data ?? builtIn.data ?? undefined;
  const bySymbol = useMemo(() => new Map(data?.stocks.map((s) => [s.symbol, s])), [data]);
  return { data, bySymbol, isError: live.isError && !data, refetch: live.refetch };
};

export const historyQuery = (symbol) => queryOptions({
  queryKey: ["history", symbol],
  queryFn: ({ signal }) => request(`/stocks/${encodeURIComponent(symbol)}/candles`, { signal }),
});

export const useIndexHistory = (enabled = true) => useQuery({ ...historyQuery(INDEX), enabled });

export const useNews = () => useQuery({
  queryKey: ["news"],
  queryFn: ({ signal }) => request("/news", { signal }),
  staleTime: 10 * MINUTE,
  retry: 1,
});

/** Loads a stock's history as soon as someone points at a link to it. */
export const prefetchStock = (symbol) => {
  import("../pages/Stock.jsx");
  queryClient.prefetchQuery(historyQuery(symbol));
};
