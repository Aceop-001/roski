import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { isAddress } from "@/lib/format";
import { ScanBox } from "@/components/fx/scan-box";
import { SAFETY_NOTE } from "@/lib/verdict";

export const metadata: Metadata = { title: "Check a contract" };

export default async function CheckIndex({ searchParams }: { searchParams: Promise<{ address?: string }> }) {
  const a = (await searchParams).address?.trim();
  if (a && isAddress(a)) redirect(`/check/${a.toLowerCase()}`);
  const claimed = await api.contracts("identity=claimed&sort=recent&limit=12");
  const names = claimed.ok ? claimed.data.map((c) => c.name).filter((n): n is string => !!n) : [];
  return (
    <div className="pt-14 sm:pt-20">
      <h1 className="display max-w-4xl text-[clamp(42px,6.4vw,88px)]">Does this contract have a passport?</h1>
      <p className="mt-5 max-w-[56ch] text-[17px] leading-7 text-muted">Paste a QIE contract address. You get one verdict, found, revoked or none, and the facts behind it.</p>
      {a && <p role="alert" className="mt-6 font-mono text-xs text-danger">“{a.slice(0, 80)}” is not a 0x + 40 hex address.</p>}
      <div className="mt-10 max-w-2xl"><ScanBox names={names} /></div>
      <p className="mt-8 max-w-2xl text-sm text-muted">{SAFETY_NOTE}</p>
    </div>
  );
}
