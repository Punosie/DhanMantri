const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_PROJECT_ID,
  appId: import.meta.env.VITE_APP_ID,
};

export const signInEnabled = Boolean(config.apiKey && config.authDomain);

let loading;

// Loaded on demand so it stays out of the initial bundle
export const loadAuth = () => (loading ??= Promise.all([import("firebase/app"), import("firebase/auth")]).then(
  ([{ initializeApp }, module]) => ({ ...module, auth: module.getAuth(initializeApp(config)) }),
));
