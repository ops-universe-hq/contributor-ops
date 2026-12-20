import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowUpRight, BookOpen, Command, GitBranch, Check, Menu, Monitor, Moon, Search, Sun, X } from "lucide-react";
import { useTheme, type Palette, type ThemeChoice } from "../context/ThemeContext";
import { BrandLogo } from "./BrandLogo";
import { ROUTE_META } from "./RouteMeta";
import { docs } from "../data/docs";

const REPO = "https://github.com/ops-universe-hq/contributor-ops";
const PRIMARY = [
  { to: "/", label: "Home" },
  { to: "/features", label: "Features" },
  { to: "/demo", label: "Demo" },
  { to: "/try", label: "Quickstart" },
  { to: "/docs", label: "Docs" },
  { to: "/safety", label: "Safety" },
  { to: "/contribute", label: "Contribute" },
];
const SEARCH_ENTRIES = [
  ...Object.entries(ROUTE_META).map(([to, meta]) => ({ to, ...meta, keywords: PRIMARY.find(item => item.to === to)?.label ?? "" })),
  ...docs.map(doc => ({ to: `/docs/${doc.slug}`, title: doc.title, description: doc.summary, keywords: doc.category })),
];

const MODES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
] as const;
const PALETTES: { value: Palette; label: string; description: string }[] = [
  { value: "aurora", label: "Aurora", description: "Lavender, indigo and iridescent hues" },
  { value: "graphite", label: "Graphite", description: "Monochrome line-art" },
  { value: "forest", label: "Forest", description: "Organic olive, lime and teal" },
];

