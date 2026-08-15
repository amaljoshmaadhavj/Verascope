# Zero-Knowledge Circuit Implementation Plan: Age Verification (Age >= 18)

## 1. Objective
Build a `circom` zero-knowledge circuit that allows a user (on Dev A's mobile wallet) to prove they are at least 18 years old without revealing their actual birth year. 

## 2. Tech Stack & Libraries
- **Circuit Language:** `circom` (version 2.x)
- **ZK Prover/Verifier:** `snarkjs` (Groth16 protocol)
- **Standard Library:** `circomlib` (for mathematical constraint templates like `GreaterEqThan`)

## 3. Phase 1: Environment Setup
- Create a `circuits` directory in the root of the project.
- Initialize `npm` and install `circomlib` to access pre-built comparison templates.
- Ensure `snarkjs` is installed globally or as a dev dependency.

## 4. Phase 2: Circuit Design (`age_check.circom`)
We will design a simplified circuit optimized for the hackathon. 
**Signals:**
- `birth_year` (Private): Extracted from the user's Verifiable Credential on the phone.
- `current_year` (Public): Provided by the mobile app during proof generation.
- `age_threshold` (Public): Hardcoded to `18` or passed as a public signal.

**Constraints:**
- Calculate `age = current_year - birth_year`
- Enforce `age >= 18` using `circomlib`'s `GreaterEqThan` template.
- If the constraint fails, the proof generation fails.

## 5. Phase 3: Compilation & Trusted Setup (Groth16)
Run the standard `snarkjs` pipeline to generate the necessary cryptography files:
1. **Compile:** `circom age_check.circom --r1cs --wasm --sym`
2. **Powers of Tau:** Generate the initial PTAU file (Phase 1 Trusted Setup).
3. **Phase 2 Setup:** Generate the `.zkey` (Proving Key) specific to our `age_check` circuit.
4. **Verification Key:** Export `verification_key.json`.

## 6. Phase 4: Artifact Distribution (Handoffs)
Once compiled, specific files need to be distributed to the other parts of the monorepo/team:

**To Dev A (Mobile - React Native):**
- `age_check.wasm` (Compiled circuit logic)
- `circuit_final.zkey` (The proving key)
*Dev A will use these with `snarkjs` on the client side to generate the `proof` and `publicSignals`.*

**To Dev C (Mock Bank - Next.js App Router):**
- `verification_key.json`
*Mock Bank will use this exact file to cryptographically verify the incoming proof via a Next.js API route.*

## 7. Phase 5: Demo Integration Testing
- Write a quick `snarkjs` test script in Node to simulate Dev A's proof generation and Mock Bank's verification.
- Confirm it rejects anyone born less than 18 years ago, and accepts anyone >= 18.