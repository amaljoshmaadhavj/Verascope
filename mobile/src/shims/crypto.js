const randomBytes = (size) => {
  const arr = new Uint8Array(size);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < size; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return arr;
};

const getRandomValues = (arr) => {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    return globalThis.crypto.getRandomValues(arr);
  }
  for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  return arr;
};

module.exports = {
  randomBytes,
  getRandomValues,
  createHash: () => ({ update: () => ({ digest: () => '' }) }),
  createHmac: () => ({ update: () => ({ digest: () => '' }) }),
  webcrypto: {
    getRandomValues: (arr) => getRandomValues(arr),
  },
};