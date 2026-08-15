const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

config.resolver.assetExts.push('wasm', 'zkey', 'json', 'bin');

config.resolver.extraNodeModules = {
  readline: path.resolve(__dirname, 'src/shims/readline.js'),
  crypto: path.resolve(__dirname, 'src/shims/crypto.js'),
  fs: path.resolve(__dirname, 'src/shims/fs.js'),
  'fs/promises': path.resolve(__dirname, 'src/shims/fs.js'),
  path: path.resolve(__dirname, 'src/shims/path.js'),
  os: path.resolve(__dirname, 'src/shims/os.js'),
  url: path.resolve(__dirname, 'src/shims/url.js'),
  assert: path.resolve(__dirname, 'src/shims/assert.js'),
  events: path.resolve(__dirname, 'src/shims/events.js'),
  stream: path.resolve(__dirname, 'src/shims/stream.js'),
  util: path.resolve(__dirname, 'src/shims/util.js'),
  ejs: path.resolve(__dirname, 'src/shims/ejs.js'),
  dot: path.resolve(__dirname, 'src/shims/dot.js'),
  'ffjavascript/util': path.resolve(__dirname, 'src/shims/ffjavascript.js'),
  'r1csfile/node_modules/ffjavascript/util': path.resolve(__dirname, 'src/shims/ffjavascript.js'),
};

module.exports = config;