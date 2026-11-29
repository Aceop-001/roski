import Link from "next/link";

export default function BuilderNotFound() {
  return (
    <div className="pt-14">
      <h1 className="display text-[clamp(34px,5vw,56px)]">That isn&apos;t a valid address</h1>
      <p className="mt-3 text-muted">A builder address is 0x followed by 40 hexadecimal characters.</p>
      <Link href="/directory" className="mt-6 inline-block text-accent underline underline-offset-4">Back to the directory</Link>
    </div>
  );
}
