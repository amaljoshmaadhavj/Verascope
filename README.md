<div align="center">

# 🛡️ Verascope

### Privacy-Preserving Identity Verification & Zero-Knowledge Liveness Engine

<p align="center">
  <em>An enterprise-grade, privacy-first identity verification platform combining multi-modal computer vision spoof detection, W3C Verifiable Credentials (JWT-VC), and client-side Zero-Knowledge Groth16 proofs.</em>
</p>

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React Native](https://img.shields.io/badge/React_Native-Expo_SDK-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://expo.dev)
[![Next.js](https://img.shields.io/badge/Next.js-14_App_Router-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![Circom & SnarkJS](https://img.shields.io/badge/ZK_SNARK-Circom_2.x-FF6F00?style=for-the-badge)](https://iden3.io)
[![Gemini Vision](https://img.shields.io/badge/Google_Gemini-Vision_AI-8E75C2?style=for-the-badge&logo=google&logoColor=white)](https://ai.google.dev)
[![W3C Standard](https://img.shields.io/badge/W3C-Verifiable_Credentials-005A9C?style=for-the-badge&logo=w3c&logoColor=white)](https://www.w3.org/TR/vc-data-model/)

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
  - [High-Level Architecture Diagram](#high-level-architecture-diagram)
  - [Cryptographic Trust & Data Boundaries](#cryptographic-trust--data-boundaries)
- [Key Pillars & Technical Capabilities](#-key-pillars--technical-capabilities)
  - [1. Multi-Modal Liveness & Anti-Spoofing Pipeline](#1-multi-modal-liveness--anti-spoofing-pipeline)
  - [2. Biometric Aadhaar Verification (ArcFace)](#2-biometric-aadhaar-verification-arcface)
  - [3. Zero-Knowledge Age Proving (Groth16 zk-SNARK)](#3-zero-knowledge-age-proving-groth16-zk-snark)
  - [4. W3C Verifiable Credentials (JWT-VC)](#4-w3c-verifiable-credentials-jwt-vc)
  - [5. Anomaly Detection & Sybil Ring Graph Analysis](#5-anomaly-detection--sybil-ring-graph-analysis)
  - [6. Hardware-Backed Secure Storage](#6-hardware-backed-secure-storage)
- [Repository Structure](#-repository-structure)
- [API & Service Specification](#-api--service-specification)
- [End-to-End Verification Workflows](#-end-to-end-verification-workflows)
  - [Phase 1: Credential Issuance Flow](#phase-1-credential-issuance-flow)
  - [Phase 2: Relying Party Zero-Knowledge Verification](#phase-2-relying-party-zero-knowledge-verification)
- [Local Development & Setup](#-local-development--setup)
  - [Prerequisites](#prerequisites)
  - [1. Backend API (`/backend`)](#1-backend-api-backend)
  - [2. Mobile Wallet App (`/mobile`)](#2-mobile-wallet-app-mobile)
  - [3. Relying Party Demo (`/mock-cryptox`)](#3-relying-party-demo-mock-cryptox)
  - [4. ZK Circuit Compilation (`/circuits`)](#4-zk-circuit-compilation-circuits)
- [Privacy & Security Comparison Matrix](#-privacy--security-comparison-matrix)
- [Team Members](#-team-members)

---

## 🌟 Overview

**Verascope** solves the fundamental privacy and security dilemma in modern identity verification: *How can service providers verify a user's eligibility and authenticity without collecting, storing, or exposing sensitive Personally Identifiable Information (PII)?*

Traditional KYC procedures force users to repeatedly upload passports, driver's licenses, or Aadhaar cards to centralized platforms. This creates honeypots for data breaches and enables identity theft. Verascope establishes a decentralized, privacy-preserving paradigm:

1. **Verify Once, Prove Anywhere**: Users authenticate once with a trusted authority (e.g. DigiLocker) to mint a W3C-compliant Verifiable Credential stored in their device's Secure Enclave.
2. **Zero PII Exposure**: When accessing third-party platforms (exchanges, banks, restricted apps), the mobile client executes an on-device Zero-Knowledge circuit (Groth16 zk-SNARK), outputting a mathematical proof that asserts claims (e.g., $\text{Age} \ge 18$) without leaking Date of Birth.
3. **Multi-Stage Anti-Spoofing & Liveness**: Defends against generative deepfakes, presentation attacks, paper printouts, and screen replays via localized OpenCV texture algorithms combined with Google Gemini Vision AI.
4. **Session Integrity & Fraud Graph**: Real-time IP change alerts, device fingerprinting, and bipartite graph clustering to detect bot farms and Sybil rings.

---

## 🏗️ System Architecture

### High-Level Architecture Diagram

```mermaid
flowchart TD
    subgraph RP[" 🏢 Relying Party (Next.js 14) "]
        MockCryptoX["Mock CryptoX / BankX\n• Creates Session\n• Displays QR Code\n• Live Audit Log"]
    end

    subgraph Client[" 📱 Verascope Mobile Wallet (Expo / React Native) "]
        CamCapture["Camera Capture\n• Head-Pose Sequence\n(Center / Left / Right)"]
        CVLocal["Local OpenCV Pre-Check\nMoiré / Specular / Laplacian"]
        ZKProver["On-Device ZK Prover\nSnarkJS Groth16 (WebView)\nage_check.circom"]
        SecureStorage["Secure Enclave / Keystore\nEncrypted JWT-VC"]
    end

    subgraph Backend[" ⚙️ Verascope Core Engine (FastAPI) "]
        LivenessService["Liveness & Deepfake Engine\n• Gemini 1.5 Vision AI\n• Dissent Penalty Scorer"]
        ArcFaceEngine["Biometric Engine\n• ArcFace 512D Embeddings\n• Aadhaar Photo Match"]
        IssuerService["VC Issuer & DID Authority\n• Ed25519 (did:key)\n• W3C JWT-VC Minting"]
        ZKVerifier["ZK Proof Verifier\n• SnarkJS Verification Engine\n• Public Signal Asserter"]
        AnomalyEngine["Anomaly & Graph Engine\n• Sybil Ring Velocity\n• IP Drift & Fingerprinting"]
    end

    subgraph Authority[" 🏛️ Identity Provider "]
        DigiLocker["DigiLocker / Aadhaar OKYC\nMock Records & Photos"]
    end

    %% Interactions
    MockCryptoX -->|"1. Generates Session QR"| Client
    Client -->|"2. Live Selfie Frames"| LivenessService
    LivenessService -->|"Corroborates Hints"| CVLocal
    Client -->|"3. Aadhaar + OTP + Selfie"| IssuerService
    IssuerService -->|"Fetch Record"| DigiLocker
    IssuerService -->|"Compare Selfie & Photo"| ArcFaceEngine
    IssuerService -->|"4. Issues Signed JWT-VC"| SecureStorage
    SecureStorage -->|"5. Private Witness (DOB)"| ZKProver
    ZKProver -->|"6. Groth16 Proof (Zero PII)"| ZKVerifier
    ZKVerifier -->|"7. Cryptographic Result (Pass/Fail)"| MockCryptoX
    Client -.->|"Telemetry & IP Tracking"| AnomalyEngine
```

### Cryptographic Trust & Data Boundaries

| Component | Responsible Entity | Data Handled | Privacy / Trust Boundary |
| :--- | :--- | :--- | :--- |
| **Mobile Wallet** | End User Device | Raw DOB, Biometric Frames, Private Keys | **Zero-Knowledge Boundary**: Raw PII never leaves hardware storage. |
| **Issuer Engine** | Verascope / DigiLocker | OTP, Aadhaar Number, Official Photo | **Issuance Boundary**: Validates government identity and issues signed JWT-VC. |
| **Liveness Engine** | Verascope Backend | Multi-angle selfie frames | **Ephemeral Boundary**: Evaluated in-memory; discarded immediately after scoring. |
| **Relying Party** | CryptoX / Bank Portal | Session ID, ZK Proof, Public Signal (`isValid`) | **Verifier Boundary**: Receives boolean mathematical truth; receives zero personal attributes. |

---

## ⚡ Key Pillars & Technical Capabilities

### 1. Multi-Modal Liveness & Anti-Spoofing Pipeline

Verascope uses a two-stage hybrid detection architecture that combines client/server OpenCV heuristic processing with multimodal Gemini Vision intelligence:

- **OpenCV Texture & Frequency Analysis**:
  - *Moiré Pattern Detection*: 2D Fast Fourier Transform (FFT) high-frequency peak analysis to catch digital screen replays.
  - *Specular Reflection & Screen Glow*: Color anomaly profiling in HSV space to detect emission from monitors/smartphones.
  - *Laplacian Variance & Edge Regularity*: Measures high-frequency blur and rectangular cut edges typical of paper print attacks.
- **Gemini Vision AI Corroboration**:
  - High-precision artifact inspection assessing facial micro-textures, skin pore realism, corneal reflections, gaze direction across pose sequences (Center $\rightarrow$ Left $\rightarrow$ Right), and generative AI deepfake artifacts.
- **Corroborative Dissent Penalty**:
  - If OpenCV flags presentation attack markers but Gemini rates high liveness (or vice versa), an automated penalty diminishes the final score, preventing adversarial bypasses.

---

### 2. Biometric Aadhaar Verification (ArcFace)

To eliminate identity fraud and unauthorized credential harvesting:

- **Server-Side Biometric Enforcement**: Prevents Alice from using Bob's Aadhaar number.
- **DeepFace ArcFace Embeddings**: Extracts 512-dimensional facial feature vectors from both the live selfie and the government-retrieved document photo.
- **Strict Cosine Metric**: Enforces a strict cosine similarity threshold ($\ge 0.60$ for matches; mismatched identities typically reject at $\sim 0.12$).

---

### 3. Zero-Knowledge Age Proving (Groth16 zk-SNARK)

Built with **Circom 2.x** and **SnarkJS**, the verification circuit asserts age compliance without disclosing dates of birth:

$$\text{Age} = \text{CurrentYear} - \text{BirthYear} \ge \text{ThresholdYear}$$

```
                +------------------------------------+
                |  PRIVATE WITNESS: birth_year       |
                |  PUBLIC SIGNALS:  current_year, 18 |
                +-----------------+------------------+
                                  |
                                  v
                +------------------------------------+
                |     Circom Circuit (Groth16)       |
                |   • LessThan(64) Constraint Check  |
                |   • Computes Mathematical Witness  |
                +-----------------+------------------+
                                  |
                                  v
                +------------------------------------+
                | OUTPUT: 3-Element Proof π (A, B, C)|
                | [Public Signal: 1 (Eligible)]      |
                +------------------------------------+
```

- **Client-Side Proving**: Executed directly on the smartphone inside an isolated SnarkJS runtime.
- **Deterministic Groth16 Verifier**: The backend evaluates pairing checks over the BN128 elliptic curve in under $10\text{ ms}$.

---

### 4. W3C Verifiable Credentials (JWT-VC)

- **Standard**: Formatted in strict compliance with the W3C Verifiable Credentials Data Model 1.0.
- **Cryptographic Signatures**: Signed using asymmetric `Ed25519` keypairs encoded as decentralized identifiers (`did:key`).
- **Tamper Resistance**: Payload tampering invalidates the cryptographic signature immediately.

---

### 5. Anomaly Detection & Sybil Ring Graph Analysis

- **Real-Time IP Drift Tracking**: Detects network handoff anomalies during an active verification session.
- **Device Fingerprinting**: Telemetry hashing (`deviceId`, `osVersion`, `appVersion`, `networkType`) to track repeated attempts.
- **Bipartite Fraud Graph**: Groups users, IPs, and hardware signatures into a graph to identify coordinated Sybil attacks and credential farming rings.

---

### 6. Hardware-Backed Secure Storage

- **iOS**: Apple Keychain Services with Secure Enclave isolation.
- **Android**: Android Keystore Provider with hardware-backed AES-GCM encryption.
- **No Plaintext Persistence**: Decryption occurs strictly in-memory during ZK proof generation.

---

## 📁 Repository Structure

```
Verascope/
├── backend/                     # FastAPI Core Services
│   ├── app/
│   │   ├── anomaly/             # Graph analysis & Sybil fraud engine
│   │   ├── face/                # ArcFace biometric matching & comparison
│   │   ├── issuer/              # W3C JWT-VC minting & DigiLocker DB
│   │   ├── liveness/            # Gemini Vision AI & OpenCV spoof detection
│   │   ├── verify_session/      # QR verification session orchestration
│   │   ├── zk_assets/           # Circom verification key & assets
│   │   └── main.py              # Root FastAPI application router
│   ├── requirements.txt         # Python dependencies
│   └── .env.example             # Backend environment template
├── circuits/                    # Zero-Knowledge Circuit Layer
│   ├── age_check.circom         # Circom age threshold constraint definition
│   ├── verification_key.json    # Groth16 public verification parameters
│   ├── package.json             # Circuit compilation tooling
│   └── zk-circuit-plan.md       # Circuit specification & proofs
├── mobile/                      # React Native / Expo Digital Wallet
│   ├── app/
│   │   ├── (scan)/              # QR code scanner for Relying Party sessions
│   │   ├── (verify)/            # Pose camera capture & liveness wizard
│   │   ├── (wallet)/            # VC credential dashboard & secure viewer
│   │   ├── _layout.tsx          # Root Expo layout & navigation stack
│   │   └── index.tsx            # Application entrypoint
│   └── package.json             # Mobile client dependencies
├── mock-cryptox/                # Relying Party Next.js Application
│   ├── app/
│   │   ├── verify-age/          # QR age gate onboarding flow
│   │   ├── bankx/verify/        # Banking KYC demo integration
│   │   ├── dashboard/           # Authenticated user dashboard
│   │   └── admin/               # Live anomaly & security graph monitor
│   └── package.json             # Next.js dependencies
└── docs/                        # Specifications & Architecture Guides
    └── gemini-vision.md         # Multimodal liveness design spec
```

---

## 🔌 API & Service Specification

The FastAPI backend exposes the following structured endpoints:

| Domain | Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Liveness** | `POST` | `/liveness/challenge` | Analyzes multi-pose selfie frames (Center, Left, Right) via Gemini Vision + OpenCV. |
| **Face Match** | `POST` | `/face/compare` | Compares live selfie against DigiLocker Aadhaar photo using ArcFace. |
| **Face Match** | `POST` | `/face/aadhaar-photo` | Retrieves cached Aadhaar photo for verification previews. |
| **Issuer** | `POST` | `/digilocker/verify-and-issue`| Validates OTP + runs server-side face check + issues signed JWT-VC. |
| **Issuer** | `POST` | `/digilocker/issue-vc` | Issues credential directly from verified DigiLocker records. |
| **Issuer** | `POST` | `/issue-vc` | General-purpose W3C JWT-VC issuance signed with `did:key` (Ed25519). |
| **Issuer** | `GET` | `/issuer/info` | Returns Issuer DID key information. |
| **Session** | `POST` | `/verify-session/create` | Verifier creates a QR verification session with IP tracking. |
| **Session** | `POST` | `/verify-session/stage` | Updates the active session stage (`pending_face`, `age_proving`, etc.). |
| **Session** | `POST` | `/verify-session/face-passed`| Marks biometric liveness stage as passed without exposing raw scores. |
| **Session** | `POST` | `/verify-session/submit` | Submits and cryptographically validates on-device Groth16 ZK proof. |
| **Session** | `POST` | `/verify-session/reject` | Records user rejection or underage refusal with zero PII leakage. |
| **Session** | `GET` | `/verify-session/{id}/status`| Polling endpoint for relying parties with IP change alerts. |
| **Anomaly** | `POST` | `/anomaly/ingest` | Ingests client hardware fingerprints and network metadata. |
| **Anomaly** | `GET` | `/anomaly/graph` | Returns the active Sybil detection and identity cluster graph. |
| **Anomaly** | `GET` | `/anomaly/summary` | Summarizes risk metrics, flagged nodes, and velocity rings. |

---

## 🔄 End-to-End Verification Workflows

### Phase 1: Credential Issuance Flow

```
[User] ──( 1. Input Aadhaar + OTP )──> [Verascope Mobile]
                                              │
                                        ( 2. Capture Selfie )
                                              │
                                              ▼
                                    [FastAPI Issuer Service]
                                              │
                     ┌────────────────────────┴────────────────────────┐
                     ▼                                                 ▼
          [DigiLocker Database]                               [ArcFace Engine]
       (Fetch Official Aadhaar Photo)                    (Compare Selfie vs Photo)
                     │                                                 │
                     └────────────────────────┬────────────────────────┘
                                              ▼
                                   { Match Score ≥ 0.60? }
                                    ├── No  ──> [Reject Issuance (403)]
                                    └── Yes ──> [Sign JWT-VC (Ed25519)]
                                                      │
                                                      ▼
                                       [Stored in Mobile Secure Enclave]
```

### Phase 2: Relying Party Zero-Knowledge Verification

```
[CryptoX Web Portal]                          [Verascope Mobile App]               [FastAPI ZK Verifier]
         │                                              │                                    │
         ├─── 1. Display Session QR Code ──────────────>│                                    │
         │                                              │                                    │
         │                                    2. Perform Liveness Check                      │
         │                                    3. Read DOB from Secure Enclave                │
         │                                    4. Execute Circom ZK Circuit                   │
         │                                              │                                    │
         │                                              ├─── 5. Submit Proof & Public Signal─>
         │                                              │                                    │
         │                                              │                            6. Groth16 Verify
         │                                              │                               (vkey.json)
         │                                              │                                    │
         │<── 7. Verification Status: SUCCESS ──────────┴────────────────────────────────────┤
         │                                                                                   │
[User Logged In] (Zero PII Transferred)
```

---

## 🚀 Local Development & Setup

### Prerequisites

- **Python**: Version `3.11+`
- **Node.js**: Version `18+` and `npm`
- **Expo CLI**: Installed globally or via `npx`
- **Google Gemini API Key**: Obtainable from [Google AI Studio](https://aistudio.google.com/)

---

### 1. Backend API (`/backend`)

```bash
# Navigate to backend directory
cd backend

# Create and activate virtual environment
python -m venv .venv
# On Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# On Linux/macOS:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Ensure GEMINI_API_KEY is populated in .env

# Start the FastAPI server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

> [!NOTE]
> The API interactive documentation is available at `http://localhost:8000/docs`.

---

### 2. Mobile Wallet App (`/mobile`)

```bash
# Navigate to mobile directory
cd mobile

# Install dependencies
npm install

# Start the Expo development server
npx expo start
```

*Press `a` to run on an Android emulator, `i` for iOS simulator, or scan the QR code via the **Expo Go** application on physical hardware.*

---

### 3. Relying Party Demo (`/mock-cryptox`)

```bash
# Navigate to relying party directory
cd mock-cryptox

# Install dependencies
npm install

# Run development server
npm run dev
```

*Open `http://localhost:3000` to interact with the CryptoX exchange onboarding portal and BankX identity verification demos.*

---

### 4. ZK Circuit Compilation (`/circuits`)

> [!TIP]
> Pre-compiled `.wasm`, `.zkey`, and `verification_key.json` artifacts are already included. Recompilation is only necessary if modifying `age_check.circom`.

```bash
cd circuits
npm install

# Compile the circuit to R1CS and WASM witness generator
circom age_check.circom --r1cs --wasm --sym

# Generate trusted setup and proving keys (Groth16)
snarkjs powersoftau new bn128 12 pot12_0000.ptau -v
snarkjs powersoftau contribute pot12_0000.ptau pot12_0001.ptau --name="Contributor" -v
snarkjs powersoftau prepare phase2 pot12_0001.ptau pot12_final.ptau -v
snarkjs groth16 setup age_check.r1cs pot12_final.ptau age_check_final.zkey
snarkjs zkey export verification_key age_check_final.zkey verification_key.json
```

---

## 🔒 Privacy & Security Comparison Matrix

| Security / Privacy Dimension | Traditional KYC (OCR / Uploads) | Centralized OAuth (Google/Apple) | Verascope Protocol |
| :--- | :---: | :---: | :---: |
| **PII Data Storage** | Stored in central database | Stored in big-tech identity silos | **Zero PII stored on servers** |
| **Data Breach Surface** | Extremely High (Target for leaks) | Medium (Profile tracking) | **None (Zero database of PII)** |
| **Underage Proof** | Exposes full Date of Birth | Exposes birthdate or account age | **ZK Proof ($\ge 18$ boolean only)** |
| **Deepfake Defense** | Basic static selfie analysis | None | **Dual OpenCV + Gemini Vision AI** |
| **Biometric Locking** | Often unverified or manual review | None | **ArcFace document-to-selfie check** |
| **Cross-Platform Reusability**| Requires re-uploading documents | Platform lock-in | **Universal W3C Verifiable Credential** |
| **Sybil & Bot Detection** | Static IP checks | Captcha / Fingerprinting | **Bipartite Anomaly Graph + Velocity**|

---

## 👥 Team Members

<div align="center">
<table>
  <tr>
    <td align="center" width="240px">
      <a href="https://github.com/amaljoshmaadhavj">
        <img src="https://github.com/amaljoshmaadhavj.png?size=120" width="100px;" alt="Amaljosh Maadhav J" style="border-radius:50%"/><br />
        <sub><b>Amaljosh Maadhav J</b></sub>
      </a>
      <br />
      <a href="https://github.com/amaljoshmaadhavj">
        <img src="https://img.shields.io/badge/GitHub-amaljoshmaadhavj-181717?style=flat-square&logo=github" alt="GitHub" />
      </a>
    </td>
    <td align="center" width="240px">
      <a href="https://github.com/santhoshr-15">
        <img src="https://github.com/santhoshr-15.png?size=120" width="100px;" alt="Santhosh Kumar R" style="border-radius:50%"/><br />
        <sub><b>Santhosh Kumar R</b></sub>
      </a>
      <br />
      <a href="https://github.com/santhoshr-15">
        <img src="https://img.shields.io/badge/GitHub-santhoshr--15-181717?style=flat-square&logo=github" alt="GitHub" />
      </a>
    </td>
  </tr>
</table>
</div>

---

<div align="center">

**Verascope** • *Authenticating humanity without compromising privacy.*

Built with ❤️ for next-generation privacy and cryptography.

</div>

