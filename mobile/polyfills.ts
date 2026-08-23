import 'react-native-get-random-values';
import { Buffer } from 'buffer';

if (typeof (globalThis as any).Buffer === 'undefined') {
  (globalThis as any).Buffer = Buffer;
}

(globalThis as any).global = globalThis;

if (typeof (globalThis as any).process === 'undefined') {
  (globalThis as any).process = {};
}

if (!(globalThis as any).process.env) {
  (globalThis as any).process.env = {};
}

if (!(globalThis as any).process.nextTick) {
  (globalThis as any).process.nextTick = (fn: Function) => setTimeout(fn as any, 0);
}

if (!(globalThis as any).process.cwd) {
  (globalThis as any).process.cwd = () => '/';
}