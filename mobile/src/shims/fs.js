module.exports = {
  readFile: (path, opts, cb) => {
    const callback = typeof opts === 'function' ? opts : cb;
    callback(new Error('fs not available in native'), null);
  },
  readFileSync: () => { throw new Error('fs not available in native'); },
  writeFile: (path, data, opts, cb) => {
    const callback = typeof opts === 'function' ? opts : cb;
    if (callback) callback(null);
  },
  existsSync: () => false,
  mkdirSync: () => {},
  statSync: () => { throw new Error('fs not available in native'); },
  promises: {
    readFile: () => Promise.reject(new Error('fs not available in native')),
    writeFile: () => Promise.resolve(),
  },
};
