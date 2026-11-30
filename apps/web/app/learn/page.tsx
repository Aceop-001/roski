import type { Metadata } from "next";
import Link from "next/link";
import { LEARN } from "@/lib/learn";

export const metadata: Metadata = { title: "Learn", description: "Six short explainers on the ways QIE users lose funds, each with a real QIE contract as the example." };

export default function Learn() {
  return (
    <div className="pt-10 sm:pt-14">
      <header className="flex flex-col gap-3">
        <h1 className="display text-[clamp(40px,6vw,72px)]">Learn</h1>
        <p className="max-w-2xl text-sm text-muted">
          Six short pages on how people lose funds on EVM chains, and what you can read on-chain before you sign. Each one ends with a real
          QIE contract from the directory. They describe signals, not verdicts: nothing here says a contract is safe.
        </p>
      </header>
      <ol className="mt-10 grid gap-3 md:grid-cols-2">
        {LEARN.map((p, i) => (
          <li key={p.slug}>
            <Link href={`/learn/${p.slug}`} className="group block h-full rounded-panel border border-line bg-surface-a p-5 transition-colors hover:border-text">
              <span className="font-mono text-[12px] text-muted">{String(i + 1).padStart(2, "0")}</span>
              <span className="mt-2 block text-[18px] font-semibold text-text group-hover:underline">{p.title}</span>
              <span className="mt-2 block text-[14px] leading-6 text-muted">{p.summary}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
