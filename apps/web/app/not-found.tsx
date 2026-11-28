import Link from "next/link";

export default function NotFound() {
  return (
    <div className="pt-24">
      <p className="font-mono text-xs text-muted">404</p>
      <h1 className="display mt-2 text-[clamp(40px,6vw,72px)]">Nothing is filed here.</h1>
      <p className="mt-4 max-w-md text-sm text-muted">This page is not in the archive yet.</p>
      <Link href="/explore" className="mt-8 inline-block rounded-sm bg-accent px-4 py-2 text-sm font-medium text-bg">Browse the registry</Link>
    </div>
  );
}
