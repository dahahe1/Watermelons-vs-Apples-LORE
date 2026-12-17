(function () {
  const data = window.ArchiveData;
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const opened = new Map();
  const hashes = new Map();

  const fromB64 = text => Uint8Array.from(atob(text), ch => ch.charCodeAt(0));

  async function digest(text) {
    return crypto.subtle.digest('SHA-256', enc.encode(text));
  }

  async function hashHex(text) {
    if (!hashes.has(text)) {
      const bytes = new Uint8Array(await digest(text));
      hashes.set(text, [...bytes].map(b => b.toString(16).padStart(2, '0')).join(''));
    }
    return hashes.get(text);
  }

  async function unseal(secret, box) {
    try {
      const key = await crypto.subtle.importKey('raw', await digest(secret), 'AES-GCM', false, ['decrypt']);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(box.iv) }, key, fromB64(box.data));
      return JSON.parse(dec.decode(plain));
    } catch (err) {
      return null;
    }
  }

  async function openFolder(folder, key) {
    const cacheKey = folder.path + '|' + key;
    if (!opened.has(cacheKey)) opened.set(cacheKey, unseal(key, folder.sealed));
    return opened.get(cacheKey);
  }

  async function build(keys) {
    const files = { ...data.files };
    const open = new Set();
    const locks = {};
    const sealed = {};
    async function share(node) {
      if (node.kind === 'file') return node;
      const copy = { kind: 'folder', name: node.name, path: node.path, meta: { ...node.meta } };
      if (node.sealed) {
        sealed[node.path] = node;
        const key = keys[node.path];
        const inside = key ? await openFolder(node, key) : null;
        if (!inside) {
          copy.meta.locked = true;
          copy.meta.hint = node.hint;
          locks[node.path] = node;
          return copy;
        }
        open.add(node.path);
        Object.assign(files, inside.files);
        copy.children = [];
        for (const child of inside.children) copy.children.push(await share(child));
        return copy;
      }
      copy.children = [];
      for (const child of node.children) copy.children.push(await share(child));
      return copy;
    }
    const roots = [];
    for (const drive of data.roots) roots.push(await share(drive));
    return { roots, files, open, locks, sealed };
  }

  function walk(roots, callback) {
    const visit = (node, parent) => {
      callback(node, parent);
      if (node.children) node.children.forEach(child => visit(child, node));
    };
    roots.forEach(drive => visit(drive, null));
  }

  function getNode(roots, path) {
    const parts = String(path || '').split('/').filter(Boolean);
    let node = roots.find(drive => drive.name === parts[0]);
    for (let i = 1; node && i < parts.length; i++) node = (node.children || []).find(child => child.name === parts[i]);
    return node || null;
  }

  function findNode(roots, target) {
    const exact = getNode(roots, target);
    if (exact) return exact;
    const wanted = target.trim().toLowerCase();
    let match = null;
    walk(roots, (node, parent) => {
      if (match || !parent) return;
      if (node.name.toLowerCase() === wanted || (node.base || node.name).toLowerCase() === wanted) match = node;
    });
    return match;
  }

  async function blockerOf(view, chain) {
    if (!chain) return null;
    for (const hash of chain) {
      let found = null;
      for (const path of Object.keys(view.sealed)) {
        if (await hashHex(`${data.salt}|lock|${path}`) === hash) { found = path; break; }
      }
      if (!found || !view.open.has(found)) return found;
    }
    return null;
  }

  async function hiddenChain(target) {
    const byPath = data.index[await hashHex(`${data.salt}|path|${target}`)];
    if (byPath) return byPath;
    return data.index[await hashHex(`${data.salt}|name|${target.trim().toLowerCase()}`)] || null;
  }

  async function resolve(view, target) {
    if (!target) return { status: 404, body: { error: 'not found' } };
    const exact = getNode(view.roots, target);
    if (exact) return { status: 200, body: { path: exact.path } };
    const blocker = await blockerOf(view, await hiddenChain(target));
    if (blocker) return { status: 200, body: { locked: blocker } };
    const node = findNode(view.roots, target);
    if (!node) return { status: 404, body: { error: 'not found' } };
    return { status: 200, body: { path: node.path } };
  }

  async function readFile(view, path) {
    const node = getNode(view.roots, path);
    if (node && node.kind === 'file' && view.files[path]) return { status: 200, body: view.files[path].body };
    if (!node && path) {
      const blocker = await blockerOf(view, data.index[await hashHex(`${data.salt}|path|${path}`)]);
      if (blocker) return { status: 403, body: { locked: blocker } };
    }
    return { status: 404, body: { error: 'not found' } };
  }

  function search(view, query) {
    const needle = String(query || '').trim().toLowerCase();
    if (!needle) return [];
    const results = [];
    walk(view.roots, (node, parent) => {
      if (!parent || node.meta.locked) return;
      if (node.kind === 'folder') {
        if (node.name.toLowerCase().includes(needle)) results.push({ path: node.path, name: node.name, score: 3, snippet: '' });
        return;
      }
      const nameHit = node.name.toLowerCase().includes(needle);
      const text = (view.files[node.path] || {}).plain || '';
      const at = text.toLowerCase().indexOf(needle);
      if (!nameHit && at < 0) return;
      let snippet = '';
      if (at >= 0) {
        const from = Math.max(0, at - 50);
        snippet = (from > 0 ? '...' : '') + text.slice(from, at + needle.length + 70).replace(/\s+/g, ' ') + '...';
      }
      results.push({ path: node.path, name: node.name, score: (nameHit ? 2 : 0) + (at >= 0 ? 1 : 0), snippet });
    });
    return results
      .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
      .map(({ path, score, snippet }) => ({ path, score, snippet }));
  }

  async function unlock(view, path, attempt) {
    const folder = view.sealed[path];
    if (!folder) {
      const blocker = await blockerOf(view, data.index[await hashHex(`${data.salt}|path|${path}`)]);
      if (blocker) return { status: 403, body: { locked: blocker } };
      return { status: 404, body: { error: 'not found' } };
    }
    const guess = String(attempt || '').trim().toLowerCase();
    for (const wrap of folder.wraps) {
      const key = await unseal(`${data.salt}|wrap|${folder.path}|${guess}`, wrap);
      if (key) return { status: 200, body: { ok: true, key } };
    }
    return { status: 200, body: { ok: false, clue: folder.clue || '' } };
  }

  async function call(path, options = {}, keys = {}) {
    const [pathname, query = ''] = String(path).split('?');
    const params = new URLSearchParams(query);
    const route = `${(options.method || 'GET').toUpperCase()} ${pathname}`;
    let sent = {};
    try { sent = options.body ? JSON.parse(options.body) : {}; } catch (err) { sent = {}; }
    if (route === 'POST /api/master') {
      const found = await unseal(`${data.salt}|master|${String(sent.code || '').trim()}`, data.master);
      return { status: 200, body: found ? { ok: true, keys: found } : { ok: false } };
    }
    const view = await build(keys);
    if (route === 'GET /api/tree') return { status: 200, body: { roots: view.roots, totals: data.totals } };
    if (route === 'GET /api/file') return readFile(view, params.get('path'));
    if (route === 'GET /api/resolve') return resolve(view, params.get('target'));
    if (route === 'GET /api/search') return { status: 200, body: { results: search(view, params.get('q')) } };
    if (route === 'POST /api/unlock') return unlock(view, sent.path, sent.password);
    return { status: 404, body: { error: 'not found' } };
  }

  window.LocalArchive = { call };
})();
