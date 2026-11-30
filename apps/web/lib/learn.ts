/**
 * /learn: six short, plain explainers. Each ends with a real QIE mainnet contract from the directory, with facts read
 * from the chain on the date given (cast call / cast storage against rpc1mainnet.qie.digital). Signals only: no page
 * says whether a contract is safe.
 */
export type LearnExample = { address: `0x${string}`; label: string; facts: string[] };
export type LearnPage = { slug: string; title: string; summary: string; body: string[]; example: LearnExample };

export const LEARN_READ_ON = "2026-11-30";

export const LEARN: LearnPage[] = [
  {
    slug: "approval-drainers",
    title: "Approval drainers",
    summary: "An approval lets another address move your tokens later, without asking again.",
    body: [
      "When you use a token with an app, your wallet usually signs approve(spender, amount) on the token contract. From then on the spender can call transferFrom and move up to that amount out of your wallet, at any time, without another prompt. Many apps ask for an unlimited amount so you only approve once.",
      "A drainer is a contract or page built to collect those approvals. The approve screen looks routine, so people sign it. Later, often days later, the spender sweeps every approved token in one transaction. Nothing in the token contract is broken; it does exactly what the approval said.",
      "Read the spender address before you approve, and prefer a specific amount over unlimited. Approvals stay until you change them: setting the allowance back to zero is the only way to take one back.",
    ],
    example: { address: "0x3f43da82ec9a4f5285f10faf1f26eca7319e5da5", label: "QUSDC",
      facts: ["symbol() = QUSDC, decimals() = 6", "a token with approve / transferFrom: any approval you give for it is a standing permission", "source published on the QIE explorer"] },
  },
  {
    slug: "proxy-upgrades",
    title: "Proxy upgrades",
    summary: "A proxy keeps its address while the code behind it can be swapped.",
    body: [
      "A proxy is a small contract that forwards every call to a second contract, the implementation, and runs that code against its own storage. Users always talk to the proxy address. Whoever is allowed to upgrade can point the proxy at a new implementation, and from that block on the same address runs different code.",
      "Upgrades fix bugs, but they also mean the code you read last week may not be the code that runs today. The standard ERC-1967 layout stores the implementation address in a fixed storage slot, so anyone can read it with one call.",
      "When a contract is a proxy, check three things: which implementation it points to now, whether that implementation's source is published, and who is allowed to upgrade it. A verified proxy says nothing about the implementation behind it.",
    ],
    example: { address: "0x8777d01d509d0ea71fb38f88f79867da558d5018", label: "ERC1967Proxy",
      facts: ["implementation slot (ERC-1967) = 0x9d00…97cd", "admin slot empty: the UUPS pattern, where the implementation's own code decides who may upgrade", "owner() = 0x9a68…06a4, an address with no code (a single key)"] },
  },
  {
    slug: "admin-keys",
    title: "Admin keys",
    summary: "Many contracts give one address special powers. Who holds it matters.",
    body: [
      "Contracts often have an owner or admin: an address that can pause transfers, change fees, set prices, mint, or replace the code. These functions are normal for running a protocol, and they are also the most direct way a protocol can change under you.",
      "What matters is what the key can do and who holds it. An address with no code is a single private key: whoever has it acts alone. A multisig contract needs several signers. A timelock adds a delay, so users can see a change coming before it takes effect.",
      "You can read most of this yourself: call owner() or admin(), then check whether that address has code. The function list in the published source tells you what the key is able to do.",
    ],
    example: { address: "0x69a31e3d361c69b37463aa67ef93067dc760fbd4", label: "Unitroller",
      facts: ["admin() = 0x33a6…004E, an address with no code (a single key)", "pendingAdmin() = none", "comptrollerImplementation() = 0x8e66…51b6: the admin can propose a new implementation"] },
  },
  {
    slug: "fake-token-contracts",
    title: "Fake token contracts",
    summary: "Anyone can deploy a token with any name and symbol.",
    body: [
      "A token's name and symbol are strings the deployer types in. Nothing on-chain stops two contracts from both calling themselves Wrapped QIE with the symbol WQIE. Wallets and explorers show those strings as they are, so a copy can look identical to the token you meant.",
      "The address is the only thing that identifies a token. Before you buy, send or approve, get the address from a source you already trust, such as the project's own site or docs, and compare every character, not just the first and last few.",
      "Other signals help but don't decide on their own: whether the source is published, who deployed it, how long it has been active, and whether the project points to this exact address. Roski shows the deployer and activity on every contract page.",
    ],
    example: { address: "0x0087904d95bee9e5f24dc8852804b547981a9139", label: "Wrapped QIE (0x0087…)",
      facts: ["name() = Wrapped QIE, symbol() = WQIE, decimals() = 18", "a second contract, 0x883e…074b, returns the same name, symbol and decimals", "this one's source is not published on the explorer; the other's is. Neither fact says which one a given app uses."] },
  },
  {
    slug: "signature-phishing",
    title: "Signature phishing (EIP-712)",
    summary: "A signature can be as powerful as a transaction, and it costs no gas to give away.",
    body: [
      "EIP-712 lets a wallet show a structured message, field by field, before you sign it. Apps use it for logins, orders and gasless approvals such as permit. The signature is not a transaction, so your wallet may present it as harmless, but whoever holds it can submit it on-chain and act on your behalf.",
      "Phishing pages ask for a signature whose fields grant something: a permit for your tokens, an order that sells them for nothing, a delegation. Read the domain (which contract and which chain) and every field. If a field is a spender, an amount or a deadline you did not expect, stop.",
      "Good typed messages bind themselves to one contract, one chain, a nonce and a deadline, so a signature can't be replayed elsewhere or later.",
    ],
    example: { address: "0x3c70e3ae2fc985bd41d47249a4668c8bc612b8c7", label: "BuildPassport",
      facts: ["Roski's claim contract: a claim is an EIP-712 message bound to this contract, chain 1990, the claimant, a nonce and a 30-minute deadline", "the signature only works if the same wallet sends the transaction", "the home page walks through every field of that message"] },
  },
  {
    slug: "what-a-passport-proves",
    title: "What a passport proves, and what it doesn't",
    summary: "A Roski passport is a name and a record of who claimed it.",
    body: [
      "A passport records three things on-chain: the name, the wallet that claimed it, and whether the contract's own owner() returned that wallet at the moment of the claim. When it did, the passport is owner-verified. When it didn't, or the contract has no owner(), it is self-declared: the claimant named it, and nothing more was checked.",
      "A passport does not say the code is correct, audited or safe. It does not follow later ownership changes: owner() is checked once, at claim time. It does not vouch for the people behind the name.",
      "Use it to answer one question: is this the contract the named project says it is? For everything else, read the signals on its page: source, proxy, admin key, activity.",
    ],
    example: { address: "0x96466aff3fd5602cea0563bec105e049a56feae0", label: "roski-demo",
      facts: ["passport name roski-demo, owner-verified: owner() returned the claimant at claim time", "owner() today = 0x656d…9178", "compare BuildPassport (0x3c70…b8c7): a passport too, but self-declared"] },
  },
];
