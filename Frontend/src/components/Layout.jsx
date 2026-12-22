import { GitCompareArrows, LayoutGrid, ListFilter, LogOut, Moon, Search, Sun, Trash2, WalletMinimal } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { useAccount } from "../lib/account";
import { bySlug } from "../lib/catalog";
import { pageMeta, SITE } from "../lib/seo";
import { toggleTheme, useTheme } from "../lib/theme";
import { useToast } from "../lib/toast";
import Logo from "./Logo";
import StockSearch from "./StockSearch";
import { Dialog } from "./ui";

const NAV = [
  { to: "/market", label: "Market", icon: LayoutGrid },
  { to: "/screener", label: "Screener", icon: ListFilter },
  { to: "/compare", label: "Compare", icon: GitCompareArrows },
  { to: "/portfolio", label: "Portfolio", icon: WalletMinimal },
];

const setMeta = (selector, attribute, value) => document.head.querySelector(selector)?.setAttribute(attribute, value);

/** Keeps the tab title and page metadata right while moving between pages. */
const usePageMeta = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const meta = pageMeta(pathname, bySlug);
    document.title = meta.title;
    setMeta('meta[name="description"]', "content", meta.description);
    setMeta('meta[name="robots"]', "content", meta.robots);
    setMeta('link[rel="canonical"]', "href", SITE + meta.canonical);
  }, [pathname]);
};

const useSearchShortcut = (open) => useEffect(() => {
  const onKey = (event) => {
    const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
    if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") || (event.key === "/" && !typing)) {
      event.preventDefault();
      open();
    }
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
}, [open]);

function AccountMenu() {
  const { enabled, user, signIn, signOut, deleteData } = useAccount();
  const [confirming, setConfirming] = useState(false);
  if (!enabled) return null;
  if (!user) return <button type="button" className="button button-primary max-md:ml-1 max-md:px-3" onClick={signIn}>Sign in</button>;
  const name = user.displayName ?? user.email ?? "Account";
  return (
    <>
      <button type="button" popoverTarget="account" aria-label={`Account: ${name}`} className="size-11 overflow-hidden rounded-full bg-brand font-bold text-on-brand [anchor-name:--account]">
        {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /> : name[0].toUpperCase()}
      </button>
      <div id="account" popover="auto" className="surface inset-auto top-16 right-4 m-0 w-64 rounded-2xl bg-raised p-2 text-text shadow-2xl">
        <p className="truncate px-3 pt-2 pb-3 font-semibold">{name}</p>
        <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-line"><LogOut size={18} aria-hidden="true" />Sign out</button>
        <button type="button" onClick={() => setConfirming(true)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-line"><Trash2 size={18} aria-hidden="true" />Delete my data</button>
      </div>
      {confirming && (
        <Dialog title="Delete your data?" onClose={() => setConfirming(false)}>
          <p>This removes your watchlist and practice portfolio from your account and from this browser, then signs you out. It cannot be undone.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className="button bg-loss text-ground" onClick={() => { setConfirming(false); deleteData(); }}>Delete my data</button>
            <button type="button" className="button hover:bg-line" onClick={() => setConfirming(false)}>Keep it</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

const navClass = ({ isActive }) => `rounded-full px-2.5 py-2 font-medium lg:px-4 transition-colors hover:text-text ${isActive ? "text-text" : "text-muted"}`;
const tabClass = ({ isActive }) => `flex flex-col items-center gap-0.5 py-2 text-xs font-medium ${isActive ? "text-brand-text" : "text-muted"}`;

export default function Layout() {
  const [searching, setSearching] = useState(false);
  const navigate = useNavigate();
  const home = useLocation().pathname === "/";
  const theme = useTheme();
  const message = useToast();
  usePageMeta();
  const [openSearch] = useState(() => () => setSearching(true));
  const [outlet] = useState({ openSearch });
  useSearchShortcut(openSearch);

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0">
      <a href="#main" className="sr-only z-20 rounded-full bg-brand px-4 py-2 font-semibold text-[#1c1003] focus:not-sr-only focus:fixed focus:top-3 focus:left-3">Skip to content</a>

      <div className={home ? "on-brand bg-ground text-text" : ""}>
      <header className="page flex h-18 items-center gap-2">
        <Link to="/" viewTransition className="flex items-center gap-2 text-xl font-bold [font-stretch:115%] max-[379px]:text-base max-[379px]:gap-1.5 md:mr-4 md:gap-2.5" aria-label="DhanMantri, home">
          <Logo /><span className="max-[339px]:hidden">DhanMantri</span>
        </Link>
        <nav aria-label="Main" className="hidden md:flex">
          {NAV.map(({ to, label }) => <NavLink key={to} to={to} end viewTransition className={navClass}>{label}</NavLink>)}
        </nav>
        <div className="ml-auto flex items-center md:gap-2">
          <button type="button" onClick={openSearch} className="button button-quiet max-lg:size-11 max-lg:p-0" aria-label="Search stocks" aria-keyshortcuts="Control+K">
            <Search size={18} aria-hidden="true" />
            <span className="hidden lg:inline">Search</span>
            <kbd className="hidden rounded bg-line px-1.5 font-sans text-sm text-muted lg:inline">Ctrl K</kbd>
          </button>
          <button type="button" onClick={toggleTheme} aria-label={theme === "dark" ? "Use light theme" : "Use dark theme"} className="grid size-11 place-items-center rounded-full hover:bg-raised">
            {theme === "dark" ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </button>
          <AccountMenu />
        </div>
      </header>
      </div>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Outlet context={outlet} />
      </main>

      <footer className="page mt-20 flex flex-wrap items-center justify-between gap-x-10 gap-y-3 border-t border-line py-8 text-muted">
        <p className="max-w-prose">End-of-day prices from Yahoo Finance. DhanMantri is for learning and is not investment advice.</p>
        <p>Made by <a className="text-text underline underline-offset-4" href="https://github.com/Punosie">Shubhankar Kaushik</a>. <a className="text-text underline underline-offset-4" href="https://github.com/Punosie/DhanMantri">Source code</a></p>
      </footer>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-line bg-ground pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end viewTransition className={tabClass}><Icon size={22} aria-hidden="true" />{label}</NavLink>)}
      </nav>

      {searching && (
        <Dialog bare title="Search stocks" onClose={() => setSearching(false)} className="mt-[12vh]">
          <StockSearch onPick={(stock) => { setSearching(false); navigate(`/stocks/${stock.slug}`, { viewTransition: true }); }} />
        </Dialog>
      )}

      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-20 z-20 flex justify-center md:bottom-8">
        {message && <p key={message.id} className="max-w-md rounded-2xl bg-text px-5 py-3 font-medium text-ground shadow-2xl">{message.message}</p>}
      </div>
      <ScrollRestoration />
    </div>
  );
}

