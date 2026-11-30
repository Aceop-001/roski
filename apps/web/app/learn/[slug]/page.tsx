import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LEARN, LEARN_READ_ON } from "@/lib/learn";
import { LearnDemo } from "@/components/learn-demos";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() { return LEARN.map((p) => ({ slug: p.slug })); }
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = LEARN.find((x) => x.slug === slug);
  return p ? { title: p.title, description: p.summary } : {};
}

export default async function LearnPage({ params }: Props) {
  const { slug } = await params;
  const i = LEARN.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const p = LEARN[i]!, prev = LEARN[i - 1], next = LEARN[i + 1], ex = p.example;
  return (
    <article className="pt-10 sm:pt-14">
      <p className="text-sm text-muted"><Link href="/learn" className="hover:text-text hover:underline">Learn</Link> · {i + 1} of {LEARN.length}</p>
      <h1 className="display mt-2 text-[clamp(38px,5.5vw,68px)]">{p.title}</h1>
      <p className="mt-4 max-w-[62ch] text-[17px] leading-7 text-text">{p.summary}</p>
      <div className="mt-8 max-w-[68ch] space-y-5 text-[15.5px] leading-7 text-muted">
        {p.body.map((para, k) => <p key={k}>{para}</p>)}
      </div>

      <LearnDemo slug={p.slug} />

      <section aria-labelledby="example" className="mt-10 max-w-[68ch] rounded-panel border border-line bg-surface-a p-5 sm:p-6">
        <h2 id="example" className="text-[13px] font-medium text-muted">Example on QIE mainnet</h2>
        <p className="mt-2 text-[18px] font-semibold text-text">{ex.label}</p>
        <p className="mt-1 break-all font-mono text-[12.5px] text-muted">{ex.address}</p>
        <ul className="mt-4 space-y-2 text-[14px] leading-6 text-muted">
          {ex.facts.map((f) => <li key={f} className="flex gap-2"><span aria-hidden="true" className="text-text">·</span><span>{f}</span></li>)}
        </ul>
        <p className="mt-4 text-[12px] text-muted">Read from the chain on {LEARN_READ_ON}. Values can change after that date; the contract page shows what Roski indexes now.</p>
        <Link href={`/p/${ex.address}`} data-testid="learn-example" className="mt-4 inline-block text-[14px] text-accent underline underline-offset-4">Open {ex.label} in Roski →</Link>
      </section>

      <nav aria-label="More explainers" className="mt-12 flex max-w-[68ch] items-center justify-between gap-4 border-t border-line pt-5 text-sm">
        {prev ? <Link href={`/learn/${prev.slug}`} className="text-muted hover:text-text">← {prev.title}</Link> : <span />}
        {next ? <Link href={`/learn/${next.slug}`} className="text-right text-muted hover:text-text">{next.title} →</Link> : <Link href="/learn" className="text-muted hover:text-text">All explainers</Link>}
      </nav>
    </article>
  );
}
