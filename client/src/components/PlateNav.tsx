/**
 * The running head, in two lines. The first is the Diachronica header, the
 * same row of links its other sections carry, with this one marked as
 * Orthography. The second is this project's own: its name, which leads home
 * to the tree, and its other pages.
 */
import { useEffect, useRef } from "react";
import { Link, useLocation } from "wouter";
import { assetUrl } from "@/lib/asset";
import ThemeSwitch from "@/components/ThemeSwitch";

const LOGO = assetUrl("media/writing-mark.svg");

const PAGES = [
  { href: "/", label: "Tree" },
  { href: "/index", label: "Index" },
  { href: "/origins", label: "Origins" },
] as const;

/** Diachronica's sections. A path is on diachronica.com; a full address is elsewhere. */
const DIACHRONICA = [
  ["Words", "/"],
  ["Languages", "/research/"],
  ["Corpus", "/research/attestations"],
  ["Compare", "/research/compare"],
  ["Explorer", "https://datapoems.io/datavis/language/explorer-v2/"],
  ["Orthography", "/writing/"],
  ["Visualizations", "https://world-languages.com/"],
] as const;

const onDiachronica = location.hostname === "diachronica.com";
const address = (to: string) =>
  to.startsWith("/") && !onDiachronica ? `https://diachronica.com${to}` : to;

export default function PlateNav() {
  const [path] = useLocation();
  const here = useRef<HTMLAnchorElement>(null);
  // On a narrow screen the row scrolls; open with this section in view.
  useEffect(() => {
    const a = here.current;
    if (a?.parentElement) a.parentElement.scrollLeft = a.offsetLeft - 90;
  }, []);

  return (
    <div className="min-w-0 flex-1">
      <div className="flex min-w-0 items-center gap-3">
        <a
          href={address("/")}
          className="shrink-0 whitespace-nowrap text-[1.02rem] leading-none text-[var(--ink)]"
          style={{ fontFamily: '"Iowan Old Style", Palatino, Georgia, serif', fontWeight: 700 }}>
          <span aria-hidden="true" className="text-[var(--rubric)]">✦</span> Diachronica
        </a>
        <nav
          aria-label="Diachronica"
          className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {DIACHRONICA.map(([label, to]) => {
            const on = label === "Orthography";
            return (
              <a
                key={label}
                ref={on ? here : undefined}
                href={on ? assetUrl("") : address(to)}
                aria-current={on ? "page" : undefined}
                className="inline-flex min-h-[32px] shrink-0 items-center whitespace-nowrap rounded-[10px] px-2.5 text-[0.84rem] hover:text-[var(--ink)]"
                style={{
                  fontFamily: "var(--font-body)",
                  fontWeight: on ? 700 : 500,
                  color: on ? "var(--ink)" : "var(--ink-mid)",
                  background: on ? "var(--vellum-edge, var(--border))" : undefined,
                }}>
                {label}
              </a>
            );
          })}
        </nav>
      </div>

      <nav aria-label="The Tree of Writing" className="mt-2 flex min-w-0 items-center gap-4">
        <Link href="/" className="group flex min-w-0 items-center gap-2">
          <img src={LOGO} alt="" className="h-[18px] w-[18px] shrink-0" />
          <span
            className="truncate text-[0.82rem] uppercase leading-none group-hover:text-[var(--rubric)]"
            style={{ fontFamily: "var(--font-display)", letterSpacing: "0.14em", fontWeight: 600 }}>
            The Tree of Writing
          </span>
        </Link>
        {/* The same switch the Language History Explorer uses for Tree and Map. */}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <div className="flex overflow-hidden rounded-full border border-border">
            {PAGES.map((p) => {
              const on = path === p.href;
              return (
                <Link
                  key={p.href}
                  href={p.href}
                  aria-current={on ? "page" : undefined}
                  className="inline-flex min-h-[32px] items-center whitespace-nowrap px-3.5 text-[0.8rem]"
                  style={{
                    fontFamily: "var(--font-body)",
                    fontWeight: on ? 600 : 400,
                    color: on ? "var(--ink)" : "var(--ink-mid)",
                    background: on ? "var(--vellum-edge, var(--border))" : undefined,
                  }}>
                  {p.label}
                </Link>
              );
            })}
          </div>
          <ThemeSwitch variant="icon" />
        </div>
      </nav>
    </div>
  );
}
