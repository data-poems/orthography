import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import fs from "node:fs";
import { defineConfig, loadEnv, type Plugin } from "vite";

const PROJECT_ROOT = import.meta.dirname;

/** Vite `base` must start and end with `/`. Production default `/writing/`. */
function normalizeViteBase(raw: string | undefined, mode: string): string {
  if (raw != null && String(raw).trim() !== "") {
    const t = String(raw).trim();
    const withLead = t.startsWith("/") ? t : `/${t}`;
    return withLead.endsWith("/") ? withLead : `${withLead}/`;
  }
  return mode === "production" ? "/writing/" : "/";
}

/**
 * Social previews: crawlers read the HTML a URL returns and never run the app,
 * so a route with its own card gets its own copy of index.html, written as
 * <route>.html (and <route>/index.html) for the server to return at
 * /writing/<route> and /writing/<route>/. Each entry
 * replaces tags in the built page and fails the build if a tag is missing.
 */
const SITE = "https://datapoems.io/writing";
const ROUTE_PAGES: { route: string; title: string; card: string }[] = [
  { route: "origins", title: "Where scripts began", card: "origins-card.jpg" },
];

function routePages(): Plugin {
  let outDir = "";
  return {
    name: "route-pages",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const html = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
      for (const page of ROUTE_PAGES) {
        const url = `${SITE}/${page.route}`;
        const image = `${SITE}/media/${page.card}`;
        const swaps: [RegExp, string][] = [
          [/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`],
          [/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${page.title}" />`],
          [/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`],
          [/<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${image}" />`],
          [/<meta name="twitter:card" content="[^"]*" \/>/, `<meta name="twitter:card" content="summary_large_image" />`],
          [/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${page.title}" />`],
          [/<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${image}" />`],
        ];
        let out = html;
        for (const [pattern, tag] of swaps) {
          if (!pattern.test(out)) throw new Error(`route-pages: ${pattern} not found in index.html`);
          out = out.replace(pattern, tag);
        }
        fs.writeFileSync(path.join(outDir, `${page.route}.html`), out);
        // Also <route>/index.html, so /writing/<route>/ (trailing slash) gets the
        // same card: Caddy's try_files matches the directory and serves its index.
        fs.mkdirSync(path.join(outDir, page.route), { recursive: true });
        fs.writeFileSync(path.join(outDir, page.route, "index.html"), out);
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, PROJECT_ROOT, "");
  const base = normalizeViteBase(env.VITE_BASE_PATH, mode);

  return {
    base,
    plugins: [react(), tailwindcss(), routePages()],
    resolve: {
      alias: {
        "@": path.resolve(PROJECT_ROOT, "client", "src"),
      },
    },
    envDir: PROJECT_ROOT,
    root: path.resolve(PROJECT_ROOT, "client"),
    build: {
      outDir: path.resolve(PROJECT_ROOT, "dist/public"),
      emptyOutDir: true,
    },
    server: {
      port: 3000,
      strictPort: false,
      host: true,
      fs: {
        strict: true,
        deny: ["**/.*"],
      },
    },
    preview: {
      host: "127.0.0.1",
      port: 4173,
    },
  };
});
