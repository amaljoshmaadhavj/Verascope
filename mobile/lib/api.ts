import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { getDeviceFingerprint, DeviceFingerprint } from './deviceFp';

const getBaseUrl = () => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as any).manifest2?.extra?.expoClient?.hostUri ||
    (Constants as any).manifest?.hostUri;

  if (hostUri) {
    const host = hostUri.split(':')[0];
    return `http://${host}:8000`;
  }

  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000';
  }

  return 'http://localhost:8000';
};

const API_BASE_URL = getBaseUrl();
export { API_BASE_URL };
console.log('[API] base URL:', API_BASE_URL);

export interface GeminiLivenessResult {
  is_real_face: boolean;
  confidence: number;
  flags: string[];
  explanation: string;
}

export interface LivenessResult {
  passed: boolean;
  scores: {
    liveness: number;
    authenticity: number;
    confidence: number;
  };
  breakdown: {
    liveness_score: number;
    authenticity_score: number;
    confidence_score: number;
  };
  flags?: string[];
  explanation?: string;
}

export type PoseDirection = 'LEFT' | 'RIGHT' | 'UP' | 'DOWN' | 'CENTER';

export interface ChallengeStepResult {
  expected: PoseDirection;
  observed: PoseDirection;
  yaw_deg: number | null;
  pitch_deg: number | null;
  confidence: number;
  face_present: boolean;
  passed: boolean;
}

export interface ChallengeLivenessResult {
  passed: boolean;
  scores: {
    authenticity: number;
    liveness: number;
  };
  breakdown: {
    authenticity_score: number;
    liveness_score: number;
    is_real_face: boolean;
    identity_consistent: boolean;
    face_present_all_frames: boolean;
    challenge_pass: boolean;
  };
  challenge: {
    expected_sequence: PoseDirection[];
    steps: ChallengeStepResult[];
    passed: boolean;
  };
  gemini_flags: string[];
  gemini_explanation: string;
}

export interface VCRequest {
  name: string;
  dob: string;
  birth_year?: number;
  user_did?: string;
}

export interface VCResponse {
  status: string;
  issuer_did: string;
  credential: string;
  decoded_payload: any;
}

export interface ZKProofRequest {
  proof: any;
  publicSignals: string[];
}

