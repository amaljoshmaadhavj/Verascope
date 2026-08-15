const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';

export interface LivenessResult {
  passed: boolean;
  scores: {
    silent_face: number;
    deepfake_hf: number;
  };
  breakdown: {
    silent_face_real: number;
    deepfake_hf_real: number;
  };
}

export interface VCRequest {
  sessionId: string;
  userDetails: {
    name: string;
    dob: string;
    email?: string;
  };
}

export interface VCResponse {
  vc: string;
  id: string;
  issuedAt: string;
  expiresAt: string;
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
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status} ${response.statusText}`);
    }

    return response.json();
  }

  async analyzeLiveness(frames: Blob[]): Promise<LivenessResult> {
    const formData = new FormData();
    frames.forEach((frame, index) => {
      formData.append(`frame_${index}`, frame, `frame_${index}.jpg`);
    });

    const response = await fetch(`${this.baseUrl}/liveness/analyze`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`Liveness analysis failed: ${response.statusText}`);
    }

    return response.json();
  }

  async issueVC(request: VCRequest): Promise<VCResponse> {
    return this.request<VCResponse>('/vc/issue', {
      method: 'POST',
      body: JSON.stringify(request),
    });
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
export const mockApi = new MockApiClient();
