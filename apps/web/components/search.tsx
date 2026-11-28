"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** The only client piece of /explore: submits the search into the URL; filters and sort are plain links. */
export function SearchBox({ initial, hrefFor }: { initial: string; hrefFor: Record<"empty" | "base", string> }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  return (
    <form role="search" className="flex w-full gap-2" onSubmit={(e) => {
      e.preventDefault();
      const v = q.trim();
      const base = new URL(hrefFor.base, "http://x");
      if (v) base.searchParams.set("q", v); else base.searchParams.delete("q");
      router.push(base.pathname + (base.search || ""));
    }}>
      <label htmlFor="q" className="sr-only">Search by name or address prefix</label>
      <input id="q" value={q} onChange={(e) => setQ(e.target.value)} maxLength={80} autoComplete="off" spellCheck={false}
             placeholder="Name or 0x address prefix"
             className="h-11 min-w-0 flex-1 rounded-sm border border-line bg-surface-2 px-3 font-mono text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none" />
      <button type="submit" className="h-11 rounded-sm bg-accent px-4 text-sm font-medium text-bg hover:bg-accent/90">Search</button>
    </form>
  );
}
