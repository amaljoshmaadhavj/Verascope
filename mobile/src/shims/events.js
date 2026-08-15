class EventEmitter {
  constructor() { this._events = {}; }
  on(evt, fn) { (this._events[evt] = this._events[evt] || []).push(fn); return this; }
  addListener(evt, fn) { return this.on(evt, fn); }
  once(evt, fn) { fn._once = true; return this.on(evt, fn); }
  off(evt, fn) { this._events[evt] = (this._events[evt] || []).filter(f => f !== fn); return this; }
  removeListener(evt, fn) { return this.off(evt, fn); }
  removeAllListeners(evt) { if (evt) delete this._events[evt]; else this._events = {}; return this; }
  emit(evt, ...args) {
    const listeners = (this._events[evt] || []).slice();
    listeners.forEach(fn => { fn(...args); if (fn._once) this.off(evt, fn); });
    return listeners.length > 0;
  }
  listenerCount(evt) { return (this._events[evt] || []).length; }
  listeners(evt) { return (this._events[evt] || []).slice(); }
}
module.exports = { EventEmitter };
module.exports.EventEmitter = EventEmitter;
module.exports.default = EventEmitter;
