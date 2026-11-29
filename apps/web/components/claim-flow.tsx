"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError, keccak256, toBytes, zeroHash } from "viem";
import { useAccount, useConnect, useDisconnect, usePublicClient, useSignTypedData, useWaitForTransactionReceipt, useWriteContract } from "wagmi";
import { WalletProvider, type ClaimNetwork } from "@/lib/wallet";
import { addOrSwitchChain, chainParams, type Eip1193 } from "@/lib/qie-chain";
import { OWNER_ABI, PASSPORT_ABI, claimErrorMessage, claimTypedData, previewBlocker, validateName } from "@/lib/claim";

type Preview = { blocker: string | null; ownerVerified: boolean | null; ownerAddr: string | null; paused: boolean; loading: boolean; error: string | null };

function explain(e: unknown): string {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return "You cancelled the request in your wallet. Nothing was signed or sent.";
    const rev = e.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    if (rev?.data?.errorName) return claimErrorMessage(rev.data.errorName);
    return e.shortMessage;
  }
  return (e as Error)?.message ?? String(e);
}

function Step({ n, label, state }: { n: number; label: string; state: "done" | "now" | "todo" }) {
  return (
    <li className={`flex items-center gap-2 text-xs ${state === "now" ? "text-text" : state === "done" ? "text-accent" : "text-muted"}`}>
      <span className={`grid h-5 w-5 place-items-center rounded-full border font-mono text-[10px] ${state === "now" ? "border-text" : state === "done" ? "border-accent" : "border-line"}`}>{state === "done" ? "✓" : n}</span>{label}
    </li>
  );
}

