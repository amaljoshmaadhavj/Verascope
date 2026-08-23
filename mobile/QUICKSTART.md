# Verascope Mobile App - Quick Start Guide

## Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- Expo CLI: `npm install -g expo-cli`
- iOS Simulator (macOS only) or Android Emulator, or physical device with Expo Go app

## Installation

1. Navigate to the mobile directory:
```bash
cd mobile
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` and set your backend API URL:
```
EXPO_PUBLIC_API_URL=http://localhost:8000
```

## Running the App

### Development Mode

Start the Expo development server:
```bash
npm start
```

You'll see a QR code in your terminal. You can:

- **iOS Simulator**: Press `i` in the terminal
- **Android Emulator**: Press `a` in the terminal
- **Physical Device**: 
  1. Install Expo Go app from App Store or Google Play
  2. Scan the QR code with Expo Go app

### Building for Production

#### iOS
```bash
npm run ios
```

#### Android
```bash
npm run android
```

## App Features

### 1. Home Screen
- Welcome screen with navigation options
- Start verification, view credentials, or scan QR codes

### 2. Liveness Verification
- Camera-based liveness detection
- 3-second countdown before capture
- Captures 6 frames for analysis
- Real-time score display

### 3. Verification Result
- Pass/fail badge
- Detailed score breakdown
- Silent Face and Deepfake detection scores
- Issue credential button

### 4. Credential Vault
- List of all stored credentials
- Credential details and claims
- Expiration status
- Share and delete options

### 5. Share Credential
- QR code generation
- ZK proof generation for age verification
- Credential details display

### 6. Scan QR Code
- Camera-based QR scanning
- URL and deep link handling
- Session parameter extraction

## Backend Integration

The app requires a FastAPI backend running at the configured API URL. Make sure the backend is running before using the app.

### Required Backend Endpoints

- `POST /liveness/analyze` - Liveness detection
- `POST /vc/issue` - Issue verifiable credential
- `POST /vc/verify` - Verify credential
- `POST /zk/verify-proof` - Verify ZK proof
- `POST /anomaly/score` - Get anomaly score
- `GET /admin/rings` - Get anomaly rings data

## Assets Required

### App Icons and Splash Screen
Add the following files to the `assets/` directory:
- `icon.png` (1024x1024)
- `adaptive-icon.png` (1024x1024)
- `splash.png` (1284x2778)
- `favicon.png` (32x32)

### ZK Circuit Files
Add the following files to the `assets/` directory:
- `age_gte_18.wasm` - Compiled WebAssembly circuit
- `age_gte_18.zkey` - Groth16 proving key
- `verification_key.json` - Verification key

These files are generated from the Circom circuit in `backend/circuits/age_gte_18.circom`.

## Troubleshooting

### Camera Permission Denied
- Make sure camera permissions are granted in app.json
- On iOS, check Info.plist for NSCameraUsageDescription
- On Android, check AndroidManifest.xml for CAMERA permission

### Network Errors
- Verify EXPO_PUBLIC_API_URL is set correctly
- Ensure backend is running and accessible
- Check network connectivity

### QR Code Not Scanning
- Ensure good lighting
- Hold QR code steady within the scan frame
- Make sure QR code is not too small or blurry

### ZK Proof Generation Fails
- Ensure circuit files are in assets/ directory
- Check that DOB is present in credential claims
- Verify circuit files are valid

## Development Tips

### Hot Reload
The app supports hot reload. Changes to code will automatically reload.

### Debugging
- Use React Native Debugger for debugging
- Check console logs in Expo DevTools
- Use `console.log()` for debugging

### Testing
- Test on both iOS and Android if possible
- Test with different screen sizes
- Test camera permissions and barcode scanning

## File Structure

```
mobile/
├── app/                    # Expo Router screens
│   ├── (verify)/          # Liveness verification
│   ├── (wallet)/          # Credential vault
│   ├── (scan)/            # QR scanner
│   ├── _layout.tsx        # Root layout
│   └── index.tsx          # Home screen
├── lib/                   # Utilities
│   ├── api.ts             # API client
│   ├── vc.ts              # VC storage
│   ├── zk.ts              # ZK proofs
│   └── deviceFp.ts        # Device fingerprint
├── assets/                # Images and circuit files
└── package.json
```

## Additional Resources

- [Expo Documentation](https://docs.expo.dev/)
- [React Native Documentation](https://reactnative.dev/)
- [Expo Router Documentation](https://docs.expo.dev/router/introduction/)
- [snarkjs Documentation](https://github.com/iden3/snarkjs)

## Support

For issues or questions:
1. Check the README.md for detailed documentation
2. Review IMPLEMENTATION_SUMMARY.md for feature details
3. Check TODO_CHECKLIST.md for implementation status
