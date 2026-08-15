// snarkjs uses Node.js built-ins (readline, crypto, fastfile) unavailable in Hermes.
// On native, ZK proof generation is proxied to the backend instead.
module.exports = {
  groth16: {
    fullProve: async () => {
      throw new Error('ZK_NATIVE_UNSUPPORTED');
    },
    verify: async () => false,
  },
};
