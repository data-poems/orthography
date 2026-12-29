/**
 * Grounds: Cream (the light look, in Diachronica's type and shapes) and
 * Midnight (the World Languages navy). Vellum, the earlier paper look, is
 * kept and shown only when the address asks for it (`?theme=vellum`).
 * A `theme` value in the address wins; Cream and Midnight are remembered.
 * Otherwise the last choice on this device; otherwise the default for the
 * site it is read on.
 */
export type Theme = "vellum" | "midnight" | "cream";

const KEY = "tow-theme";

/** The atlas opens on Midnight everywhere: the tree's fine coloured lines need a dark ground. Cream is one tap away. */
export function defaultTheme(): Theme {
  return "midnight";
}

const valid = (value: string | null): value is Theme =>
  value === "vellum" || value === "midnight" || value === "cream";

export function resolveTheme(params: URLSearchParams): Theme {
  const asked = params.get("theme");
  // Card captures (bare) never read or write the saved choice.
  if (params.get("bare") === "1") return valid(asked) ? asked : "vellum";
  if (valid(asked)) {
    // Vellum is a look back at the earlier page, not a choice to remember.
    if (asked !== "vellum") saveTheme(asked);
    return asked;
  }
  try {
    const saved = localStorage.getItem(KEY);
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

function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private mode */
  }
}

/** The map and chart read their palette once, so a change of ground reloads the page. */
export function switchTheme() {
  const next: Theme = currentTheme() === "midnight" ? "cream" : "midnight";
  saveTheme(next);
  const url = new URL(location.href);
  url.searchParams.delete("theme");
  location.replace(url.toString());
}
