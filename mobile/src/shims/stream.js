const { EventEmitter } = require('./events');

class Readable extends EventEmitter {
  constructor(opts) { super(); this._opts = opts || {}; this.readable = true; }
  read() { return null; }
  pipe(dest) { return dest; }
  resume() { return this; }
  pause() { return this; }
  destroy() { return this; }
}

class Writable extends EventEmitter {
  constructor(opts) { super(); this._opts = opts || {}; this.writable = true; }
  write(chunk, enc, cb) {
    const callback = typeof enc === 'function' ? enc : cb;
    if (callback) callback();
    return true;
  }
  end(chunk, enc, cb) {
    const callback = typeof chunk === 'function' ? chunk : typeof enc === 'function' ? enc : cb;
    if (callback) callback();
    return this;
  }
  destroy() { return this; }
}

class Transform extends Readable {
  constructor(opts) { super(opts); this.writable = true; }
  write(chunk, enc, cb) { const callback = typeof enc === 'function' ? enc : cb; if (callback) callback(); return true; }
  end(chunk, enc, cb) { const callback = typeof chunk === 'function' ? chunk : typeof enc === 'function' ? enc : cb; if (callback) callback(); return this; }
}

module.exports = { Readable, Writable, Transform, Stream: Readable };
