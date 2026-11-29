import { Command, CommanderError } from "commander";
import { resolve, listContracts, RoskiError, type Options } from "@roski/sdk";

export type Deps = { fetch?: typeof fetch; stdout?: (s: string) => void; stderr?: (s: string) => void };

/** §12 exit codes: 0 success · 1 not_found · 2 transport error (and usage / invalid input). */
export const EXIT = { ok: 0, notFound: 1, transport: 2 } as const;
const SAFETY_NOTE = "Verified source code means the source was published. It does not mean the owner controls this contract or that it is safe.";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const row = (k: string, v: string) => `${k.padEnd(14)}${v}`;
const date = (u: number | null) => (u === null ? "—" : new Date(u * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC");

export async function run(argv: string[], deps: Deps = {}): Promise<number> {
  const out = deps.stdout ?? ((s: string) => process.stdout.write(s + "\n"));
  const err = deps.stderr ?? ((s: string) => process.stderr.write(s + "\n"));
  const opts: Options = { fetch: deps.fetch };
  let code: number = EXIT.ok;

  const program = new Command()
    .name("roski")
    .description("Verifiable names and owners for QIE contracts. API: $ROSKI_API_URL (default https://roski-core-production.up.railway.app/api/v1)")
    .exitOverride()
    .configureOutput({ writeOut: (s) => out(s.trimEnd()), writeErr: (s) => err(s.trimEnd()) });

  program.command("resolve").argument("<address>", "contract address").description("print the passport name, owner and attestation")
    .action(async (a: string) => {
      const r = await resolve(a, opts);
      if (r.claimed) {
        out(row("name", r.name ?? "—")); out(row("owner", r.owner ?? "—")); out(row("attested", r.attested ? "yes" : "no"));
        out(row("owner check", r.owner_verified ? "owner() matched the claimant" : "self-declared"));
        out(row("claimed at", date(r.claimed_at)));
      } else {
        out(r.revoked ? `revoked — last holder ${r.owner ?? "unknown"} is the only address that can re-claim it`
                      : "no passport: nobody has claimed this contract on Roski");
        code = EXIT.notFound;
      }
    });

  program.command("check").argument("<address>", "contract address").description("print one verdict: found, revoked or none")
    .action(async (a: string) => {
      const r = await resolve(a, opts);
      if (r.claimed && r.owner) {
        out(`Passport found — “${r.name}” held by ${short(r.owner)} (${r.owner_verified ? "owner() matched at claim" : "self-declared"})`);
      } else if (r.revoked) {
        out(`Passport revoked — last holder ${r.owner ? short(r.owner) : "unknown"} is the only address that can re-claim it`);
      } else {
        out("No passport — nobody has claimed this contract on Roski. That says nothing about whether it is safe.");
      }
      out(SAFETY_NOTE);
    });

  program.command("list").description("list registry contracts (most active first)")
    .option("--verified", "only contracts with published source")
    .option("--limit <n>", "1–100", "25")
    .action(async (o: { verified?: boolean; limit: string }) => {
      const limit = Number(o.limit);
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new RoskiError("invalid_query", "--limit must be an integer 1–100");
      const { items } = await listContracts({ verified: o.verified ? true : undefined, limit }, opts);
      if (!items.length) out("no contracts match");
      for (const c of items) {
        const id = c.identity_status === "claimed" ? "passport" : c.identity_status === "revoked" ? "revoked" : "no passport";
        out(`${c.address}  ${(c.name ?? "(unnamed)").padEnd(24).slice(0, 24)}  ${String(c.tx_count_indexed).padStart(6)} txs/window  ${id}${c.is_verified ? " · source published" : ""}`);
      }
    });

  try {
    await program.parseAsync(argv, { from: "user" });
    return code;
  } catch (e) {
    if (e instanceof CommanderError) return e.exitCode === 0 ? EXIT.ok : EXIT.transport;   // --help / --version: 0; usage: 2
    if (e instanceof RoskiError) {
      err(`roski: ${e.code === "invalid_address" ? "invalid address — " : ""}${e.message}`);
      return e.code === "not_found" ? EXIT.notFound : EXIT.transport;
    }
    err(`roski: ${(e as Error).message}`);
    return EXIT.transport;
  }
}
