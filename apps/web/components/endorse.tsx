"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";
import { useAccount, useConnect, usePublicClient, useWriteContract } from "wagmi";
import { WalletProvider, type ChainNetwork } from "@/lib/wallet";
import { addOrSwitchChain, chainParams, type Eip1193 } from "@/lib/qie-chain";
import { ENDORSE_ABI, endorseErrorMessage } from "@/lib/endorse";

export type EndorseNetwork = ChainNetwork & { endorse: `0x${string}` };
type Props = { network: EndorseNetwork | null; target: `0x${string}`; count: number; weighted: number };

function explain(e: unknown): string {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return "You cancelled the request in your wallet. Nothing was sent.";
    const rev = e.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    if (rev?.data?.errorName) return endorseErrorMessage(rev.data.errorName);
    return e.shortMessage;
  }
  if ((e as { code?: number })?.code === 4001) return "You cancelled the request in your wallet.";
  return (e as Error)?.message ?? String(e);
}

/** The count, with the weighted number in the tooltip only (it's a signal of real activity, not a score). */
function Count({ count, weighted }: { count: number; weighted: number }) {
  return (
    <span data-testid="endorse-count" title={`${weighted} of ${count} from wallets with their own indexed activity on QIE contracts`}
          className="inline-flex items-center whitespace-nowrap rounded-full border border-line px-2 py-0.5 font-mono text-[11px] leading-4 text-text">
      <span data-testid="endorse-count-value">{count.toLocaleString("en-US")}</span>&nbsp;{count === 1 ? "endorsement" : "endorsements"}
    </span>
  );
}

const pill = "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-4 transition-[border-color,background-color,opacity] duration-200 disabled:cursor-not-allowed disabled:opacity-50";

function Flow({ network, target, count: initialCount, weighted }: Props & { network: EndorseNetwork }) {
  const router = useRouter();
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors, isPending: connecting, error: connectError } = useConnect();
  const pub = usePublicClient({ chainId: network.chainId });
  const { writeContractAsync } = useWriteContract();
  const [count, setCount] = useState(initialCount);
  const [endorsed, setEndorsed] = useState<boolean | null>(null);   // null = unknown until a wallet is connected and read
  const [phase, setPhase] = useState<"idle" | "sending" | "confirming">("idle");
  const [note, setNote] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [switching, setSwitching] = useState(false);
  const wrongChain = isConnected && chainId !== network.chainId;
  const self = !!address && address.toLowerCase() === target;

  // the chain is the source of truth for the count; the API row can trail it by a few blocks
  const readCount = async () => {
    if (!pub) return;
    try { setCount(Number(await pub.readContract({ address: network.endorse, abi: ENDORSE_ABI, functionName: "endorsementCount", args: [target] }))); }
    catch { /* keep the API's number */ }
  };
  useEffect(() => { void readCount(); }, [pub]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!pub || !address || wrongChain) { setEndorsed(null); return; }
    let live = true;
    pub.readContract({ address: network.endorse, abi: ENDORSE_ABI, functionName: "hasEndorsed", args: [target, address] })
      .then((v) => { if (live) setEndorsed(v); }).catch(() => { if (live) setEndorsed(null); });
    return () => { live = false; };
  }, [pub, address, wrongChain, network.endorse, target]);

  async function send(fn: "endorse" | "revoke") {
    if (!pub) return;
    setNote(null); setPhase("sending");
    try {
      const hash = await writeContractAsync({ address: network.endorse, abi: ENDORSE_ABI, functionName: fn, args: [target], chainId: network.chainId });
      setPhase("confirming");
      const r = await pub.waitForTransactionReceipt({ hash });
      if (r.status !== "success") { setNote({ tone: "error", text: "The transaction was mined but reverted. Nothing changed." }); return; }
      setEndorsed(fn === "endorse");
      await readCount();
      setNote({ tone: "ok", text: fn === "endorse" ? "Endorsed on-chain." : "Endorsement revoked." });
      router.refresh();   // re-render the server parts of the page (directory row, API counts) without a reload
    } catch (e) { setNote({ tone: "error", text: explain(e) }); }
    finally { setPhase("idle"); }
  }

  const switchChain = async () => {
    const w = (window as unknown as { ethereum?: Eip1193 }).ethereum; if (!w) return;
    setSwitching(true); setNote(null);
    try { await addOrSwitchChain(w, chainParams(network)); }
    catch (e) { setNote({ tone: "error", text: explain(e) }); }
    finally { setSwitching(false); }
  };

  const busy = phase !== "idle";
  let control: React.ReactNode;
  if (!isConnected) {
    control = connectors.length === 0
      ? <span className="text-[12px] text-muted">Install a browser wallet to endorse</span>
      : <button type="button" disabled={connecting} onClick={() => connect({ connector: connectors[0]!, chainId: network.chainId })}
                className={`${pill} border-line-strong text-text hover:border-text`}>{connecting ? "Connecting…" : "Connect to endorse"}</button>;
  } else if (wrongChain) {
    control = <button type="button" disabled={switching} onClick={switchChain} className={`${pill} border-warn text-warn hover:bg-warn/10`}>
      {switching ? "Waiting for wallet…" : `Switch to ${network.chainName} (${network.chainId})`}</button>;
  } else if (busy) {
    control = <button type="button" disabled aria-live="polite" className={`${pill} border-line-strong text-text`}>{phase === "sending" ? "Confirm in your wallet…" : "Waiting for the block…"}</button>;
  } else if (self) {
    control = <span className="text-[12px] text-muted">A contract can&apos;t endorse itself</span>;
  } else if (endorsed) {
    control = <span className="inline-flex items-center gap-2">
      <span className={`${pill} border-good text-good`}>Endorsed</span>
      <button type="button" onClick={() => send("revoke")} className="text-[12px] text-muted underline-offset-4 hover:text-text hover:underline">Revoke</button>
    </span>;
  } else {
    control = <button type="button" disabled={endorsed === null} onClick={() => send("endorse")}
                      className={`${pill} border-accent bg-accent text-accent-ink hover:opacity-90`}>Endorse</button>;
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <Count count={count} weighted={weighted} />
      {control}
      {(note || connectError) && (
        <span role={note?.tone === "ok" ? "status" : "alert"} className={`basis-full text-[12px] ${note?.tone === "ok" ? "text-good" : "text-danger"}`}>
          {note?.text ?? explain(connectError)}
        </span>
      )}
    </span>
  );
}

/** Count + Endorse control for /p/[address]. Without a configured RoskiEndorse it shows the count alone. */
export function Endorse(props: Props) {
  if (!props.network) return <Count count={props.count} weighted={props.weighted} />;
  return <WalletProvider network={props.network}><Flow {...props} network={props.network} /></WalletProvider>;
}
