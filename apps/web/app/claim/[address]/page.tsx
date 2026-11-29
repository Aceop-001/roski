import type { Metadata } from "next";
import Link from "next/link";
import { WireCard } from "@/components/fx/wire-card";
import { api } from "@/lib/api";
import { EXPLORER_URL, isAddress, shortAddr } from "@/lib/format";
import { InvalidAddress } from "@/components/invalid";
import { ClaimFlow } from "@/components/claim-flow";
import { SAFETY_NOTE } from "@/lib/verdict";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ address: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  return { title: isAddress(address) ? `Claim ${shortAddr(address.toLowerCase())}` : "Claim" };
}

/** Network config read at request time (bracket access, D-016): the same build serves testnet and mainnet. */
function network() {
  const passport = process.env["NEXT_PUBLIC_PASSPORT_ADDRESS"];
  const chainId = Number(process.env["NEXT_PUBLIC_CHAIN_ID"] ?? 1990);
  if (!passport || !isAddress(passport)) return null;
  return {
    chainId, chainName: chainId === 1990 ? "QIE" : chainId === 1983 ? "QIE Testnet" : `chain ${chainId}`,
    rpcUrl: process.env["NEXT_PUBLIC_RPC_URL"] ?? "https://mainnet.qie.digital/api/eth-rpc",
    explorerUrl: EXPLORER_URL, passport: passport as `0x${string}`,
  };
}

export default async function Claim({ params }: Props) {
  const { address: raw } = await params;
  if (!isAddress(raw)) return <InvalidAddress raw={raw} />;
  const target = raw.toLowerCase() as `0x${string}`;
  const net = network();
  const c = await api.contract(target);
  const suggested = c.ok && c.data.name ? c.data.name.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64) : "";

  return (
    <div className="pt-10 sm:pt-14">
      <div className="grid gap-6 md:grid-cols-[1fr_300px] md:items-end">
        <div>
          <p className="text-[13px] font-medium text-muted">Claim a passport</p>
          <h1 className="display mt-2 text-[clamp(40px,6vw,80px)]">{c.ok && c.data.name ? c.data.name : shortAddr(target)}</h1>
          <p className="mt-2 break-all font-mono text-sm text-muted">{target}</p>
        </div>
        <WireCard className="hidden w-full md:block" />
      </div>
      {!net ? (
        <div className="mt-8 rounded-md border border-dashed border-line px-6 py-10">
          <p className="display text-3xl text-text">Claims open when the passport contract is live on this network.</p>
          <p className="mt-3 max-w-lg text-sm text-muted">This deployment has no passport contract configured, so nothing can be signed here yet. You can still <Link href={`/check/${target}`} className="text-accent underline">check this contract</Link>.</p>
        </div>
      ) : (
        <>
          <p className="mt-6 max-w-2xl text-sm text-muted">
            A passport gives this contract a unique name on {net.chainName}. If the contract’s <span className="font-mono">owner()</span> is your wallet,
            the passport is marked owner-verified; otherwise it is recorded as self-declared. Passports cannot be transferred.
          </p>
          <ClaimFlow network={net} target={target} initialName={suggested} />
          <p className="mt-8 text-xs text-muted">Passport contract <span className="font-mono">{net.passport}</span> on chain {net.chainId}. {SAFETY_NOTE}</p>
        </>
      )}
    </div>
  );
}
