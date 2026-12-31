/**
 * The running head, on one line: the Diachronica mark, Words, and two groups
 * that each open a short list, the same bar its other sections carry, then
 * this project's own pages and the light and dark switch. On a narrow screen the pages drop to a
 * second line unless the page places them itself.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { assetUrl } from "@/lib/asset";
import ThemeSwitch from "@/components/ThemeSwitch";

const PAGES = [
  { href: "/", label: "Tree" },
  { href: "/index", label: "Index" },
  { href: "/origins", label: "Origins" },
] as const;

/** Diachronica's sections. A path is on diachronica.com; a full address is elsewhere. */
const GROUPS = [
  { name: "Research", items: [
    ["Languages", "/research/"],
    ["Corpus", "/research/attestations"],
    ["Compare", "/research/compare"],
    ["Cognate sets", "/research/cognates"],
  ] },
  { name: "Visualizations", items: [
    ["Explorer", "https://datapoems.io/datavis/language/explorer-v2/"],
    ["Tree of Writing", "/writing/"],
    ["All visualizations", "https://world-languages.com/"],
  ] },
] as const;

const onDiachronica = location.hostname === "diachronica.com";
/** Links to Diachronica and the Explorer carry the theme, so the ground does not flip. */
const address = (to: string) => {
  const full = to.startsWith("/") && !onDiachronica ? `https://diachronica.com${to}` : to;
  if (full.includes("world-languages.com")) return full;
  const dark = document.documentElement.dataset.theme !== "cream";
  return `${full}${full.includes("?") ? "&" : "?"}theme=${dark ? "dark" : "light"}`;
};

/** The bar is set in the same face and sizes as Diachronica's other sections. */
const SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';

const ITEM =
  "inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-[11px] max-sm:px-[7px] text-[14px] max-[374px]:gap-[3px] max-[374px]:!px-[5px] max-[374px]:text-[13px] leading-[1.2] hover:text-[var(--ink)] [@media(pointer:coarse)]:min-h-[44px]";

/** Tree, Index and Origins: the same switch the Language History Explorer uses. */
export function PageSwitch({ className = "" }: { className?: string }) {
  const [path] = useLocation();
  return (
    <nav
      aria-label="The Tree of Writing"
      className={`-my-px flex shrink-0 overflow-hidden rounded-full border border-border ${className}`}>
      {PAGES.map((p) => {
        const on = path === p.href;
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={on ? "page" : undefined}
            className="inline-flex min-h-[36px] items-center whitespace-nowrap px-3.5 text-[13px] [@media(pointer:coarse)]:min-h-[44px]"
            style={{
              fontFamily: SANS,
              fontWeight: on ? 600 : 400,
              color: on ? "var(--ink)" : "var(--ink-mid)",
              background: on ? "var(--vellum-edge, var(--border))" : undefined,
            }}>
            {p.label}
          </Link>
        );
      })}
    </nav>
  );
}

export default function PlateNav({ pages = "auto" }: { pages?: "auto" | "elsewhere" }) {
  const [path] = useLocation();
  const [open, setOpen] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => setOpen(null), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      const group = bar.current?.querySelector(`button[data-group="${open}"]`)?.parentElement;
      if (!group?.contains(e.target as Node)) setOpen(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(null);
      bar.current?.querySelector<HTMLButtonElement>(`button[data-group="${open}"]`)?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
      document.removeEventListener("keydown", key, true);
    };
  }, [open]);

  return (
    <div className="min-w-0 flex-1">
      <div ref={bar} className="relative flex min-w-0 items-center gap-1 sm:gap-3">
        <a
          href={address("/")}
          aria-label="Diachronica"
          className="inline-flex min-h-[38px] shrink-0 items-center whitespace-nowrap text-[18px] leading-none text-[var(--ink)] max-sm:min-w-[32px] max-sm:justify-center"
          style={{ fontFamily: '"Iowan Old Style", Palatino, Georgia, serif', fontWeight: 700 }}>
          <span aria-hidden="true" className="text-[var(--rubric)]">✦</span>
          <span className="max-sm:sr-only">&nbsp;Diachronica</span>
        </a>
        <nav aria-label="Diachronica" className="flex min-w-0 flex-1 items-center gap-0.5 max-sm:gap-0">
          <a
            href={address("/")}
            className={ITEM}
            style={{ fontFamily: SANS, fontWeight: 500, color: "var(--ink-mid)" }}>
            Words
          </a>
          {GROUPS.map((g) => {
            const here = g.name === "Visualizations";
            const shown = open === g.name;
            return (
              <div key={g.name} className="relative">
                <button
                  type="button"
                  data-group={g.name}
                  aria-expanded={shown}
                  aria-controls={`dia-${g.name}`}
                  onClick={() => setOpen(shown ? null : g.name)}
                  className={ITEM}
                  style={{
                    fontFamily: SANS,
                    fontWeight: here ? 700 : 500,
                    color: here || shown ? "var(--ink)" : "var(--ink-mid)",
                    background: here || shown ? "var(--vellum-edge, var(--border))" : undefined,
                  }}>
                  {g.name}
                  <svg className="max-[374px]:w-2 max-[339px]:hidden" viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
                  </svg>
                </button>
                <ul
                  id={`dia-${g.name}`}
                  hidden={!shown}
                  className={`absolute left-0 top-[calc(100%+6px)] z-50 m-0 min-w-[220px] list-none rounded-[12px] border border-[var(--ink-mid)] bg-card p-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.4)] ${here ? "max-sm:left-auto max-sm:right-0" : ""}`}>
                  {g.items.map(([label, to]) => {
                    const on = label === "Tree of Writing";
                    return (
                      <li key={label}>
                        <a
                          href={on ? assetUrl("") : address(to)}
                          aria-current={on ? "page" : undefined}
                          className="flex min-h-[40px] items-center justify-between gap-4 rounded-[8px] px-3 text-[14px] hover:bg-[var(--vellum-edge,var(--border))] [@media(pointer:coarse)]:min-h-[48px]"
                          style={{
                            fontFamily: SANS,
                            fontWeight: on ? 700 : 500,
                            color: on ? "var(--ink)" : "var(--ink-mid)",
                            background: on ? "var(--vellum-edge, var(--border))" : undefined,
                          }}>
                          {label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
        {pages === "auto" && <PageSwitch className="max-md:hidden" />}
        <ThemeSwitch variant="icon" />
      </div>
      {pages === "auto" && (
        <div className="mt-1 flex justify-end md:hidden">
          <PageSwitch />
        </div>
      )}
    </div>
  );
}
