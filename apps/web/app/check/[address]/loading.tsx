/** (3) + (17) While the verdict is read from chain: a laser sweeps the panel over shimmer skeletons. */
export default function Loading() {
  return (
    <div className="pt-10 sm:pt-14" aria-busy="true" aria-live="polite">
      <p className="text-sm text-muted">Scanning the contract on QIE mainnet…</p>
      <div className="shimmer mt-3 h-5 w-[min(560px,90%)]" />
      <section className="relative mt-6 grid gap-8 overflow-hidden rounded-[22px] border border-line bg-surface p-6 sm:p-10 md:grid-cols-[1fr_auto] md:items-center">
        <div aria-hidden="true" className="laser" />
        <div className="space-y-4"><div className="shimmer h-6 w-40" /><div className="shimmer h-16 w-[min(480px,100%)]" /><div className="shimmer h-4 w-[min(520px,100%)]" /><div className="shimmer h-4 w-[min(380px,80%)]" /></div>
        <div className="shimmer h-[168px] w-[168px] justify-self-center rounded-[48px]" />
      </section>
    </div>
  );
}
