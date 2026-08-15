module.exports = {
  URL: globalThis.URL,
  URLSearchParams: globalThis.URLSearchParams,
  fileURLToPath: (url) => String(url).replace(/^file:\/\//, ''),
  pathToFileURL: (path) => ({ href: 'file://' + path, toString: () => 'file://' + path }),
  format: (urlObj) => typeof urlObj === 'string' ? urlObj : urlObj.href || '',
  parse: (url) => { try { const u = new URL(url); return { href: u.href, host: u.host, pathname: u.pathname }; } catch { return { href: url }; } },
};
