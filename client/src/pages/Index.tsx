/**
 * The index: every script as a list, grouped by family and ordered by date.
 * Choosing one opens it on the tree.
 */
import { useLocation } from "wouter";
import PlateNav from "@/components/PlateNav";
import ScriptIndex from "@/components/ScriptIndex";

export default function Index() {
  const [, navigate] = useLocation();
  return (
    <div className="grain flex h-[100dvh] w-full flex-col bg-background">
      <header className="dia-head z-30 shrink-0 border-b border-border bg-[var(--vellum-deep)]/95 px-4 py-[5px] max-sm:px-2.5">
        <div className="mx-auto flex max-w-[92rem] items-center gap-4">
          <PlateNav />
        </div>
      </header>
      <main className="mx-auto min-h-0 w-full max-w-[60rem] flex-1">
        <h1 className="sr-only">Index of scripts</h1>
        <ScriptIndex
          matchIds={null}
          cutoffYear={null}
          selectedId={null}
          onSelect={(id) => navigate(`/?script=${id}`)}
        />
      </main>
    </div>
  );
}
