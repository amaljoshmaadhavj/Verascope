module.exports = {
  utils: {
    leBuff2int: () => BigInt(0),
    leInt2Buff: () => new Uint8Array(0),
    beBuff2int: () => BigInt(0),
    beInt2Buff: () => new Uint8Array(0),
    stringifyBigInts: (v) => v,
    unstringifyBigInts: (v) => v,
    batchApplyKey: () => [],
    buffReverseBits: (b) => b,
  },
  BigBuffer: class {
    constructor(n) { this.data = new Uint8Array(n || 0); }
  },
  getCurveFromName: async () => ({}),
};
