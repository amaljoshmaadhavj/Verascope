// Web implementation — snarkjs works fine in the browser (no Node built-ins needed).
// Metro picks this file for platform=web.

// eslint-disable-next-line @typescript-eslint/no-require-imports
const snarkjs = require('snarkjs');

export interface ZKProof {
  proof: any;
  publicSignals: string[];
}

export interface ZKInput {
  dobYear: number;
  currentYear: number;
}

export async function generateAgeProof(input: ZKInput): Promise<ZKProof> {
  const wasmPath = require('../assets/age_check.wasm.bin');
  const zkeyPath = require('../assets/age_check_final.zkey.bin');

  const { proof, publicSignals } = await snarkjs.groth16.fullProve(
    { birth_year: input.dobYear, current_year: input.currentYear, age_threshold: 18 },
    wasmPath,
    zkeyPath
  );

  return { proof, publicSignals };
}

export async function verifyAgeProof(proof: any, publicSignals: string[]): Promise<boolean> {
  try {
    const vkey = require('../assets/verification_key.json');
    return await snarkjs.groth16.verify(vkey, publicSignals, proof);
  } catch {
    return false;
  }
}

export function extractDOBFromVC(vcPayload: any): number | null {
  try {
    const claims = vcPayload.vc?.credentialSubject || {};
    const dob = claims.dob;
    if (!dob) return null;
    return new Date(dob).getFullYear();
  } catch {
    return null;
  }
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}
