# Verascope Mobile App

Expo React Native mobile application for Verascope identity verification system.

## Prerequisites

- Node.js 18+
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- iOS Simulator (macOS) or Android Emulator, or physical device with Expo Go app

## Installation

```bash
npm install
```

## Development

Start the development server:

```bash
npm start
```

Then:
- Press `i` to open in iOS Simulator
- Press `a` to open in Android Emulator
- Scan the QR code with Expo Go app on your physical device

## Build for Production

### iOS

```bash
npm run ios
```

### Android

```bash
npm run android
```

## Environment Variables

Create a `.env` file in the root directory:

```
EXPO_PUBLIC_API_URL=http://localhost:8000
```

## Project Structure

```
mobile/
├── app/                    # Expo Router file-based routing
│   ├── (verify)/          # Liveness verification flow
│   │   ├── liveness.tsx   # Camera + challenge UI
│   │   └── result.tsx     # Pass/fail + VC issued
│   ├── (wallet)/          # VC vault and sharing
│   │   ├── vault.tsx      # VC list
│   │   └── share.tsx      # QR present screen
│   ├── (scan)/            # QR scanner
│   │   └── scan.tsx       # QR scanner for second app
│   ├── _layout.tsx        # Root layout
│   └── index.tsx          # Welcome screen
├── lib/                   # Utilities
│   ├── api.ts             # Backend API client
│   ├── vc.ts              # JWT-VC parse/store via expo-secure-store
│   ├── zk.ts              # snarkjs prover wrapper
│   └── deviceFp.ts        # Device fingerprint
├── assets/                # Images and icons
└── package.json
```

## Features

- **Liveness Detection**: Camera-based liveness verification with countdown timer
- **Verifiable Credentials**: Store and manage W3C Verifiable Credentials
- **QR Code Sharing**: Share credentials via QR codes
- **Zero-Knowledge Proofs**: Generate ZK proofs for age verification
- **Device Fingerprinting**: Generate unique device identifiers

## API Integration

The app integrates with the FastAPI backend at the configured `EXPO_PUBLIC_API_URL`:

- `POST /liveness/analyze` - Liveness detection
- `POST /vc/issue` - Issue verifiable credential
- `POST /vc/verify` - Verify credential
- `POST /zk/verify-proof` - Verify ZK proof
- `POST /anomaly/score` - Get anomaly score
- `GET /admin/rings` - Get anomaly rings data

## Security

- Credentials stored securely using `expo-secure-store`
- Camera permissions required for liveness detection
- Device fingerprinting for anomaly detection
- Zero-knowledge proofs for privacy-preserving verification
