import { useSyncExternalStore } from "react";

let current = null;
let timer;
const listeners = new Set();
const update = (next) => { current = next; listeners.forEach((l) => l()); };

/** Shows one short message; a new one replaces it. */
export const toast = (message) => {
  clearTimeout(timer);
  update({ message, id: Math.random() });
  timer = setTimeout(() => update(null), 6000);
};

export const useToast = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