function Flow({ network, target, initialName }: { network: ClaimNetwork; target: `0x${string}`; initialName: string }) {
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors, isPending: connecting, error: connectError } = useConnect();
  const { disconnect } = useDisconnect();
  const injectedWallet = () => (typeof window === "undefined" ? undefined : (window as unknown as { ethereum?: Eip1193 }).ethereum);
  const params = chainParams(network);
  const [walletChain, setWalletChain] = useState<number | null>(null);   // read before connecting; needs no permission
  const [switching, setSwitching] = useState(false);
  const [chainError, setChainError] = useState<string | null>(null);
  const readWalletChain = async () => {
    const w = injectedWallet(); if (!w) return;
    try { setWalletChain(Number(await w.request({ method: "eth_chainId" }))); } catch { setWalletChain(null); }
  };
  useEffect(() => { void readWalletChain(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const addNetwork = async () => {
    const w = injectedWallet(); if (!w) return;
    setSwitching(true); setChainError(null);
    try { await addOrSwitchChain(w, params); await readWalletChain(); }
    catch (e) { setChainError((e as { code?: number }).code === 4001 ? "You cancelled the request in your wallet." : explain(e)); }
    finally { setSwitching(false); }
  };
  const addButton = (
    <button type="button" disabled={switching} onClick={addNetwork}
            className="rounded-sm bg-accent px-4 py-2 text-sm font-medium text-bg disabled:opacity-50">{switching ? "Waiting for wallet…" : `Add ${params.chainName}`}</button>
  );
  const pub = usePublicClient({ chainId: network.chainId });
  const { signTypedDataAsync } = useSignTypedData();
  const { writeContractAsync } = useWriteContract();

  const [name, setName] = useState(initialName);
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<Preview>({ blocker: null, ownerVerified: null, ownerAddr: null, paused: false, loading: false, error: null });
  const [phase, setPhase] = useState<"idle" | "signing" | "sending" | "confirming">("idle");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const receipt = useWaitForTransactionReceipt({ hash: txHash, chainId: network.chainId });

  const nameError = name ? validateName(name) : null;
  const wrongChain = isConnected && chainId !== network.chainId;
  const commitHash = useMemo(() => (note.trim() ? keccak256(toBytes(note.trim())) : zeroHash), [note]);

  // Preview: the contract's own checks, read before anything is signed (§6.4 steps 3–5, §6.5).
  useEffect(() => {
    if (!pub || !address || wrongChain || !name || nameError) return;
    let live = true;
    setPreview((p) => ({ ...p, loading: true, error: null }));
    const t = setTimeout(async () => {
      try {
        const [res, taken, paused] = await Promise.all([
          pub.readContract({ address: network.passport, abi: PASSPORT_ABI, functionName: "resolve", args: [target] }),
          pub.readContract({ address: network.passport, abi: PASSPORT_ABI, functionName: "nameOwner", args: [keccak256(toBytes(name))] }),
          pub.readContract({ address: network.passport, abi: PASSPORT_ABI, functionName: "paused" }),
        ]);
        let ownerAddr: string | null = null;
        try { ownerAddr = (await pub.readContract({ address: target, abi: OWNER_ABI, functionName: "owner" })).toLowerCase(); } catch { ownerAddr = null; }
        if (!live) return;
        setPreview({ loading: false, error: null, paused,
          blocker: paused ? claimErrorMessage("EnforcedPause")
            : previewBlocker({ resolve: { claimed: res[0], revoked: res[6], owner: res[1] }, account: address, nameTaken: taken !== BigInt(0) }),
          ownerAddr, ownerVerified: ownerAddr === null ? false : ownerAddr === address.toLowerCase() });
      } catch (e) { if (live) setPreview((p) => ({ ...p, loading: false, error: explain(e) })); }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [pub, address, wrongChain, name, nameError, network.passport, target]);

  async function submit() {
    if (!address || !pub) return;
    setFailure(null);
    try {
      setPhase("signing");
      const nonce = await pub.readContract({ address: network.passport, abi: PASSPORT_ABI, functionName: "nonces", args: [address] });
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 30 * 60);
      const td = claimTypedData({ chainId: network.chainId, passport: network.passport, contractAddr: target, claimant: address, name, commitHash, nonce, deadline });
      const signature = await signTypedDataAsync(td);
      setPhase("sending");
      const hash = await writeContractAsync({ address: network.passport, abi: PASSPORT_ABI, functionName: "claim",
        args: [target, name, commitHash, deadline, signature], chainId: network.chainId });
      setTxHash(hash); setPhase("confirming");
    } catch (e) { setFailure(explain(e)); setPhase("idle"); }
  }

  const done = receipt.data?.status === "success";
  const reverted = receipt.data?.status === "reverted";
  const step = done ? 4 : txHash ? 3 : isConnected && !wrongChain ? 2 : 1;
  const busy = phase !== "idle" && !reverted;
  const canSubmit = isConnected && !wrongChain && !!name && !nameError && !preview.loading && !preview.blocker && !preview.error && !busy && !done;

  return (
    <div className="mt-8">
      <ol className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Progress">
        <Step n={1} label="Connect" state={step > 1 ? "done" : "now"} />
        <Step n={2} label="Preview" state={step > 2 ? "done" : step === 2 ? "now" : "todo"} />
        <Step n={3} label="Sign + send" state={step > 3 ? "done" : step === 3 ? "now" : "todo"} />
        <Step n={4} label="Done" state={done ? "done" : "todo"} />
      </ol>

      <div className="mt-6 rounded-md border border-line bg-surface p-5 sm:p-6">
        {!isConnected ? (
          <div>
            {walletChain !== null && walletChain !== network.chainId && (
              <div className="mb-5 border-b border-line pb-5">
                <p className="text-sm text-text">Your wallet is on chain {walletChain}. Passports live on {params.chainName} ({network.chainId}).</p>
                <div className="mt-3">{addButton}</div>
                {chainError && <p role="alert" className="mt-3 text-sm text-danger">{chainError}</p>}
              </div>
            )}
            <p className="text-sm text-muted">Connect the wallet that deployed or controls this contract. Roski uses your browser wallet only — no keys leave it.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {connectors.length === 0 && <p className="text-sm text-warn">No browser wallet detected. Install MetaMask or OKX Wallet, then reload.</p>}
              {connectors.map((c) => (
                <button key={c.uid} type="button" disabled={connecting} onClick={() => connect({ connector: c, chainId: network.chainId })}
                        className="rounded-sm bg-accent px-4 py-2 text-sm font-medium text-bg disabled:opacity-50">
                  {connecting ? "Connecting…" : `Connect ${c.name}`}
                </button>
              ))}
            </div>
            {connectError && <p role="alert" className="mt-3 text-sm text-danger">{explain(connectError)}</p>}
          </div>
        ) : wrongChain ? (
          <div>
            <p className="text-sm text-text">Your wallet is on chain {chainId}. The passport lives on {params.chainName} ({network.chainId}).</p>
            <div className="mt-4">{addButton}</div>
            {chainError && <p role="alert" className="mt-3 text-sm text-danger">{chainError}</p>}
          </div>
        ) : done ? (
          <div>
            <p className="display text-4xl text-accent">Passport claimed.</p>
            <p className="mt-3 text-sm text-muted">“{name}” is now the on-chain name of this contract, held by <span className="font-mono text-text">{address}</span>.</p>
            <div className="mt-5 flex flex-wrap gap-4 text-sm">
              <a className="text-accent underline-offset-4 hover:underline" target="_blank" rel="noreferrer noopener" href={`${network.explorerUrl.replace(/\/$/, "")}/tx/${txHash}`}>View transaction ↗</a>
              <Link className="text-accent underline-offset-4 hover:underline" href={`/check/${target}`}>Open the checker →</Link>
            </div>
            <p className="mt-4 break-all font-mono text-xs text-muted">tx {txHash} · block {receipt.data?.blockNumber.toString()}</p>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="flex flex-col gap-5">
            <p className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted">Connected <span className="text-text">{address}</span>
              <button type="button" onClick={() => disconnect()} className="text-muted underline-offset-4 hover:text-text hover:underline">disconnect</button></p>
            <div>
              <label htmlFor="name" className="text-xs text-muted">Name</label>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={64} autoComplete="off" spellCheck={false} disabled={busy}
                     aria-invalid={!!nameError} aria-describedby="name-help"
                     className="mt-1 h-11 w-full rounded-sm border border-line bg-surface-2 px-3 font-mono text-sm text-text focus:border-accent focus:outline-none" />
              <p id="name-help" className={`mt-1 text-xs ${nameError ? "text-danger" : "text-muted"}`}>{nameError ?? "Lowercase letters, digits and inner hyphens. Unique across Roski."}</p>
            </div>
            <div>
              <label htmlFor="note" className="text-xs text-muted">Commitment note <span className="text-muted">(optional — e.g. repo URL; only its hash goes on-chain)</span></label>
              <input id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} disabled={busy}
                     className="mt-1 h-11 w-full rounded-sm border border-line bg-surface-2 px-3 font-mono text-sm text-text focus:border-accent focus:outline-none" />
              <p className="mt-1 break-all font-mono text-[11px] text-muted">commitHash {commitHash}</p>
            </div>
            <div aria-live="polite" className="rounded-sm border border-line px-4 py-3 text-sm">
              {!name || nameError ? <span className="text-muted">Enter a valid name to run the checks.</span>
                : preview.loading ? <span className="text-muted">Checking the passport contract…</span>
                : preview.error ? <span className="text-danger">Could not read the passport contract: {preview.error}</span>
                : preview.blocker ? <span className="text-danger">{preview.blocker}</span>
                : <span className="text-text">Ready. {preview.ownerVerified
                    ? <>This contract’s <span className="font-mono">owner()</span> is your wallet, so the passport will be <span className="text-accent">owner-verified</span>.</>
                    : <>This contract’s <span className="font-mono">owner()</span> {preview.ownerAddr ? <>is <span className="font-mono">{preview.ownerAddr}</span>, not you</> : "is not readable"}, so the passport will be <span className="text-warn">self-declared</span>.</>}
                  </span>}
            </div>
            {failure && <p role="alert" className="rounded-sm border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{failure}</p>}
            {reverted && <p role="alert" className="text-sm text-danger">The transaction was mined but reverted. Nothing was claimed.</p>}
            <button type="submit" disabled={!canSubmit}
                    className="self-start rounded-sm bg-accent px-5 py-2.5 text-sm font-medium text-bg disabled:cursor-not-allowed disabled:opacity-40">
              {phase === "signing" ? "Sign in your wallet…" : phase === "sending" ? "Confirm the transaction…" : phase === "confirming" ? "Waiting for the block…" : "Sign and claim"}
            </button>
            <p className="text-xs text-muted">You sign a typed message (nonce + 30-minute deadline), then send one transaction from the same wallet. Gas is paid in QIE.</p>
          </form>
        )}
      </div>
    </div>
  );
}

export function ClaimFlow(props: { network: ClaimNetwork; target: `0x${string}`; initialName: string }) {
  return <WalletProvider network={props.network}><Flow {...props} /></WalletProvider>;
}
