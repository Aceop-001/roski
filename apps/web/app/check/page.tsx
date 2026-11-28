import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAddress } from "@/lib/format";
import { CheckForm } from "@/components/check-form";
import { SAFETY_NOTE } from "@/lib/verdict";

export const metadata: Metadata = { title: "Check a contract" };

export default async function CheckIndex({ searchParams }: { searchParams: Promise<{ address?: string }> }) {
  const a = (await searchParams).address?.trim();
  if (a && isAddress(a)) redirect(`/check/${a.toLowerCase()}`);
  return (
    <div className="pt-16">
      <h1 className="display text-[clamp(40px,6vw,80px)]">Does this contract have a passport?</h1>
      <p className="mt-4 max-w-xl text-muted">Paste a QIE contract address. You get one verdict — found, revoked or none — and the facts behind it.</p>
      {a && <p role="alert" className="mt-6 font-mono text-xs text-danger">“{a.slice(0, 80)}” is not a 0x + 40 hex address.</p>}
      <div className="mt-8 max-w-2xl"><CheckForm /></div>
      <p className="mt-8 max-w-2xl text-sm text-muted">{SAFETY_NOTE}</p>
    </div>
  );
}