export interface AnomalyScore {
  score: number;
  factors: {
    deviceFpDupes: number;
    ipDupes: number;
    velocity: number;
    geoMismatch: boolean;
  };
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status} ${response.statusText}`);
    }

    return response.json() as Promise<T>;
  }

  async analyzeLiveness(frames: string[]): Promise<LivenessResult> {
    const formData = new FormData();
    frames.forEach((uri, index) => {
      formData.append(`frame_${index}`, {
        uri,
        type: 'image/jpeg',
        name: `frame_${index}.jpg`,
      } as any);
    });

    const url = `${this.baseUrl}/liveness/analyze`;
    console.log('[API] POST', url, 'frames:', frames.length);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'ngrok-skip-browser-warning': 'true' },
      body: formData as any,
    });

    if (!response.ok) {
      throw new Error(`Liveness analysis failed: ${response.statusText}`);
    }

    return response.json() as Promise<LivenessResult>;
  }

  async analyzeChallengeLiveness(
    centerUri: string,
    poseFrames: { direction: Exclude<PoseDirection, 'CENTER'>; uri: string }[],
    fromGallery: boolean = false,
  ): Promise<ChallengeLivenessResult> {
    const formData = new FormData();
    formData.append('sequence', poseFrames.map((p) => p.direction).join(','));
    formData.append('from_gallery', fromGallery ? 'true' : 'false');
    formData.append('center', {
      uri: centerUri,
      type: 'image/jpeg',
      name: 'center.jpg',
    } as any);
    poseFrames.forEach((p, i) => {
      formData.append(`pose_${i}`, {
        uri: p.uri,
        type: 'image/jpeg',
        name: `pose_${i}.jpg`,
      } as any);
    });

    const url = `${this.baseUrl}/liveness/challenge`;
    console.log('[API] POST', url, 'sequence:', poseFrames.map((p) => p.direction), 'gallery:', fromGallery);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'ngrok-skip-browser-warning': 'true' },
      body: formData as any,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new Error(`Challenge liveness failed: ${response.status} ${text}`);
    }

    return response.json() as Promise<ChallengeLivenessResult>;
  }

  async analyzeWithGemini(uri: string): Promise<GeminiLivenessResult> {
    const formData = new FormData();
    formData.append('file', {
      uri,
      type: 'image/jpeg',
      name: 'frame.jpg',
    } as any);

    const response = await fetch(`${this.baseUrl}/liveness/gemini-analyze`, {
      method: 'POST',
      headers: { 'ngrok-skip-browser-warning': 'true' },
      body: formData as any,
    });

    if (!response.ok) {
      throw new Error(`Gemini liveness failed: ${response.statusText}`);
    }

    return response.json() as Promise<GeminiLivenessResult>;
  }

  async issueVC(request: VCRequest): Promise<VCResponse> {
    return this.request<VCResponse>('/issue-vc', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async issueDOBCredential(args: {
    dob: string;
    name?: string;
  }): Promise<{
    status: string;
    issuer_did: string;
    credential: string;
    decoded_payload: any;
  }> {
    return this.request('/issue-vc', {
      method: 'POST',
      body: JSON.stringify({
        dob: args.dob,
        name: args.name ?? 'Verascope User',
      }),
    });
  }

  async issueFromDigilocker(args: {
    aadhaar_number: string;
    otp: string;
    user_did?: string;
  }): Promise<{
    status: string;
    issuer_did: string;
    credential: string;
    decoded_payload: any;
  }> {
    return this.request('/digilocker/issue-vc', {
      method: 'POST',
      body: JSON.stringify({
        aadhaar_number: args.aadhaar_number,
        otp: args.otp,
        user_did: args.user_did ?? 'did:key:zMockUserKey12345',
      }),
    });
  }

  async verifyAndIssueFromDigilocker(args: {
    centerUri: string;
    aadhaar_number: string;
    otp: string;
    user_did?: string;
  }): Promise<{
    status: string;
    issuer_did: string;
    credential: string;
    decoded_payload: any;
  }> {
    const formData = new FormData();
    formData.append('center', {
      uri: args.centerUri,
      type: 'image/jpeg',
      name: 'center.jpg',
    } as any);
    formData.append('aadhaar_number', args.aadhaar_number);
    formData.append('otp', args.otp);
    formData.append('user_did', args.user_did ?? 'did:key:zMockUserKey12345');
    const url = `${API_BASE_URL}/digilocker/verify-and-issue`;
    console.log('[API] POST', url, '(server-side face + issue)');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'ngrok-skip-browser-warning': 'true' },
      body: formData,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`verify-and-issue failed: ${res.status} ${text}`);
    }
    return res.json();
  }

  async compareFaces(args: {
    centerUri: string;
    aadhaar_number: string;
  }): Promise<{ matched: boolean; similarity: number; threshold: number; distance: number }> {
    const formData = new FormData();
    formData.append('center', {
      uri: args.centerUri,
      type: 'image/jpeg',
      name: 'center.jpg',
    } as any);
    formData.append('aadhaar_number', args.aadhaar_number);
    const url = `${API_BASE_URL}/face/compare`;
    console.log('[API] POST', url);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'ngrok-skip-browser-warning': 'true' },
      body: formData,
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Face compare failed: ${res.status} ${text}`);
    }
    return res.json();
  }

  async submitVerifySession(args: {
    verifierUrl: string;
    sessionId: string;
    proof: any;
    publicSignals: any[];
    vc?: string;
  }): Promise<{ ok: boolean; passed?: boolean; reason?: string }> {
    const url = `${args.verifierUrl.replace(/\/$/, '')}/verify-session/submit`;
    console.log('[API] POST', url);
    let deviceFingerprint: DeviceFingerprint | undefined;
    try { deviceFingerprint = await getDeviceFingerprint(); } catch {}
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify({
        sessionId: args.sessionId,
        proof: args.proof,
        publicSignals: args.publicSignals,
        vc: args.vc,
        deviceFingerprint,
      }),
    });
    if (!res.ok) throw new Error(`submit failed: ${res.status}`);
    return res.json() as Promise<{ ok: boolean; passed?: boolean; reason?: string }>;
  }

  async setVerifyStage(args: {
    verifierUrl: string;
    sessionId: string;
    stage: string;
    meta?: Record<string, any>;
  }): Promise<{ ok: boolean; stage: string }> {
    const url = `${args.verifierUrl.replace(/\/$/, '')}/verify-session/stage`;
    let deviceFingerprint: DeviceFingerprint | undefined;
    try { deviceFingerprint = await getDeviceFingerprint(); } catch {}
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify({
        sessionId: args.sessionId,
        stage: args.stage,
        meta: args.meta,
        deviceFingerprint,
      }),
    });
    if (!res.ok) throw new Error(`stage failed: ${res.status}`);
    return res.json() as Promise<{ ok: boolean; stage: string }>;
  }

  async markFacePassed(args: {
    verifierUrl: string;
    sessionId: string;
  }): Promise<{ ok: boolean }> {
    const url = `${args.verifierUrl.replace(/\/$/, '')}/verify-session/face-passed`;
    let deviceFingerprint: DeviceFingerprint | undefined;
    try { deviceFingerprint = await getDeviceFingerprint(); } catch {}
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify({ sessionId: args.sessionId, deviceFingerprint }),
    });
    if (!res.ok) throw new Error(`face-passed failed: ${res.status}`);
    return res.json() as Promise<{ ok: boolean }>;
  }

  async rejectVerifySession(args: {
    verifierUrl: string;
    sessionId: string;
    code: 'underage' | 'no_credential' | 'user_cancelled' | 'error';
    reason: string;
  }): Promise<{ ok: boolean }> {
    const url = `${args.verifierUrl.replace(/\/$/, '')}/verify-session/reject`;
    console.log('[API] POST', url, args.code);
    let deviceFingerprint: DeviceFingerprint | undefined;
    try { deviceFingerprint = await getDeviceFingerprint(); } catch {}
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify({
        sessionId: args.sessionId,
        code: args.code,
        reason: args.reason,
        deviceFingerprint,
      }),
    });
    if (!res.ok) throw new Error(`reject failed: ${res.status}`);
    return res.json() as Promise<{ ok: boolean }>;
  }

  async verifyVC(vc: string): Promise<{ verified: boolean; payload: any }> {
    return this.request<{ verified: boolean; payload: any }>('/vc/verify', {
      method: 'POST',
      body: JSON.stringify({ vc }),
    });
  }

  async verifyZKProof(request: ZKProofRequest): Promise<{ valid: boolean }> {
    return this.request<{ valid: boolean }>('/zk/verify-proof', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async getAnomalyScore(userId: string, deviceFp: string, ip: string): Promise<AnomalyScore> {
    return this.request<AnomalyScore>('/anomaly/score', {
      method: 'POST',
      body: JSON.stringify({ userId, deviceFp, ip, ts: Date.now() }),
    });
  }

  async getRings(): Promise<{ nodes: any[]; edges: any[] }> {
    return this.request<{ nodes: any[]; edges: any[] }>('/admin/rings');
  }
}

export const api = new ApiClient();
