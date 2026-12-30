/**
 * Grounds: Cream (the light look, in Diachronica's type and shapes) and
 * Midnight (the World Languages navy). Vellum, the earlier paper look, is
 * kept and shown only when the address asks for it (`?theme=vellum`).
 * A `theme` value in the address wins (`dark` and `light` mean Midnight and
 * Cream); Cream and Midnight are remembered, as one choice shared with
 * Diachronica and the Language History Explorer.
 * Otherwise the last choice on this device; otherwise the default for the
 * site it is read on.
 */
export type Theme = "vellum" | "midnight" | "cream";

/** The name Diachronica saves its appearance under: "light", "dark" or "hc". */
const KEY = "diachronica-theme";
/** Where this atlas kept its own choice before it was shared. */
const OLD_KEY = "tow-theme";

/** The atlas opens on Midnight everywhere: the tree's fine colored lines need a dark ground. Cream is one tap away. */
export function defaultTheme(): Theme {
  return "midnight";
}

const valid = (value: string | null): value is Theme =>
  value === "vellum" || value === "midnight" || value === "cream";

export function resolveTheme(params: URLSearchParams): Theme {
  // Diachronica and the explorer say "dark" or "light" in their links here.
  const named = params.get("theme");
  const asked = named === "dark" ? "midnight" : named === "light" ? "cream" : named;
  // Card captures (bare) never read or write the saved choice.
  if (params.get("bare") === "1") return valid(asked) ? asked : "vellum";
  if (valid(asked)) {
    // Vellum is a look back at the earlier page, not a choice to remember.
    if (asked !== "vellum") {
      saveTheme(asked);
      // Once saved it leaves the address, so a reload keeps a later choice.
      const url = new URL(location.href);
      url.searchParams.delete("theme");
      history.replaceState(history.state, "", url);
    }
    return asked;
  }
  const shared = savedTheme();
  if (shared) return shared;
  try {
    const saved = localStorage.getItem(OLD_KEY);
    // A light choice saved before Cream replaced Vellum means the light look.
    if (valid(saved)) return saved === "midnight" ? "midnight" : "cream";
  } catch {
    /* private mode: fall through to the default */
  }
  return defaultTheme();
}

export function currentTheme(): Theme {
  const set = document.documentElement.dataset.theme ?? null;
  return valid(set) ? set : "cream";
}

/** Faces for text drawn on a canvas or in an SVG, where style sheet variables do not reach. */
export function faces(theme: Theme = currentTheme()) {
  if (theme === "cream") {
    const sans = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    return { label: sans, body: sans, display: '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif' };
  }
  return {
    label: "'JetBrains Mono', monospace",
    body: "'EB Garamond', serif",
    display: "'Cormorant Garamond', Georgia, serif",
  };
}

function savedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light") return "cream";
    if (saved === "dark" || saved === "hc") return "midnight";
  } catch {
    /* private mode */
  }
  return null;
}

function saveTheme(theme: Theme) {
  try {
    // High contrast is a dark choice made on Diachronica; staying dark here keeps it.
    if (theme === "midnight" && localStorage.getItem(KEY) === "hc") return;
    localStorage.setItem(KEY, theme === "midnight" ? "dark" : "light");
  } catch {
    /* private mode */
  }
}

/** Follow a choice made in another tab, or on a page this one is returned to from. */
export function followTheme() {
  const heed = () => {
    const saved = savedTheme();
    if (saved && saved !== currentTheme() && currentTheme() !== "vellum") location.reload();
  };
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) heed();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) heed();
  });
}

/** The map and chart read their palette once, so a change of ground reloads the page. */
export function switchTheme() {
  const next: Theme = currentTheme() === "midnight" ? "cream" : "midnight";
  saveTheme(next);
  const url = new URL(location.href);
  url.searchParams.delete("theme");
  location.replace(url.toString());
}
