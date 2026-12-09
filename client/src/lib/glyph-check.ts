/**
 * Which first letters can honestly be drawn? A glyph counts as renderable only
 * when a loaded webface claims its codepoints (Google Fonts subsets declare a
 * unicode-range, the self-hosted Noto faces cover what they ship). Anything else
 * would fall to a system fallback that may be an empty box, so the map shows a
 * plain disc instead of guessing.
 */
import { useEffect, useState } from "react";
import { atlasEntries } from "@/lib/origin-atlas";

let result: Set<string> | null = null;
let pending: Promise<Set<string>> | null = null;

async function probe(font: string, glyph: string): Promise<boolean> {
  try {
    const faces = await Promise.race([
      document.fonts.load(`16px ${font}`, glyph),
      new Promise<FontFace[]>((resolve) => setTimeout(() => resolve([]), 8000)),
    ]);
    if (!faces.length) return false;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return true;
    context.font = `16px ${font}`;
    return context.measureText(glyph).width > 0;
  } catch {
    return false;
  }
}

export function checkGlyphs(): Promise<Set<string>> {
  if (result) return Promise.resolve(result);
  if (!pending) {
    pending = (async () => {
      if (typeof document === "undefined" || !document.fonts) return new Set<string>();
      const ids = await Promise.all(
        atlasEntries.map(async (entry) =>
          entry.glyph && (await probe(entry.font, entry.glyph)) ? entry.id : null,
        ),
      );
      result = new Set(ids.filter((id): id is string => !!id));
      return result;
    })();
  }
  return pending;
}

/** null while fonts are still being checked. */
export function useRenderableGlyphs(): Set<string> | null {
  const [ready, setReady] = useState<Set<string> | null>(result);
  useEffect(() => {
    let alive = true;
    checkGlyphs().then((set) => alive && setReady(set));
    return () => {
      alive = false;
    };
  }, []);
  return ready;
}
