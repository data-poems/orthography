/**
 * Moving through the tree a branch at a time, the way the Language History
 * Explorer moves through a language family: a script with descendants can be
 * opened as the whole wheel, and there is always one step back up.
 */
import { ancestryOf, childrenOf, scriptById } from "@/data";

export const ROOT_ID = "root";

const kids = (id: string) => childrenOf.get(id) ?? [];
export const hasKids = (id: string) => kids(id).length > 0;
const parentOf = (id: string) => scriptById.get(id)?.parent ?? ROOT_ID;

/** A script that can sit in the middle of the wheel, or the whole tree. */
export const validFocus = (id: string | null | undefined) =>
  id && id !== ROOT_ID && scriptById.has(id) && hasKids(id) ? id : ROOT_ID;

/**
 * One step up. A run of scripts that each passed writing on to exactly one
 * successor is crossed in a single step: opening each in turn would redraw
 * nearly the same wheel.
 */
export function upOf(focusId: string): string | null {
  if (focusId === ROOT_ID) return null;
  let p = parentOf(focusId);
  while (p !== ROOT_ID && kids(p).length === 1) p = parentOf(p);
  return p;
}

/** The first script at or below `id` where the line of descent divides. */
export function divideBelow(id: string): string {
  let cur = id;
  while (kids(cur).length === 1 && hasKids(kids(cur)[0].id)) cur = kids(cur)[0].id;
  return cur;
}

/**
 * What a run of neighboring scripts opens: the nearest script that nearly all
 * of them come from. One stray does not decide it: Kharoshthi stands with the
 * Brahmic scripts but came from Aramaic, and the Brahmic slice opens Brahmi.
 * For a single script it is the nearest one above it where the line divides.
 * Nothing, when they share no ancestor.
 */
export function sharedBy(ids: string[]): string | undefined {
  const count = new Map<string, number>();
  for (const id of ids) for (const a of ancestryOf(id)) count.set(a, (count.get(a) ?? 0) + 1);
  let best: string | undefined;
  let depth = -1;
  count.forEach((n, id) => {
    if (id === ROOT_ID || !hasKids(id) || n < ids.length * 0.9) return;
    const d = ancestryOf(id).length;
    if (d > depth) [best, depth] = [id, d];
  });
  while (best && ids.length === 1 && kids(best).length === 1) best = parentOf(best) === ROOT_ID ? undefined : parentOf(best);
  return best;
}

/**
 * The branch to show for a chosen script. One with descendants opens as the
 * wheel. One without keeps the wheel that is showing if it is on it, and
 * otherwise opens the nearest branch above it that divides.
 */
export function homeOf(id: string, showing: string): string {
  if (hasKids(id)) return id;
  if (showing === ROOT_ID || ancestryOf(id).includes(showing)) return showing;
  let p = parentOf(id);
  while (p !== ROOT_ID && kids(p).length === 1) p = parentOf(p);
  return p;
}

/** The scripts from the top of the tree down to the open branch, inclusive. */
export function trailOf(focusId: string): { id: string; name: string }[] {
  if (focusId === ROOT_ID) return [];
  return ancestryOf(focusId)
    .filter((id) => id !== ROOT_ID)
    .map((id) => ({ id, name: scriptById.get(id)?.name ?? id }));
}
