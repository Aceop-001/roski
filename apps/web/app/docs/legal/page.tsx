import type { Metadata } from "next";
import { DocShell, DocSection } from "@/components/doc-shell";

export const metadata: Metadata = { title: "Legal", description: "Terms of use, privacy, disclaimers and licences for Roski." };

const SECTIONS = [["terms", "Terms of use"], ["privacy", "Privacy"], ["disclaimers", "Disclaimers"], ["names", "Names & disputes"], ["licences", "Licences"]] as const;

function P({ children }: { children: React.ReactNode }) { return <p className="max-w-[70ch] text-[15px] leading-7 text-muted">{children}</p>; }
function Items({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <dl className="grid gap-3 md:grid-cols-2">
      {items.map(([k, v]) => <div key={k} className="rounded-[14px] border border-line bg-surface p-5"><dt className="font-semibold">{k}</dt><dd className="mt-2 text-[14px] leading-6 text-muted">{v}</dd></div>)}
    </dl>
  );
}

export default function Legal() {
  return (
    <DocShell current="/docs/legal" sections={SECTIONS}>
      <header>
        <p className="text-sm text-muted">Documentation</p>
        <h1 className="display mt-2 text-[clamp(42px,6vw,80px)]">Legal</h1>
        <p className="mt-4 max-w-[64ch] text-[16px] leading-7 text-muted">Plain-language terms for using Roski. This page is not legal advice; if you need advice for your situation, ask a lawyer.</p>
      </header>

      <DocSection id="terms" title="Terms of use">
        <P>Roski is a public, read-only website and API over the QIE blockchain, plus smart contracts anyone can call. By using them you agree to the following.</P>
        <Items items={[
          ["Provided as is", "The website, API, SDK, CLI and contracts are provided as is, without warranty of any kind, express or implied, including fitness for a purpose."],
          ["Your wallet, your transactions", "Claims are signed and sent by your own wallet. You pay the gas, and on-chain transactions cannot be undone by Roski."],
          ["Claim only what you control", "Only claim contracts you or your organisation control. Misleading names may be revoked by the admin role."],
          ["Fair use of the API", "The public API is rate-limited (60 requests/min per IP). Don't try to get around the limit or degrade the service."],
          ["Availability", "The service can be paused, changed or stopped. Pausing stops new claims; it never moves or rewrites existing passports."],
          ["Your own judgement", "Nothing on Roski is financial, investment or security advice. Decide for yourself before interacting with any contract."],
        ]} />
      </DocSection>

      <DocSection id="privacy" title="Privacy">
        <P>Roski collects as little as it can. What exists:</P>
        <Items items={[
          ["On-chain data is public", "Passports, names, owners and signatures live on QIE mainnet. Anyone can read them, forever; Roski cannot delete them."],
          ["Server logs", "The API host keeps request logs (IP address, path, status, timing) for operations and abuse prevention."],
          ["Rate limiting", "Your IP is held in memory for about two minutes to count requests. It is not written to the database."],
          ["No cookies, no analytics", "No tracking cookies and no analytics scripts. The site stores one item in your browser: your light/dark choice (roski-theme)."],
          ["Your wallet", "Roski never sees your private key. Connecting a wallet shares your public address with the page, in your browser."],
          ["Hosting", "The website runs on Vercel and the API on Railway; their own infrastructure logs apply."],
        ]} />
      </DocSection>

      <DocSection id="disclaimers" title="Disclaimers">
        <ul className="max-w-[72ch] space-y-3 text-[15px] leading-7 text-muted">
          <li>• A passport is a <span className="text-text">name and an owner check</span>, not an audit, endorsement or safety rating.</li>
          <li>• <span className="text-text">Owner-verified</span> means the contract&apos;s owner() matched the claimant at claim time. <span className="text-text">Self-declared</span> means it did not, or there was no owner().</li>
          <li>• <span className="text-text">Source published</span> is a separate fact, taken from the QIE explorer.</li>
          <li>• Third-party data (explorer metadata, RPC answers) is shown as received and may be wrong or late.</li>
          <li>• No third-party security audit has been done.</li>
        </ul>
      </DocSection>

      <DocSection id="names" title="Names & disputes">
        <P>Names are unique and first-come. Roski does not check trademarks. If a name impersonates you or your project, open an issue on the project&apos;s GitHub repository with evidence of control (for example a transaction from the contract&apos;s owner). The admin role can revoke a passport, which frees the name; it cannot assign a name to someone else.</P>
      </DocSection>

      <DocSection id="licences" title="Licences">
        <Items items={[
          ["Smart contracts", "MIT (SPDX header in each source file)."],
          ["Dependencies", "OpenZeppelin Contracts v5.0.2 (MIT); website and API packages under their own licences."],
          ["Website, API, SDK, CLI", "No licence file has been published for the repository yet, so no licence is granted for that code beyond viewing it."],
          ["Fonts", "Inter Tight and JetBrains Mono, both under the SIL Open Font License."],
        ]} />
      </DocSection>
    </DocShell>
  );
}
