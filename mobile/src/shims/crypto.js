const { randomBytes, createHash } = require('react-native-get-random-values');

module.exports = {
  randomBytes,
  createHash: (algo) => createHash(algo),
  createHmac: () => ({ update: () => ({ digest: () => '' }) }),
  getRandomValues: (arr) => {
    const random = randomBytes(arr.length);
    arr.set(random);
    return arr;
  },
  webcrypto: { getRandomValues: (arr) => module.exports.getRandomValues(arr) },
};