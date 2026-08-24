import * as SecureStore from 'expo-secure-store';

const VC_STORAGE_KEY = 'verascope_vcs';
const VC_PREFIX = 'vc_';

export interface StoredVC {
  id: string;
  vc: string;
  payload: any;
  issuedAt: string;
  expiresAt: string;
}

export async function saveVC(vc: string): Promise<StoredVC> {
  try {
    const payload = decodeJWT(vc);
    const storedVC: StoredVC = {
      id: payload.jti || generateId(),
      vc,
      payload,
      issuedAt: payload.iat ? new Date(payload.iat * 1000).toISOString() : new Date().toISOString(),
      expiresAt: payload.exp ? new Date(payload.exp * 1000).toISOString() : '',
    };

    const existingVCs = await listVCs();
    const updatedVCs = [...existingVCs, storedVC];
    
    await SecureStore.setItemAsync(VC_STORAGE_KEY, JSON.stringify(updatedVCs));
    return storedVC;
  } catch (error) {
    console.error('Error saving VC:', error);
    throw error;
  }
}

export async function listVCs(): Promise<StoredVC[]> {
  try {
    const vcsJson = await SecureStore.getItemAsync(VC_STORAGE_KEY);
    if (!vcsJson) return [];
    
    const vcs: StoredVC[] = JSON.parse(vcsJson);
    return vcs.sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());
  } catch (error) {
    console.error('Error listing VCs:', error);
    return [];
  }
}

export async function getVC(id: string): Promise<StoredVC | null> {
  try {
    const vcs = await listVCs();
    return vcs.find(vc => vc.id === id) || null;
  } catch (error) {
    console.error('Error getting VC:', error);
    return null;
  }
}

export async function deleteVC(id: string): Promise<void> {
  try {
    const vcs = await listVCs();
    const updatedVCs = vcs.filter(vc => vc.id !== id);
    await SecureStore.setItemAsync(VC_STORAGE_KEY, JSON.stringify(updatedVCs));
  } catch (error) {
    console.error('Error deleting VC:', error);
    throw error;
  }
}

export async function clearAllVCs(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(VC_STORAGE_KEY);
  } catch (error) {
    console.error('Error clearing VCs:', error);
    throw error;
  }
}

function decodeJWT(jwt: string): any {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) {
      throw new Error('Invalid JWT format');
    }
    
    const payload = parts[1];
    const decoded = atob(payload);
    return JSON.parse(decoded);
  } catch (error) {
    console.error('Error decoding JWT:', error);
    throw error;
  }
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function isVCExpired(vc: StoredVC): boolean {
  if (!vc.expiresAt) return false;
  return new Date(vc.expiresAt) < new Date();
}

export function getVCSubject(vc: StoredVC): string {
  return vc.payload.sub || '';
}

export function getVCClaims(vc: StoredVC): any {
  return vc.payload.vc?.credentialSubject || {};
}

export function extractDOBFromVC(vcPayload: any): number | null {
  try {
    const claims = vcPayload.vc?.credentialSubject || {};
    const dob = claims.dob;
    
    if (!dob) return null;
    
    const dobDate = new Date(dob);
    return dobDate.getFullYear();
  } catch (error) {
    console.error('Error extracting DOB from VC:', error);
    return null;
  }
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}

export function getAgeFromClaims(claims: any): number | null {
  if (typeof claims.birth_year === 'number') {
    return new Date().getFullYear() - claims.birth_year;
  }
  if (claims.dob) {
    const d = new Date(claims.dob);
    if (!isNaN(d.getTime())) {
      const now = new Date();
      let age = now.getFullYear() - d.getFullYear();
      const monthDiff = now.getMonth() - d.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d.getDate())) {
        age--;
      }
      return age;
    }
  }
  return null;
}