export function Navbar() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { theme, choice, setChoice, palette, setPalette } = useTheme();
  const dialog = useRef<HTMLDialogElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const navigation = useRef<HTMLElement>(null);
  const themeSwitcher = useRef<HTMLDivElement>(null);
  const themeButton = useRef<HTMLButtonElement>(null);

  function openSearch() {
    const el = dialog.current;
    if (!el || el.open) return;
    trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setMenuOpen(false);
    setThemeOpen(false);
    el.showModal();
    searchInput.current?.focus();
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else openSearch();
      }
      if (event.key === "Escape" && themeOpen) {
        setThemeOpen(false);
        themeButton.current?.focus();
      }
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [menuOpen, themeOpen]);

  // On mobile, navigation precedes its toggle in DOM order. Explicitly move
  // focus into the newly visible links instead of tabbing into the page.
  useEffect(() => {
    if (menuOpen) navigation.current?.querySelector<HTMLElement>("a[href]")?.focus();
  }, [menuOpen]);

  function selectNavigation() {
    if (menuOpen) document.getElementById("main-content")?.focus();
    setMenuOpen(false);
  }

  function containSearchFocus(event: ReactKeyboardEvent<HTMLDialogElement>) {
    if (event.key !== "Tab") return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), a[href]"))
      .filter(element => element.getClientRects().length > 0);
    const first = controls[0], last = controls[controls.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault(); first.focus();
    }
  }

  useEffect(() => {
    if (!themeOpen) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !themeSwitcher.current?.contains(event.target)) setThemeOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [themeOpen]);

  useEffect(() => {
    setMenuOpen(false);
    setThemeOpen(false);
    if (dialog.current?.open) dialog.current.close();
  }, [location.pathname]);

  const term = query.trim().toLowerCase();
  const results = SEARCH_ENTRIES.filter(({ title, description, to, keywords }) =>
    !term || `${title} ${description} ${to} ${keywords}`.toLowerCase().includes(term)
  );

  return (
    <header className="universe-header">
      <div className="universe-nav">
        <Link to="/" className="universe-brand" aria-label="ContributorOps home"><BrandLogo /></Link>
        <nav ref={navigation} id="site-navigation" className={`universe-links${menuOpen ? " is-open" : ""}`} aria-label="Primary navigation">
          {PRIMARY.map(({ to, label }) => (
            <NavLink key={to} to={to} end={to === "/"} onClick={selectNavigation} className={({ isActive }) => `universe-nav-link${isActive ? " is-active" : ""}`}>{label}</NavLink>
          ))}
          <NavLink to="/showcase" className="universe-more-link" onClick={selectNavigation}>Engineering showcase</NavLink>
          <NavLink to="/quality" className="universe-more-link" onClick={selectNavigation}>Quality gates</NavLink>
        </nav>
        <div className="universe-controls">
          <button type="button" className="universe-search-button" onClick={openSearch} aria-label="Search K shortcut" aria-keyshortcuts="Control+K Meta+K">
            <Search size={16} aria-hidden="true" /><span>{"Search "}</span><kbd aria-hidden="true"><Command size={11} aria-hidden="true" />K</kbd>
          </button>
          <div className="universe-theme-switcher" ref={themeSwitcher} onBlur={event => {
            if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) setThemeOpen(false);
          }}>
            <button type="button" ref={themeButton} className="universe-theme universe-theme-trigger"
              aria-label="Appearance settings" aria-expanded={themeOpen} aria-controls="appearance-panel"
              title="Appearance settings" onClick={() => { setMenuOpen(false); setThemeOpen(value => !value); }}>
              {theme === "dark" ? <Moon size={20} aria-hidden="true" /> : <Sun size={20} aria-hidden="true" />}
              <span className={`universe-theme-dot swatch-${palette}`} aria-hidden="true" />
            </button>
            {themeOpen && <div id="appearance-panel" className="universe-theme-panel" role="region" aria-label="Appearance settings">
              <fieldset className="universe-appearance-group">
                <legend>Mode</legend>
                <div className="universe-mode-options">
                  {MODES.map(({ value, label, icon: Icon }) => <label key={value} className={`universe-mode-option${choice === value ? " is-selected" : ""}`}>
                    <input type="radio" name="appearance-mode" value={value} checked={choice === value} onChange={() => setChoice(value as ThemeChoice)} />
                    <Icon size={17} aria-hidden="true" /><span>{label}</span>
                  </label>)}
                </div>
              </fieldset>
              <fieldset className="universe-appearance-group universe-palette-group">
                <legend>Palette</legend>
                <div className="universe-palette-options">
                  {PALETTES.map(({ value, label, description }) => <label key={value} className={`universe-palette-option${palette === value ? " is-selected" : ""}`}>
                    <input type="radio" name="appearance-palette" value={value} checked={palette === value} onChange={() => setPalette(value)} />
                    <span className={`universe-palette-swatch swatch-${value}`} aria-hidden="true" />
                    <span className="universe-palette-copy"><strong>{label}</strong><small>{description}</small></span>
                    {palette === value && <Check size={19} className="universe-palette-check" aria-hidden="true" />}
                  </label>)}
                </div>
              </fieldset>
            </div>}
          </div>
          <a className="universe-github" aria-label="ContributorOps on GitHub" href={REPO} target="_blank" rel="noopener noreferrer"><GitBranch size={17} aria-hidden="true" /><span>GitHub</span><ArrowUpRight size={15} aria-hidden="true" /></a>
          <button type="button" className="universe-menu" ref={menuButton} aria-label="Toggle navigation" aria-controls="site-navigation" aria-expanded={menuOpen} onClick={() => { setThemeOpen(false); setMenuOpen(value => !value); }}>
            {menuOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </div>
      <dialog ref={dialog} className="universe-search-dialog" aria-labelledby="universe-search-heading" onKeyDown={containSearchFocus} onClose={() => trigger.current?.focus()} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
        <div className="universe-search-inner">
          <div className="universe-search-top"><h2 id="universe-search-heading">Search ContributorOps</h2><button type="button" className="universe-icon-button" onClick={() => dialog.current?.close()} aria-label="Close search"><X size={20} aria-hidden="true" /></button></div>
          <label className="universe-search-input"><Search size={19} aria-hidden="true" /><input ref={searchInput} value={query} onChange={event => setQuery(event.target.value)} placeholder="Try quickstart, approvals, docs…" aria-label="Search pages" /></label>
          <p className="universe-search-count" aria-live="polite">{results.length} matching pages</p>
          <div className="universe-search-results">
            {results.map(({ to, title, description }) => <Link key={to} to={to} onClick={() => dialog.current?.close()}><BookOpen size={17} aria-hidden="true" /><span><strong>{title}</strong><small>{description}</small></span><ArrowUpRight size={15} aria-hidden="true" /></Link>)}
            {!results.length && <p>No matching pages. Try another term.</p>}
          </div>
        </div>
      </dialog>
    </header>
  );
}
