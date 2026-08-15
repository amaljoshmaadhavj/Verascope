export interface ZKProof {
  proof: any;
  publicSignals: string[];
}

export interface ZKInput {
  dobYear: number;
  currentYear: number;
}

export async function generateAgeProof(_input: ZKInput): Promise<ZKProof> {
  throw new Error('ZK proof generation not supported on native');
}

export async function verifyAgeProof(_proof: any, _publicSignals: string[]): Promise<boolean> {
  return false;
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
