// Mock API implementation for development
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

class MockApiClient {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  // Mock implementation that simulates API responses
  async analyzeLiveness(frames: Blob[]): Promise<LivenessResult> {
    // Simulate a successful liveness check
    return Promise.resolve({
      passed: true,
      scores: {
        silent_face: 0.98,
        deepfake_hf: 0.95
      },
      breakdown: {
        silent_face_real: 0.99,
        deepfake_hf_real: 0.92
      }
    });
  }

  async issueVC(request: VCRequest): Promise<VCResponse> {
    // Simulate issuing a VC
    return Promise.resolve({
      vc: "eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9.eyJ2YyI6eyJAY29udGV4dCI6WyJodHRwczovL3d3dy53My5vcmcvMjAxOC9jcmVkZW50aWFscy92MSJdLCJpZCI6InVybjp1dWlkOjE4Njg4YjBkLWU3Y2EtNDRlYS04YjI0LWU4YzMwZjA0N2E4MCIsInR5cGUiOlsiVmVyaWZpYWJsZUNyZWRlbnRpYWwiLCJDcmVkZW50aWFsIiwgIkV4YW1wbGVDcmVkZW50aWFsIl0sImlzc3VlciI6ImRpZDprZXk6ejZNa29yZHM4WjJhVHBncHNjT1FyVlFyYWhKWW1GaWdZU3BqamdjZlF4c1R5VjJqIiwiaXNzdWFuY2VEYXRlIjoiMjAyMy0wMS0wMVQwMDowMDowMFoiLCJjcmVkZW50aWFsU3ViamVjdCI6eyJuYW1lIjoiSm9obiBEb2UiLCJhZ2VWZXJpZmljYXRpb24iOnsiQG9iZWN0IjoiaHR0cHM6Ly93d3cudzMubbm93L2NvbnRleHQvdjEvIiwidHlwZSI6IkFnZVZlcmlmaWNhdGlvbiIsImFnZUNvbnRleHQiOnsiQG9iZWN0IjoiaHR0cHM6Ly93d3cudzMubm93L2NvbnRleHQvdjEvIiwidHlwZSI6IkFkZGl0aW9uYWxJbmZvcm1hdGlvbiIsImFnZSI6MjB9fX19LCJwcm9vZiI6eyJ0eXBlIjoiRXVjbGlkZWFuUHJvb2YiLCJjcmVhdGVkIjoiMjAyMy0wMS0wMVQwMDowMDowMFoiLCJwcm9vZlB1YmxpY0tleSI6IjB4YTUxYmI0NjU1MjM0NTY3ODIzNDU2Nzg5MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDEyMzQ1Njc4OTAiLCJwcm9vZlNwYXRpYWxJbmZvIjp7fX19.eyJzaWduYXR1cmUiOiJlNjM0YzQ2MzQifQ",
      id: "urn:uuid:12345678-1234-1234-1234-123456789012",
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
    });
  }

  async verifyVC(vc: string): Promise<{ verified: boolean; payload: any }> {
    // Simulate VC verification
    return Promise.resolve({
      verified: true,
      payload: {
        iss: "did:key:z6Mkords8Z2aTp6pscOQrVQrahJYmFigYSpjjgcfQxSyV2j",
        vc: {
          "@context": [
            "https://www.w3.org/2018/credentials/v1"
          ],
          "id": "urn:uuid:12345678-1234-1234-1234-123456789012",
          "type": ["VerifiableCredential", "IdentityCredential"],
          "issuer": "did:key:z6Mkords8Z2aTp6pscOQrVQrahJYmFigYSpjjgcfQxSyV2j",
          "issuanceDate": "2023-01-01T00:00:00Z",
          "credentialSubject": {
            "id": "did:key:z6Mkords8Z2aTp6pscOQrVQrahJYmFigYSpjjgcfQxSyV2j",
            "name": "John Doe",
            "ageVerification": {
              "@context": "https://www.w3.org/2018/credentials/v1",
              "type": "AgeVerification",
              "age": 25
            }
          }
        }
      }
    });
  }

  async getAnomalyScore(): Promise<{ score: number }> {
    // Simulate an anomaly score
    return Promise.resolve({
      score: 0.1
    });
  }

  async verifyZKProof(request: ZKProofRequest): Promise<{ valid: boolean }> {
    // Simulate ZK proof verification
    return Promise.resolve({
      valid: true
    });
  }

  async getRings(): Promise<{ nodes: any[]; edges: any[] }> {
    // Simulate graph data
    return Promise.resolve({
      nodes: [],
      edges: []
    });
  }
}

// Export the mock API client
export const mockApi = new MockApiClient();