import Link from "next/link";

export default function NotFound() {
  return (
    <div className="pt-24">
      <p className="font-mono text-xs text-muted">404</p>
      <h1 className="display mt-2 text-[clamp(40px,6vw,72px)]">Nothing is filed here.</h1>
      <p className="mt-4 max-w-md text-sm text-muted">This page is not in the archive yet.</p>
      <Link href="/explore" className="btn-ink mt-8">Browse the registry</Link>
    </div>
  );
}
