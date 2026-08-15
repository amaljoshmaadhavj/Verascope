module.exports = {
  join: (...args) => args.filter(Boolean).join('/').replace(/\/+/g, '/'),
  dirname: (p) => p.split('/').slice(0, -1).join('/') || '.',
  basename: (p, ext) => {
    const b = (p || '').split('/').pop() || '';
    return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b;
  },
  resolve: (...args) => args.filter(Boolean).join('/'),
  extname: (p) => { const m = (p || '').match(/\.[^./]+$/); return m ? m[0] : ''; },
  isAbsolute: (p) => p.startsWith('/'),
  relative: (from, to) => to,
  normalize: (p) => p.replace(/\/+/g, '/'),
  sep: '/',
  delimiter: ':',
};
