/** Roski's own QIE mainnet contracts (chain 1990), source-verified on the explorer. docs/DEPLOYMENTS.md is the record. */
export const ROSKI_CONTRACTS = [
  { name: "BuildPassport", address: "0x3c70e3ae2fc985bd41d47249a4668c8bc612b8c7" },
  { name: "ValidatorNames", address: "0x2035dce456b5b74c563a86fbdb036541b2be1ca6" },
  { name: "RoskiGate", address: "0xb3022b4736bd2aec04f4662eb7661886c4b6f650" },
] as const;

/** Who holds authority (docs/DEPLOYMENTS.md, P2 handover 2026-11-29): the throwaway deployer renounced every role. */
export const ROSKI_ROLES = {
  deployer: "0x656dCd8563Eea4AdD1A60939f666D5e3725B9178",
  owner: "0x0FdEe24dbc6EDCa4316312C7461658F4A26e6007",
} as const;
