module.exports = {
  promisify: (fn) => (...args) => new Promise((res, rej) =>
    fn(...args, (err, val) => err ? rej(err) : res(val))
  ),
  callbackify: (fn) => (...args) => {
    const cb = args.pop();
    fn(...args).then(v => cb(null, v), cb);
  },
  inherits: (ctor, superCtor) => {
    ctor.prototype = Object.create(superCtor.prototype, { constructor: { value: ctor, writable: true, configurable: true } });
  },
  inspect: (obj) => { try { return JSON.stringify(obj, null, 2); } catch { return String(obj); } },
  format: (fmt, ...args) => {
    if (typeof fmt !== 'string') return [fmt, ...args].map(String).join(' ');
    return args.reduce((s, a) => s.replace(/%[sdjifoO%]/, String(a)), fmt);
  },
  types: {
    isUint8Array: (v) => v instanceof Uint8Array,
    isBuffer: (v) => typeof Buffer !== 'undefined' && Buffer.isBuffer(v),
    isDate: (v) => v instanceof Date,
    isRegExp: (v) => v instanceof RegExp,
  },
  deprecate: (fn) => fn,
  TextDecoder: globalThis.TextDecoder,
  TextEncoder: globalThis.TextEncoder,
};
