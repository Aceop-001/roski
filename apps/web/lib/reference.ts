/**
 * Roski reference contracts: ten small algorithm contracts the Roski team deployed on QIE mainnet on 2026-11-30, each
 * from a team-controlled wallet that then claimed an owner-verified passport (docs/DEPLOYMENTS.md). They show naming
 * end to end; they are not third-party adoption, and the site says so wherever they appear.
 */
export const REFERENCE_CONTRACTS: ReadonlySet<string> = new Set([
  "0x51b980348bf48e80454686145fab576dfb14a5fd",   // euclid-gcd
  "0xa15de304c7af55e3f8768fa0fa4b98bfe11d08fe",   // newton-sqrt
  "0x55a3d7eba44c24a26990bb5b6451bcff7b1251f4",   // modexp-square-multiply
  "0xe79fd4dab4982d2b92be3a31d254087c04d2beeb",   // miller-rabin-u64
  "0xe3dab31ef285bfa02efcc067de91529022bd5142",   // fibonacci-doubling
  "0xec56afbab807e80fbdf93eccda6da0884b208119",   // binomial-coefficient
  "0x7aaf76bf34213247c549b67166a6578d48682953",   // modular-inverse
  "0x45eac9b2a15a3f98d9e3af468e7b3686e77dec21",   // collatz-steps
  "0xb770c1351cd355b6ad2d9def58300a3fdd9a7a88",   // catalan-numbers
  "0xc532f8588c08e0664c3df17ae2639d8c1fafb23c",   // integer-log2
]);

export const isReference = (address: string) => REFERENCE_CONTRACTS.has(address.toLowerCase());
export const REFERENCE_NOTE = "A Roski reference contract: deployed by the Roski team to show naming end to end. Not third-party adoption.";
