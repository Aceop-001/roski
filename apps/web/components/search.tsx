"use client";
import { useRouter } from "next/navigation";

/** The only client piece of /explore: submits the search into the URL; filters and sort are plain links. */
export function SearchBox({ initial, hrefFor }: { initial: string; hrefFor: Record<"empty" | "base", string> }) {
  const router = useRouter();
  const base = new URL(hrefFor.base, "http://x");
  return (
    // Works before the page has hydrated too: a plain GET form to the same filters. Once hydrated, the submit reads the
    // box's current value (uncontrolled, so text typed before hydration is kept) and navigates client-side.
    <form role="search" action={base.pathname} method="get" className="flex w-full gap-2" onSubmit={(e) => {
      e.preventDefault();
      const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
      const next = new URL(hrefFor.base, "http://x");
      if (v) next.searchParams.set("q", v); else next.searchParams.delete("q");
      router.push(next.pathname + (next.search || ""));
    }}>
      {[...base.searchParams].filter(([k]) => k !== "q").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label htmlFor="q" className="sr-only">Search by name or address prefix</label>
      <input id="q" name="q" defaultValue={initial} maxLength={80} autoComplete="off" spellCheck={false}
             placeholder="Name or 0x address prefix"
             className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface-a px-3 font-mono text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none" />
      <button type="submit" className="btn-ink h-11 justify-center">Search</button>
    </form>
  );
}
