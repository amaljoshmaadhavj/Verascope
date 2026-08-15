import 'react-native-get-random-values';
import { Buffer } from 'buffer';

(globalThis as any).Buffer = Buffer;
(globalThis as any).global = globalThis;
(globalThis as any).process = {
  env: {},
  nextTick: (fn: Function) => setTimeout(fn as any, 0),
  cwd: () => '/',
  platform: 'android',
};

(globalThis as any).require = (module: string) => {
  if (module === 'readline') {
    return {
      createInterface: () => ({
        question: () => {},
        close: () => {},
      }),
    };
  }
  if (module === 'crypto') {
    return require('react-native-get-random-values');
  }
  if (module === 'fs' || module === 'fs/promises') {
    return {};
  }
  if (module === 'path') {
    return {
      join: (...args: string[]) => args.join('/'),
      dirname: (p: string) => p.split('/').slice(0, -1).join('/'),
    };
  }
  if (module === 'os') {
    return {
      homedir: () => '/',
      tmpdir: () => '/tmp',
    };
  }
  if (module === 'url') {
    return {
      URL: URL,
      fileURLToPath: (url: string) => url,
    };
  }
  if (module === 'assert') {
    return {
      strict: {
        equal: () => {},
        ok: () => {},
      },
    };
  }
  if (module === 'events') {
    return { EventEmitter: class {} };
  }
  if (module === 'stream') {
    return { Readable: class {} };
  }
  if (module === 'util') {
    return {
      types: {},
      inspect: () => '',
    };
  }
  return (globalThis as any).__original_require?.(module);
};

(globalThis as any).__original_require = (globalThis as any).require;