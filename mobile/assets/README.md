# Assets Directory

This directory should contain the following assets:

## Required Assets

1. **icon.png** - App icon (1024x1024)
2. **adaptive-icon.png** - Adaptive icon for Android (1024x1024)
3. **splash.png** - Splash screen image (1284x2778)
4. **favicon.png** - Web favicon (32x32)

## ZK Circuit Assets

The following ZK circuit files should be placed in the assets directory:

1. **age_gte_18.wasm** - Compiled WebAssembly circuit
2. **age_gte_18.zkey** - Groth16 proving key
3. **verification_key.json** - Verification key for proof verification

These files are generated from the Circom circuit in `backend/circuits/age_gte_18.circom`.

## How to Generate Assets

For app icons and splash screens, you can use:
- [Expo Asset Tools](https://expo.dev/guides/using-custom-icons)
- [MakeAppIcon](https://makeappicon.com/)
- [AppIcon.co](https://appicon.co/)

For ZK circuit files, see the backend documentation in `backend/circuits/`.
