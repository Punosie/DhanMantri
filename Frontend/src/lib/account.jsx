import { createContext, use, useCallback, useEffect, useMemo, useState } from "react";
import { request } from "./api";
import { loadAuth, signInEnabled } from "./firebase";
import { sync, userData } from "./userData";
import { toast } from "./toast";

const AccountContext = createContext({ enabled: false, user: null });
export const useAccount = () => use(AccountContext);

const SAVE_DELAY = 1500;

const apiFor = (user) => ({
  load: async () => request("/me", { token: await user.getIdToken() }),
  save: async (body) => {
    try {
      return await request("/me", { method: "PUT", body, token: await user.getIdToken() });
    } catch (error) {
      if (error.status === 409) return { conflict: true, data: error.body };
      throw error;
    }
  },
});

// One sync at a time, so a slow save is never overtaken by the next one
let queue = Promise.resolve();
const enqueueSync = (user) => {
  queue = queue.catch(() => {}).then(() => sync(user.uid, apiFor(user)));
  return queue;
};

const whenIdle = (callback) => (window.requestIdleCallback ?? ((cb) => setTimeout(cb, 300)))(callback);

export function AccountProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!signInEnabled) return undefined;
    let stop = () => {};
    let cancelled = false;
    // Firebase is only needed to restore a session, so it waits for the page
    whenIdle(async () => {
      try {
        const { auth, onAuthStateChanged } = await loadAuth();
        if (!cancelled) stop = onAuthStateChanged(auth, setUser);
      } catch (error) {
        console.error("Sign-in is unavailable", error);
      }
    });
    return () => { cancelled = true; stop(); };
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    let timer;
    const save = () => enqueueSync(user).catch((error) => {
      console.error(error);
      toast("Your changes are saved in this browser, but not in your account yet. They will sync on your next visit.");
    });
    save();
    const stop = userData.subscribe(() => {
      clearTimeout(timer);
      if (userData.get().dirty) timer = setTimeout(save, SAVE_DELAY);
    });
    return () => { clearTimeout(timer); stop(); };
  }, [user]);

  const signIn = useCallback(async () => {
    try {
      const { auth, GoogleAuthProvider, signInWithPopup } = await loadAuth();
      await signInWithPopup(auth, new GoogleAuthProvider());
      toast("Signed in. Your watchlist and portfolio now sync.");
    } catch (error) {
      if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(error.code)) return;
      console.error(error);
      toast(error.code === "auth/popup-blocked"
        ? "Your browser blocked the sign-in window. Allow pop-ups for this site and try again."
        : "Sign-in did not work. Check your connection and try again.");
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      // Nothing may be lost when this browser's copy is cleared
      if (userData.get().dirty) await enqueueSync(user);
    } catch {
      toast("Your latest changes could not be saved to your account, so you are still signed in. Try again in a moment.");
      return;
    }
    const { auth, signOut: leave } = await loadAuth();
    await leave(auth);
    userData.clear();
    toast("Signed out");
  }, [user]);

  const deleteData = useCallback(async () => {
    try {
      await queue.catch(() => {});
      await request("/me", { method: "DELETE", token: await user.getIdToken() });
      const { auth, signOut: leave } = await loadAuth();
      await leave(auth);
      userData.clear();
      toast("Your data was deleted and you are signed out");
    } catch (error) {
      console.error(error);
      toast("Your data could not be deleted. Try again in a moment.");
    }
  }, [user]);

  const value = useMemo(() => ({ enabled: signInEnabled, user, signIn, signOut, deleteData }), [user, signIn, signOut, deleteData]);
  return <AccountContext value={value}>{children}</AccountContext>;
}
