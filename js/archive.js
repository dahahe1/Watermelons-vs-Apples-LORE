(function () {
  const keyStorage = 'fw-keys';
  const typeNames = {
    folder: 'File folder',
    txt: 'Text Document',
    doc: 'Archive Document',
    map: 'Map File',
    exe: 'Application',
    lnk: 'Shortcut'
  };

  let drives = {};
  let totals = {};
  let keys = {};
  try { keys = JSON.parse(localStorage.getItem(keyStorage) || '{}') || {}; } catch (err) { keys = {}; }

  function saveKeys() {
    try { localStorage.setItem(keyStorage, JSON.stringify(keys)); } catch (err) {}
  }

  const runningLocally = ['localhost', '127.0.0.1'].includes(location.hostname);
  const serverSetting = document.querySelector('meta[name="archive-server"]');
  const serverUrl = runningLocally
    ? `http://${location.hostname}:8788`
    : (serverSetting ? serverSetting.content : '').replace(/\/+$/, '');

  async function callServer(path, options = {}) {
    if (window.LocalArchive) return LocalArchive.call(path, options, keys);
    let url = serverUrl + path;
    const opened = Object.values(keys).join(',');
    if (opened) url += (url.includes('?') ? '&' : '?') + 'keys=' + encodeURIComponent(opened);
    const response = await fetch(url, { ...options, cache: 'no-store' });
    const body = await response.json().catch(() => ({}));
    return { status: response.status, body };
  }

  function adopt(shared, parent) {
    const node = { ...shared, parent, meta: shared.meta || {} };
    if (node.kind === 'folder') node.children = (shared.children || []).map(child => adopt(child, node));
    return node;
  }

  async function refresh() {
    const { status, body } = await callServer('/api/tree');
    if (status !== 200 || !body.roots) throw new Error('The archive server did not answer.');
    const fresh = {};
    body.roots.forEach(shared => { fresh[shared.name] = adopt(shared, null); });
    drives = fresh;
    totals = body.totals || {};
  }

  function pathParts(path) {
    return String(path || '').split('/').filter(Boolean);
  }

  function get(path) {
    const parts = pathParts(path);
    let node = drives[parts[0]];
    for (let i = 1; node && i < parts.length; i++) {
      node = (node.children || []).find(child => child.name === parts[i]);
    }
    return node || null;
  }

  function drive(name) {
    return drives[name] || null;
  }

  function sortOrder(a, b) {
    if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
    const orderA = a.meta.order ?? 500, orderB = b.meta.order ?? 500;
    if (orderA !== orderB) return orderA - orderB;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  }

  function list(node) {
    if (typeof node === 'string') node = get(node);
    if (!node || node.kind !== 'folder') return [];
    return (node.children || []).slice().sort(sortOrder);
  }

  function visit(node, callback) {
    callback(node);
    if (node.kind === 'folder') (node.children || []).forEach(child => visit(child, callback));
  }

  function find(target) {
    if (!target) return null;
    const exact = get(target);
    if (exact) return exact;
    const wanted = target.trim().toLowerCase();
    let match = null;
    Object.values(drives).forEach(top => visit(top, node => {
      if (match || node === top) return;
      const name = node.name.toLowerCase();
      const base = (node.base || node.name).toLowerCase();
      if (name === wanted || base === wanted) match = node;
    }));
    return match;
  }

  function lockedAbove(node) {
    let blocker = null;
    for (let current = node; current; current = current.parent) {
      if (current.meta.locked) blocker = current;
    }
    return blocker;
  }

  function isLocked(node) {
    return !!lockedAbove(node);
  }

  function blockerFor(path) {
    const parts = pathParts(path);
    let node = drives[parts[0]];
    for (let i = 1; node && i < parts.length; i++) {
      if (node.meta.locked) break;
      const next = (node.children || []).find(child => child.name === parts[i]);
      if (!next) return null;
      node = next;
    }
    return node ? lockedAbove(node) : null;
  }

  async function unlock(folder, attempt) {
    const { status, body } = await callServer('/api/unlock', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ path: folder.path, password: attempt })
    });
    if (status === 200 && body.ok) {
      keys[folder.path] = body.key;
      saveKeys();
      await refresh();
      return { ok: true };
    }
    return { ok: false, clue: body.clue || '' };
  }

  async function tryCode(code) {
    const { status, body } = await callServer('/api/master', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code })
    }).catch(() => ({ status: 0, body: {} }));
    if (status !== 200 || !body.ok || !body.keys) return false;
    Object.assign(keys, body.keys);
    saveKeys();
    await refresh();
    return true;
  }

  async function relock(folder) {
    delete keys[folder.path];
    saveKeys();
    await refresh();
  }

  async function open(node) {
    const { status, body } = await callServer('/api/file?path=' + encodeURIComponent(node.path));
    if (status === 200) return body;
    const problem = new Error(body.error || 'Could not open the file.');
    problem.locked = body.locked || null;
    throw problem;
  }

  async function resolve(target) {
    const { status, body } = await callServer('/api/resolve?target=' + encodeURIComponent(target));
    return status === 200 ? body : null;
  }

  async function search(query) {
    if (!query.trim()) return [];
    const { status, body } = await callServer('/api/search?q=' + encodeURIComponent(query));
    if (status !== 200) return [];
    return (body.results || [])
      .map(result => ({ node: get(result.path), score: result.score, snippet: result.snippet }))
      .filter(result => result.node);
  }

  function sizeOf(node) {
    if (node.kind === 'folder') return '';
    return Math.max(1, Math.ceil((node.meta.size || 0) / 1024)) + ' KB';
  }

  function typeOf(node) {
    if (node.kind === 'folder') return typeNames.folder;
    return typeNames[node.ext] || (node.ext.toUpperCase() + ' File');
  }

  function iconOf(node) {
    if (node.meta.icon) return node.meta.icon;
    if (node.kind === 'folder') {
      if (node.meta.hasPassword) return node.meta.locked ? 'folder-locked' : 'folder-open-lock';
      if (!(node.children || []).length) return 'folder';
      return 'folder-docs';
    }
    if (node.ext === 'exe' && node.meta.app === 'timeline') return 'timeline';
    return { txt: 'txt', doc: 'doc', map: 'map', exe: 'exe' }[node.ext] || 'txt';
  }

  function label(node) {
    return node.meta.label || node.name;
  }

  function escape(text) {
    return String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  window.Archive = {
    ready: refresh(),
    refresh, get, drive, list, find, resolve, search, open,
    isLocked, lockedAbove, blockerFor, unlock, relock, tryCode,
    sizeOf, typeOf, iconOf, label, escape,
    totals: name => totals[name] || 0
  };
})();
