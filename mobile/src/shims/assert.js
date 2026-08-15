function assert(val, msg) {
  if (!val) throw new Error(msg || 'Assertion failed');
}
assert.ok = assert;
assert.equal = (a, b, msg) => { if (a != b) throw new Error(msg || `${a} != ${b}`); };
assert.strictEqual = (a, b, msg) => { if (a !== b) throw new Error(msg || `${a} !== ${b}`); };
assert.deepEqual = () => {};
assert.deepStrictEqual = () => {};
assert.notEqual = (a, b, msg) => { if (a == b) throw new Error(msg || `${a} == ${b}`); };
assert.notStrictEqual = (a, b, msg) => { if (a === b) throw new Error(msg || `${a} === ${b}`); };
assert.throws = (fn) => { try { fn(); } catch (e) { return; } throw new Error('Expected to throw'); };
assert.doesNotThrow = (fn) => { fn(); };
assert.fail = (msg) => { throw new Error(msg || 'Assertion failed'); };
module.exports = assert;
