import Link from "next/link";
export function InvalidAddress({ raw }: { raw: string }) {
  return (
    <div className="pt-16">
      <p className="font-mono text-xs text-danger">400 · invalid_address</p>
      <h1 className="display mt-2 text-[clamp(36px,5vw,64px)]">That is not a contract address.</h1>
      <p className="mt-4 max-w-lg text-sm text-muted">Expected <span className="font-mono">0x</span> followed by 40 hex characters. Got <span className="break-all font-mono text-text">{raw.slice(0, 80)}</span>.</p>
      <Link href="/explore" className="mt-8 inline-block rounded-sm bg-accent px-4 py-2 text-sm font-medium text-bg">Search the registry</Link>
    </div>
  );
}
