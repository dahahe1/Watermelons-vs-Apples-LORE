(function () {
  const escapeHtml = Archive.escape;
  const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
  let nextId = 0;

  function makeElement(html) {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content.firstElementChild;
  }

  function displayPath(path) {
    if (path === 'C:') return 'C:\\';
    return path.replace(/\//g, '\\');
  }

  function setHash(path) {
    try { history.replaceState(null, '', '#/' + encodeURI(path)); } catch (err) {}
  }

  const navArrow = direction => `<i class="nav-arrow nav-arrow-${direction}" aria-hidden="true"></i>`;

  function openNode(node, options = {}) {
    if (!node) return null;
    if (node.kind === 'folder') return Explorer.open(node.path, options);
    const lock = Archive.lockedAbove(node);
    if (lock) { askPassword(lock, () => openPath(node.path, options)); return null; }
    if (node.ext === 'map') {
      setHash(node.path);
      return MapViewer.open(node);
    }
    return openFile(node, options);
  }

  async function openFile(node, options) {
    let file;
    try {
      file = await Archive.open(node);
    } catch (problem) {
      if (problem.locked) {
        await Archive.refresh().catch(() => {});
        Explorer.refreshAll();
        return openPath(node.path, options);
      }
      return cannotReach(node.name);
    }
    setHash(node.path);
    if (node.ext === 'doc') return Reader.open(node, file);
    if (node.ext === 'exe') {
      if (node.meta.app === 'timeline') return Timeline.open(node, file);
      return msgBox({ title: node.name, icon: 'cmd', text: 'This program cannot be run.' });
    }
    return Notepad.open(node, file);
  }

  function openPath(path, options = {}) {
    if (path === 'app:calculator') return Calculator.open();
    const node = Archive.get(path);
    if (node) return openNode(node, options);
    const blocker = Archive.blockerFor(path);
    if (blocker) { askPassword(blocker, () => openPath(path, options)); return null; }
    return notFound(path);
  }

  async function openTarget(target) {
    const node = Archive.find(target);
    if (node) return openNode(node);
    const answer = await Archive.resolve(target).catch(() => null);
    if (answer && answer.locked) {
      const folder = Archive.get(answer.locked);
      if (folder) { askPassword(folder, () => openTarget(target)); return null; }
    }
    if (answer && answer.path) return openPath(answer.path);
    return notFound(target);
  }

  function notFound(target) {
    return msgBox({
      title: 'Archive', icon: 'flag',
      text: `The archive can't find <b>${escapeHtml(target)}</b>.<br><br>It may have been lost when the Office of Records moved to the basement.`
    });
  }

  function cannotReach(name) {
    return msgBox({
      title: 'Archive', icon: 'flag',
      text: `<b>${escapeHtml(name)}</b> could not be read.<br><br>The archive server isn't answering. Try again in a moment.`
    });
  }

  function wireLinks(area) {
    area.addEventListener('click', event => {
      const link = event.target.closest('a.xlink');
      if (!link) return;
      event.preventDefault();
      openTarget(link.dataset.target);
    });
  }

  const boxIcon = name => Icons.get(name || 'flag', 40);

  function msgBox({ title = 'Archive', text = '', icon = 'flag', buttons = ['OK'], onButton, width = 400 }) {
    const body = makeElement(`
      <div class="msgbox">
        <div class="mb-main">
          <div class="mb-icon">${boxIcon(icon)}</div>
          <div class="mb-text">${text}</div>
        </div>
        <div class="mb-buttons">${buttons.map((label, i) => `<button data-i="${i}" class="${i === 0 ? 'default' : ''}">${escapeHtml(label)}</button>`).join('')}</div>
      </div>`);
    const win = WM.open({ title, icon, width, height: 180, body, center: true, noMinimize: true, noMaximize: true, noResize: true, className: 'msgbox-window', noTask: true });
    win.el.style.height = 'auto';
    if (window.Sound) Sound.play('ding');
    body.querySelectorAll('.mb-buttons button').forEach(button => button.addEventListener('click', () => {
      win.close();
      if (onButton) onButton(+button.dataset.i);
    }));
    setTimeout(() => {
      const first = body.querySelector('.mb-buttons button');
      if (first) first.focus();
    }, 30);
    body.addEventListener('keydown', event => { if (event.key === 'Escape') win.close(); });
    return win;
  }

  function askPassword(folder, onSuccess) {
    const id = ++nextId;
    const body = makeElement(`
      <div class="msgbox pw-box">
        <div class="mb-main">
          <div class="mb-icon">${boxIcon('folder')}</div>
          <div class="mb-text">
            <p class="pw-head">${escapeHtml(displayPath(folder.path))} is protected.</p>
            <p>${escapeHtml(folder.meta.desc || 'This folder is password protected.')} Enter the password to open it.</p>
            <div class="pw-row">
              <label for="pw-${id}">Password:</label>
              <input type="password" id="pw-${id}" autocomplete="off" spellcheck="false">
            </div>
            <p class="pw-msg" aria-live="polite"></p>
            <p class="pw-hint" hidden>Hint: ${escapeHtml(folder.meta.hint || 'none')}</p>
          </div>
        </div>
        <div class="mb-buttons">
          <button class="pw-hint-btn">Show hint</button>
          <span class="ex-spacer"></span>
          <button class="default pw-ok">OK</button>
          <button class="pw-cancel">Cancel</button>
        </div>
      </div>`);
    const win = WM.open({ title: 'Folder Locked', icon: 'folder', width: 440, height: 220, body, center: true, noMinimize: true, noMaximize: true, noResize: true, className: 'msgbox-window', key: 'pw:' + folder.path, noTask: true });
    win.el.style.height = 'auto';
    const input = body.querySelector('input');
    const message = body.querySelector('.pw-msg');
    let wrongGuesses = 0;
    let checking = false;

    const okButton = body.querySelector('.pw-ok');

    const submit = async () => {
      if (checking) return;
      checking = true;
      okButton.disabled = true;
      input.readOnly = true;
      message.textContent = 'Checking...';
      let result;
      try {
        result = await Archive.unlock(folder, input.value);
      } catch (err) {
        result = { ok: false, offline: true };
      }
      checking = false;
      okButton.disabled = false;
      input.readOnly = false;
      if (result.ok) {
        if (window.Sound) Sound.play('logon');
        win.close();
        Explorer.refreshAll();
        if (window.Desktop && window.Desktop.refresh) window.Desktop.refresh();
        if (onSuccess) onSuccess();
        return;
      }
      if (window.Sound) Sound.play('ding');
      if (result.offline) {
        message.textContent = "The archive server isn't answering. Try again in a moment.";
      } else {
        wrongGuesses++;
        message.textContent = wrongGuesses > 2
          ? 'The password is incorrect. Try the hint.' + (result.clue ? ' ' + result.clue : '')
          : 'The password is incorrect. Try again.';
      }
      win.el.classList.remove('shake');
      void win.el.offsetWidth;
      win.el.classList.add('shake');
      input.select();
    };

    body.querySelector('.pw-ok').addEventListener('click', submit);
    body.querySelector('.pw-cancel').addEventListener('click', () => win.close());
    body.querySelector('.pw-hint-btn').addEventListener('click', () => {
      body.querySelector('.pw-hint').hidden = false;
      input.focus();
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter') submit();
      if (event.key === 'Escape') win.close();
    });
    setTimeout(() => input.focus(), 40);
  }

  function about() {
    msgBox({
      title: 'About the Archive', icon: 'windows', width: 420,
      text: `<p><b>Fruit Wars Archive</b><br>Rindhaven Office of Records, build 1073.</p>
             <p>Kept running through the siege by N. Watermelon, acting senior clerk.</p>
             <p class="mb-small">Interface styled with 7.css. Double-click to open files and folders. Links inside documents open other files.</p>`
    });
  }

  const Explorer = {
    views: [],

    open(path, options = {}) {
      let node = Archive.get(path);
      if (!node) {
        const blocker = Archive.blockerFor(path);
        if (blocker) { askPassword(blocker, () => Explorer.open(path, options)); return null; }
        node = Archive.get('C:');
      }
      const lock = Archive.lockedAbove(node);
      if (lock) { askPassword(lock, () => Explorer.open(path, options)); return null; }
      if (!options.newWindow) {
        const showing = this.views
          .filter(view => WM.list().includes(view.win))
          .sort((a, b) => (+b.win.el.style.zIndex) - (+a.win.el.style.zIndex));
        if (showing.length) {
          const view = showing[0];
          if (view.win.minimized) WM.setMinimized(view.win, false);
          view.navigate(node.path);
          if (options.query) view.search(options.query);
          WM.focus(view.win);
          return view.win;
        }
      }
      const view = createExplorer(node.path);
      this.views.push(view);
      if (options.query) view.search(options.query);
      return view.win;
    },

    refreshAll() {
      this.views.forEach(view => view.render());
    }
  };

  const favorites = ['C:/The Rind War', 'C:/People', 'C:/Military and Technology/Arsenal', 'C:/Maps'];

  function createExplorer(startPath) {
    const id = ++nextId;
    const root = makeElement(`
      <div class="explorer">
        <div class="ex-toolbar">
          <div class="ex-navbtns">
            <button class="u ex-round ex-back" aria-label="Back" title="Back" disabled>${navArrow('l')}</button>
            <button class="u ex-round ex-fwd" aria-label="Forward" title="Forward" disabled>${navArrow('r')}</button>
          </div>
          <div class="ex-address" role="navigation" aria-label="Address">
            <span class="ex-addr-icon"></span>
            <div class="ex-crumbs"></div>
            <button class="u ex-refresh" title="Refresh" aria-label="Refresh"><img src="${Icons.root}assets/icons/fileexplorer-refresh.webp" width="16" height="16" alt=""></button>
          </div>
          <div class="searchbox ex-search">
            <input type="search" placeholder="Search Archive" aria-label="Search the archive">
            <button aria-label="search"></button>
          </div>
        </div>
        <div class="ex-cmdbar">
          <button class="u ex-cmd" data-cmd="open">Open</button>
          <button class="u ex-cmd" data-cmd="up">Up one level</button>
          <button class="u ex-cmd" data-cmd="newwin">New window</button>
          <button class="u ex-cmd" data-cmd="lock" hidden>Lock folder</button>
          <span class="ex-spacer"></span>
          <button class="u ex-cmd ex-view" data-cmd="icons" title="Medium icons"><img src="${Icons.root}assets/icons/view-tiles.webp" width="16" height="16" alt="">Icons</button>
          <button class="u ex-cmd ex-view" data-cmd="details" title="Details">Details</button>
        </div>
        <div class="ex-main">
          <nav class="ex-tree has-scrollbar" aria-label="Folders"></nav>
          <div class="ex-files has-scrollbar" tabindex="0" role="listbox" aria-label="Files"></div>
        </div>
        <div class="ex-details" aria-live="polite"></div>
      </div>`);

    const toolbar = root.querySelector('.ex-toolbar');
    toolbar.remove();
    const part = selector => root.querySelector(selector) || toolbar.querySelector(selector);
    const state = {
      path: startPath,
      history: [startPath],
      historyIndex: 0,
      layout: localStorage.getItem('fw-view') || (isTouch() ? 'details' : 'icons'),
      selected: -1,
      items: [],
      query: '',
      results: null,
      expanded: new Set(['#computer', 'C:', 'C:/The Rind War'])
    };
    let searchTicket = 0;

    const win = WM.open({
      key: 'explorer:' + id, title: 'Archive', icon: 'folder', width: 860, height: 560,
      body: root, toolbar, minWidth: 420, minHeight: 300, className: 'explorer-window',
      app: 'explorer', appIcon: 'folder', appTitle: 'Explorer', glow: '#f5cd52',
      onClose: () => { Explorer.views = Explorer.views.filter(view => view.win !== win); }
    });

    const view = { win, navigate, render, search };

    function currentFolder() {
      return Archive.get(state.path);
    }

    function navigate(path, remember = true) {
      const node = Archive.get(path);
      if (!node || node.kind !== 'folder') {
        const blocker = Archive.blockerFor(path);
        if (blocker) askPassword(blocker, () => navigate(path, remember));
        return;
      }
      const lock = Archive.lockedAbove(node);
      if (lock) { askPassword(lock, () => navigate(path, remember)); return; }
      if (remember && path !== state.path) {
        state.history = state.history.slice(0, state.historyIndex + 1);
        state.history.push(path);
        state.historyIndex = state.history.length - 1;
      }
      state.path = path;
      state.query = '';
      state.results = null;
      searchTicket++;
      part('.ex-search input').value = '';
      state.selected = -1;
      for (let folder = node; folder; folder = folder.parent) state.expanded.add(folder.path);
      setHash(path);
      render();
    }

    async function search(query) {
      state.query = query;
      part('.ex-search input').value = query;
      const ticket = ++searchTicket;
      const results = query.trim() ? await Archive.search(query).catch(() => []) : null;
      if (ticket !== searchTicket) return;
      state.results = results;
      state.selected = -1;
      render();
    }

    function nearestVisibleFolder(path) {
      const parts = path.split('/');
      while (parts.length) {
        const node = Archive.get(parts.join('/'));
        if (node && node.kind === 'folder' && !Archive.isLocked(node)) return node;
        parts.pop();
      }
      return Archive.get('C:');
    }

    function render() {
      let node = currentFolder();
      if (!node || Archive.isLocked(node)) {
        node = nearestVisibleFolder(state.path);
        state.path = node.path;
      }
      const title = state.results ? `Search results for "${state.query}"` : Archive.label(node);
      win.setTitle(title);
      win.setIcon(state.results ? 'folder' : Archive.iconOf(node));
      part('.ex-addr-icon').innerHTML = Icons.get(state.results ? 'folder' : Archive.iconOf(node), 16);
      renderCrumbs(node);
      part('.ex-back').disabled = state.historyIndex <= 0;
      part('.ex-fwd').disabled = state.historyIndex >= state.history.length - 1;
      root.querySelectorAll('.ex-view').forEach(button => button.classList.toggle('on', button.dataset.cmd === state.layout));
      part('[data-cmd="lock"]').hidden = !(node.meta.hasPassword && !Archive.isLocked(node));
      renderTree();
      state.items = state.results ? state.results.map(result => result.node) : Archive.list(node);
      renderFiles();
      renderDetails();
    }

    function renderCrumbs(node) {
      const crumbs = part('.ex-crumbs');
      if (state.results) {
        crumbs.innerHTML = `<span class="crumb static">Search results in Archive</span>`;
        return;
      }
      const chain = [];
      for (let folder = node; folder; folder = folder.parent) chain.unshift(folder);
      crumbs.innerHTML = chain.map(folder =>
        `<button class="u crumb" data-path="${escapeHtml(folder.path)}">${escapeHtml(Archive.label(folder))}</button>`
      ).join('<span class="crumb-sep" aria-hidden="true">&#9656;</span>');
    }

    function renderTree() {
      const currentPath = state.results ? null : state.path;
      const treeLink = (node, icon, text) =>
        `<a href="#" data-path="${escapeHtml(node.path)}" class="${node.path === currentPath ? 'current' : ''}">${Icons.get(icon || Archive.iconOf(node), 16)}<span>${escapeHtml(text || Archive.label(node))}</span></a>`;
      const treeItem = node => {
        const subfolders = Archive.isLocked(node) ? [] : Archive.list(node).filter(child => child.kind === 'folder');
        if (!subfolders.length) return `<li>${treeLink(node)}</li>`;
        return `<li><details ${state.expanded.has(node.path) ? 'open' : ''} data-path="${escapeHtml(node.path)}"><summary>${treeLink(node)}</summary><ul>${subfolders.map(treeItem).join('')}</ul></details></li>`;
      };
      const favoriteFolders = favorites.map(path => Archive.get(path)).filter(Boolean);
      const tree = part('.ex-tree');
      const scrolled = tree.scrollTop;
      tree.innerHTML = `
        <div class="nav-group">
          <div class="nav-head">${Icons.get('favorites', 16)}<span>Favorites</span></div>
          <ul class="nav-list">${favoriteFolders.map(node => `<li>${treeLink(node, 'folder')}</li>`).join('')}</ul>
        </div>
        <div class="nav-group">
          <ul class="tree-view has-collapse-button has-connector"><li><details ${state.expanded.has('#computer') ? 'open' : ''} data-path="#computer"><summary><a href="#" data-path="C:">${Icons.get('computer', 16)}<span>Computer</span></a></summary><ul>${treeItem(Archive.drive('C:'))}</ul></details></li></ul>
        </div>
        <div class="nav-group">
          <ul class="tree-view ex-tree-bin">${treeItem(Archive.drive('Recycle Bin'))}</ul>
        </div>`;
      tree.scrollTop = scrolled;
    }

    function iconFor(node, size) {
      return Icons.get(Archive.iconOf(node), size);
    }

    function renderFiles() {
      const box = part('.ex-files');
      const items = state.items;
      if (!items.length) {
        box.innerHTML = `<p class="ex-empty">${state.results ? 'No items match your search.' : 'This folder is empty.'}</p>`;
        return;
      }
      if (state.results) {
        box.innerHTML = `<ul class="ex-results">${state.results.map((result, i) => `
          <li class="ex-item" role="option" data-i="${i}">
            <span class="ex-r-icon">${iconFor(result.node, 32)}</span>
            <span class="ex-r-text">
              <span class="ex-r-name">${escapeHtml(result.node.name)}</span>
              <span class="ex-r-path">${escapeHtml(displayPath(result.node.parent ? result.node.parent.path : result.node.path))}</span>
              ${result.snippet ? `<span class="ex-r-snip">${highlight(escapeHtml(result.snippet), state.query)}</span>` : ''}
            </span>
          </li>`).join('')}</ul>`;
      } else if (state.layout === 'details') {
        box.innerHTML = `
          <table class="ex-table">
            <thead><tr><th style="width:46%">Name</th><th style="width:20%">Date modified</th><th style="width:22%">Type</th><th style="width:12%">Size</th></tr></thead>
            <tbody>${items.map((node, i) => `
              <tr class="ex-item" role="option" data-i="${i}">
                <td><span class="ex-t-icon">${iconFor(node, 16)}</span>${escapeHtml(node.name)}</td>
                <td>${escapeHtml(node.meta.date || '')}</td>
                <td>${escapeHtml(Archive.typeOf(node))}</td>
                <td class="num">${escapeHtml(Archive.sizeOf(node))}</td>
              </tr>`).join('')}</tbody>
          </table>`;
      } else {
        box.innerHTML = `<ul class="ex-grid">${items.map((node, i) => `
          <li class="ex-item" role="option" data-i="${i}" title="${escapeHtml(node.name)}">
            <span class="ex-g-icon">${iconFor(node, 48)}</span>
            <span class="ex-g-name">${escapeHtml(node.name)}</span>
          </li>`).join('')}</ul>`;
      }
      paintSelection();
    }

    function highlight(text, query) {
      if (!query) return text;
      const needle = escapeHtml(query);
      const at = text.toLowerCase().indexOf(needle.toLowerCase());
      if (at < 0) return text;
      return text.slice(0, at) + '<mark>' + text.slice(at, at + needle.length) + '</mark>' + text.slice(at + needle.length);
    }

    function paintSelection() {
      root.querySelectorAll('.ex-files .ex-item').forEach(item => {
        const picked = +item.dataset.i === state.selected;
        item.classList.toggle('selected', picked);
        item.classList.toggle('highlighted', picked);
        item.setAttribute('aria-selected', picked ? 'true' : 'false');
        if (picked) item.scrollIntoView({ block: 'nearest' });
      });
    }

    function renderDetails() {
      const box = part('.ex-details');
      const node = state.items[state.selected];
      if (node) {
        const rows = [];
        if (node.kind === 'file') {
          if (node.meta.date) rows.push(['Date modified', node.meta.date]);
          rows.push(['Size', Archive.sizeOf(node)]);
          if (node.meta.deletedFrom) rows.push(['Deleted from', displayPath(node.meta.deletedFrom)]);
          if (state.results) rows.push(['Location', displayPath(node.parent.path)]);
        } else {
          rows.push(['Items', Archive.isLocked(node) ? 'Locked' : String((node.children || []).length)]);
          if (node.meta.desc) rows.push(['About', node.meta.desc]);
        }
        box.innerHTML = `
          <span class="ex-d-icon">${iconFor(node, 48)}</span>
          <span class="ex-d-main"><b>${escapeHtml(node.name)}</b><span>${escapeHtml(Archive.typeOf(node))}</span></span>
          <dl>${rows.map(([key, value]) => `<dt>${escapeHtml(key)}:</dt><dd>${escapeHtml(value)}</dd>`).join('')}</dl>`;
      } else {
        const folder = currentFolder();
        const count = state.items.length;
        box.innerHTML = `
          <span class="ex-d-icon">${Icons.get(state.results ? 'folder' : Archive.iconOf(folder), 48)}</span>
          <span class="ex-d-main"><b>${count} item${count === 1 ? '' : 's'}</b>
          <span>${escapeHtml(state.results ? 'Search results' : (folder.meta.desc || displayPath(folder.path)))}</span></span>`;
      }
    }

    function select(index) {
      state.selected = Math.max(-1, Math.min(index, state.items.length - 1));
      paintSelection();
      renderDetails();
    }

    function openItem(index) {
      const node = state.items[index];
      if (!node) return;
      if (node.kind === 'folder') navigate(node.path);
      else openNode(node);
    }

    function goUp() {
      const node = currentFolder();
      if (state.results) { navigate(state.path, false); return; }
      if (node && node.parent) navigate(node.parent.path);
    }

    function stepHistory(direction) {
      const index = state.historyIndex + direction;
      if (index < 0 || index >= state.history.length) return;
      state.historyIndex = index;
      navigate(state.history[index], false);
    }

    part('.ex-back').addEventListener('click', () => stepHistory(-1));
    part('.ex-refresh').addEventListener('click', () => render());
    part('.ex-fwd').addEventListener('click', () => stepHistory(1));

    part('.ex-crumbs').addEventListener('click', event => {
      const crumb = event.target.closest('.crumb[data-path]');
      if (crumb) navigate(crumb.dataset.path);
    });

    const tree = part('.ex-tree');
    tree.addEventListener('click', event => {
      const link = event.target.closest('a[data-path]');
      if (!link) return;
      event.preventDefault();
      navigate(link.dataset.path);
    });
    tree.addEventListener('toggle', event => {
      const details = event.target;
      if (!details.dataset || !details.dataset.path) return;
      if (details.open) state.expanded.add(details.dataset.path);
      else state.expanded.delete(details.dataset.path);
    }, true);

    root.querySelector('.ex-cmdbar').addEventListener('click', async event => {
      const button = event.target.closest('[data-cmd]');
      if (!button) return;
      const command = button.dataset.cmd;
      if (command === 'open') {
        if (state.selected >= 0) openItem(state.selected);
      } else if (command === 'up') {
        goUp();
      } else if (command === 'newwin') {
        Explorer.open(state.path, { newWindow: true });
      } else if (command === 'lock') {
        const folder = currentFolder();
        const parentPath = folder.parent.path;
        await Archive.relock(folder).catch(() => {});
        state.path = parentPath;
        Explorer.refreshAll();
        if (window.Desktop && window.Desktop.refresh) window.Desktop.refresh();
        navigate(parentPath);
      } else if (command === 'icons' || command === 'details') {
        state.layout = command;
        try { localStorage.setItem('fw-view', command); } catch (err) {}
        render();
      }
    });

    let typingTimer;
    const searchInput = part('.ex-search input');
    const clearSearch = () => {
      searchTicket++;
      state.query = '';
      state.results = null;
      render();
    };
    searchInput.addEventListener('input', () => {
      clearTimeout(typingTimer);
      typingTimer = setTimeout(() => {
        if (!searchInput.value.trim()) clearSearch();
        else search(searchInput.value);
      }, 160);
    });
    searchInput.addEventListener('keydown', event => {
      if (event.key === 'Escape') { searchInput.value = ''; clearSearch(); }
    });
    part('.ex-search button').addEventListener('click', () => search(searchInput.value));

    const fileArea = part('.ex-files');
    fileArea.addEventListener('click', event => {
      const item = event.target.closest('.ex-item');
      if (!item) { select(-1); return; }
      select(+item.dataset.i);
      if (isTouch() || state.results) openItem(+item.dataset.i);
    });
    fileArea.addEventListener('dblclick', event => {
      const item = event.target.closest('.ex-item');
      if (item && !isTouch() && !state.results) openItem(+item.dataset.i);
    });
    fileArea.addEventListener('keydown', event => {
      const count = state.items.length;
      if (!count) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') { event.preventDefault(); select(state.selected < 0 ? 0 : Math.min(count - 1, state.selected + 1)); }
      else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') { event.preventDefault(); select(Math.max(0, state.selected - 1)); }
      else if (event.key === 'Home') { event.preventDefault(); select(0); }
      else if (event.key === 'End') { event.preventDefault(); select(count - 1); }
      else if (event.key === 'Enter') { event.preventDefault(); if (state.selected >= 0) openItem(state.selected); }
      else if (event.key === 'Backspace') { event.preventDefault(); goUp(); }
    });

    navigate(startPath, false);
    return view;
  }

  const Notepad = {
    open(node, file) {
      const id = ++nextId;
      const body = makeElement(`
        <div class="notepad">
          <ul role="menubar" class="can-hover np-menu">
            <li role="menuitem" tabindex="0" aria-haspopup="true">File
              <ul role="menu">
                <li role="menuitem"><button data-act="folder">Open containing folder</button></li>
                <li role="menuitem" class="has-divider"><button data-act="copy">Copy all</button></li>
                <li role="menuitem"><button data-act="close">Exit</button></li>
              </ul>
            </li>
            <li role="menuitem" tabindex="0" aria-haspopup="true">Format
              <ul role="menu">
                <li role="menuitem"><input type="checkbox" id="np-wrap-${id}" checked><label for="np-wrap-${id}">Word Wrap</label></li>
              </ul>
            </li>
            <li role="menuitem" tabindex="0" aria-haspopup="true">View
              <ul role="menu">
                <li role="menuitem"><button data-act="zin">Zoom In</button></li>
                <li role="menuitem"><button data-act="zout">Zoom Out</button></li>
                <li role="menuitem"><button data-act="z0">Restore Default Zoom</button></li>
              </ul>
            </li>
            <li role="menuitem" tabindex="0" aria-haspopup="true">Help
              <ul role="menu">
                <li role="menuitem"><button data-act="about">About the Archive</button></li>
              </ul>
            </li>
          </ul>
          <textarea class="np-text has-scrollbar" readonly spellcheck="false" aria-label="${escapeHtml(node.name)}"></textarea>
          <div class="status-bar">
            <p class="status-bar-field np-pos">Ln 1, Col 1</p>
            <p class="status-bar-field np-zoom">100%</p>
            <p class="status-bar-field">Read only</p>
          </div>
        </div>`);
      const textBox = body.querySelector('textarea');
      textBox.value = file.text || '';
      let zoom = 100;
      const applyZoom = () => {
        textBox.style.fontSize = (14 * zoom / 100) + 'px';
        body.querySelector('.np-zoom').textContent = zoom + '%';
      };
      const win = WM.open({ key: 'file:' + node.path, title: `${node.name} - Notepad`, icon: 'notepad', width: 680, height: 540, body, minWidth: 300, minHeight: 200, app: 'notepad', appTitle: 'Notepad', glow: '#8fd8ff' });

      body.querySelector('.np-menu').addEventListener('click', event => {
        const button = event.target.closest('button[data-act]');
        if (!button) return;
        const action = button.dataset.act;
        if (action === 'close') win.close();
        else if (action === 'folder') Explorer.open(node.parent.path);
        else if (action === 'copy') { if (navigator.clipboard) navigator.clipboard.writeText(textBox.value); }
        else if (action === 'zin') { zoom = Math.min(300, zoom + 10); applyZoom(); }
        else if (action === 'zout') { zoom = Math.max(50, zoom - 10); applyZoom(); }
        else if (action === 'z0') { zoom = 100; applyZoom(); }
        else if (action === 'about') about();
        if (document.activeElement) document.activeElement.blur();
      });
      body.querySelector(`#np-wrap-${id}`).addEventListener('change', event => {
        textBox.classList.toggle('nowrap', !event.target.checked);
      });
      const updateCursor = () => {
        const linesBefore = textBox.value.slice(0, textBox.selectionStart).split('\n');
        body.querySelector('.np-pos').textContent = `Ln ${linesBefore.length}, Col ${linesBefore[linesBefore.length - 1].length + 1}`;
      };
      textBox.addEventListener('click', updateCursor);
      textBox.addEventListener('keyup', updateCursor);
      textBox.addEventListener('wheel', event => {
        if (!event.ctrlKey) return;
        event.preventDefault();
        zoom = Math.max(50, Math.min(300, zoom + (event.deltaY < 0 ? 10 : -10)));
        applyZoom();
      }, { passive: false });
      applyZoom();
      textBox.setSelectionRange(0, 0);
      textBox.scrollTop = 0;
      return win;
    }
  };

  const Reader = {
    open(node, file) {
      const body = makeElement(`
        <div class="reader">
          <div class="rd-toolbar">
            <button class="u rd-btn" data-act="folder" title="Open containing folder">${Icons.get('folder', 16)}<span>Folder</span></button>
            <span class="rd-sep"></span>
            <button class="u rd-btn" data-act="smaller" title="Smaller text"><span class="rd-a small">A</span></button>
            <button class="u rd-btn" data-act="bigger" title="Larger text"><span class="rd-a">A</span></button>
            <span class="rd-sep"></span>
            <span class="rd-path"></span>
          </div>
          <div class="rd-scroll has-scrollbar"><article class="rd-page"></article></div>
          <div class="status-bar">
            <p class="status-bar-field rd-words"></p>
            <p class="status-bar-field rd-date"></p>
            <p class="status-bar-field">Rindhaven Office of Records</p>
          </div>
        </div>`);
      const page = body.querySelector('.rd-page');
      page.innerHTML = file.html || '';
      body.querySelector('.rd-path').textContent = displayPath(node.path);
      body.querySelector('.rd-words').textContent = `${(file.words || 0).toLocaleString()} words`;
      body.querySelector('.rd-date').textContent = node.meta.date ? `Filed ${node.meta.date}` : 'Undated';
      wireLinks(page);

      let textScale = +(localStorage.getItem('fw-reader-scale') || 100);
      const applyScale = () => { page.style.fontSize = textScale + '%'; };
      applyScale();
      body.querySelector('.rd-toolbar').addEventListener('click', event => {
        const button = event.target.closest('[data-act]');
        if (!button) return;
        const action = button.dataset.act;
        if (action === 'folder') Explorer.open(node.parent.path);
        if (action === 'smaller') textScale = Math.max(80, textScale - 10);
        if (action === 'bigger') textScale = Math.min(160, textScale + 10);
        applyScale();
        try { localStorage.setItem('fw-reader-scale', textScale); } catch (err) {}
      });

      return WM.open({ key: 'file:' + node.path, title: `${node.base} - Archive Reader`, icon: 'reader', width: 800, height: 620, body, minWidth: 340, minHeight: 260, app: 'reader', appTitle: 'Archive Reader', glow: '#5c9dff' });
    }
  };

  const MapViewer = {
    open(node) {
      const id = ++nextId;
      const body = makeElement(`
        <div class="mapview">
          <div class="mv-toolbar">
            <input type="checkbox" id="mv-war-${id}" data-layer="layer-war" checked><label for="mv-war-${id}">Front lines, Thaw 1073</label>
            <input type="checkbox" id="mv-camps-${id}" data-layer="layer-camps" checked><label for="mv-camps-${id}">Camps</label>
            <input type="checkbox" id="mv-cities-${id}" data-layer="layer-cities" checked><label for="mv-cities-${id}">Cities</label>
            <input type="checkbox" id="mv-labels-${id}" data-layer="layer-labels" checked><label for="mv-labels-${id}">Names</label>
            <span class="ex-spacer"></span>
            <button class="u mv-btn" data-act="zout" title="Zoom out">&minus;</button>
            <button class="u mv-btn" data-act="reset" title="Reset view">Reset</button>
            <button class="u mv-btn" data-act="zin" title="Zoom in">+</button>
          </div>
          <div class="mv-main">
            <div class="mv-stage">${WorldMap.render()}<div class="mv-tip" hidden></div></div>
            <aside class="mv-legend">
              <h4>Legend</h4>
              <ul>
                <li><span class="lg lg-hatch"></span>Held by the apples</li>
                <li><span class="lg lg-pocket"></span>Rindhaven pocket</li>
                <li><span class="lg lg-gray"></span>Fallen, no survivors</li>
                <li><span class="lg lg-cap"></span>Capital</li>
                <li><span class="lg lg-town"></span>Town</li>
                <li><span class="lg lg-ridge"></span>High ground</li>
                <li><span class="lg lg-camp">&#10005;</span>Prison camp</li>
                <li><span class="lg lg-arrow"></span>Apple advance</li>
                <li><span class="lg lg-glass"></span>The Glass</li>
              </ul>
              <p>Click any country, city or camp to open its file.</p>
            </aside>
          </div>
          <div class="status-bar"><p class="status-bar-field mv-status">Point at a country to see who holds it. Click to open its file.</p><p class="status-bar-field mv-zoom">100%</p></div>
        </div>`);
      const svg = body.querySelector('svg');
      const stage = body.querySelector('.mv-stage');
      const tooltip = body.querySelector('.mv-tip');
      const status = body.querySelector('.mv-status');
      const fullView = { x: 0, y: 0, w: 1000, h: 620 };
      let view = { ...fullView };

      const applyView = () => {
        svg.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`);
        body.querySelector('.mv-zoom').textContent = Math.round(fullView.w / view.w * 100) + '%';
      };
      const keepInBounds = () => {
        view.w = Math.min(fullView.w, Math.max(160, view.w));
        view.h = view.w * fullView.h / fullView.w;
        view.x = Math.min(fullView.w - view.w, Math.max(0, view.x));
        view.y = Math.min(fullView.h - view.h, Math.max(0, view.y));
      };
      const zoomAt = (factor, centerX = view.x + view.w / 2, centerY = view.y + view.h / 2) => {
        const newWidth = view.w * factor;
        view.x = centerX - (centerX - view.x) * (newWidth / view.w);
        view.y = centerY - (centerY - view.y) * (newWidth / view.w);
        view.w = newWidth;
        keepInBounds();
        applyView();
      };
      const toMapPoint = (clientX, clientY) => {
        const box = svg.getBoundingClientRect();
        const scale = Math.min(box.width / view.w, box.height / view.h);
        const offsetX = (box.width - view.w * scale) / 2, offsetY = (box.height - view.h * scale) / 2;
        return { x: view.x + (clientX - box.left - offsetX) / scale, y: view.y + (clientY - box.top - offsetY) / scale, scale };
      };

      body.querySelector('.mv-toolbar').addEventListener('change', event => {
        const layer = event.target.dataset.layer;
        if (layer) svg.querySelectorAll('.' + layer).forEach(group => { group.style.display = event.target.checked ? '' : 'none'; });
      });
      body.querySelector('.mv-toolbar').addEventListener('click', event => {
        const button = event.target.closest('[data-act]');
        if (!button) return;
        if (button.dataset.act === 'zin') zoomAt(0.8);
        if (button.dataset.act === 'zout') zoomAt(1.25);
        if (button.dataset.act === 'reset') { view = { ...fullView }; applyView(); }
      });

      svg.addEventListener('wheel', event => {
        event.preventDefault();
        const point = toMapPoint(event.clientX, event.clientY);
        zoomAt(event.deltaY < 0 ? 0.85 : 1 / 0.85, point.x, point.y);
      }, { passive: false });

      let dragging = null;
      svg.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        dragging = { x: event.clientX, y: event.clientY, viewX: view.x, viewY: view.y, moved: false, scale: toMapPoint(event.clientX, event.clientY).scale };
      });
      svg.addEventListener('pointermove', event => {
        if (dragging && (event.buttons & 1)) {
          const dx = event.clientX - dragging.x, dy = event.clientY - dragging.y;
          if (Math.abs(dx) + Math.abs(dy) > 4) {
            if (!dragging.moved) { try { svg.setPointerCapture(event.pointerId); } catch (err) {} }
            dragging.moved = true;
            view.x = dragging.viewX - dx / dragging.scale;
            view.y = dragging.viewY - dy / dragging.scale;
            keepInBounds();
            applyView();
            svg.classList.add('panning');
            tooltip.hidden = true;
            return;
          }
        }
        const place = event.target.closest('[data-name]');
        if (place) {
          const box = stage.getBoundingClientRect();
          tooltip.innerHTML = `<b>${escapeHtml(place.dataset.name)}</b><span>${escapeHtml(place.dataset.status || '')}</span>`;
          tooltip.hidden = false;
          const left = event.clientX - box.left + 14, top = event.clientY - box.top + 14;
          tooltip.style.left = Math.min(left, box.width - tooltip.offsetWidth - 6) + 'px';
          tooltip.style.top = Math.min(top, box.height - tooltip.offsetHeight - 6) + 'px';
          status.textContent = `${place.dataset.name}: ${place.dataset.status || ''}`;
        } else {
          tooltip.hidden = true;
        }
      });
      svg.addEventListener('pointerleave', () => { tooltip.hidden = true; });
      svg.addEventListener('pointerup', event => {
        const wasDragging = dragging && dragging.moved;
        dragging = null;
        svg.classList.remove('panning');
        if (wasDragging) return;
        const place = event.target.closest('[data-file]');
        if (place) openTarget(place.dataset.file);
      });
      svg.addEventListener('pointercancel', () => { dragging = null; svg.classList.remove('panning'); });
      svg.addEventListener('keydown', event => {
        if (event.key === 'Enter' && event.target.dataset && event.target.dataset.file) openTarget(event.target.dataset.file);
      });

      applyView();
      return WM.open({ key: 'file:' + node.path, title: `${node.name} - Map Viewer`, icon: 'map', width: 1020, height: 660, body, minWidth: 420, minHeight: 320, app: 'map', appTitle: 'Map Viewer', glow: '#86d886' });
    }
  };

  const Timeline = {
    open(node, file) {
      const id = ++nextId;
      const categories = [['war', 'War'], ['politics', 'Politics'], ['disaster', 'Disasters'], ['pears', 'The pears']];
      const events = file.events || [];
      const body = makeElement(`
        <div class="timeline">
          <div class="tl-toolbar">
            <span class="tl-show">Show:</span>
            ${categories.map(([type, label]) => `<input type="checkbox" id="tl-${type}-${id}" data-type="${type}" checked><label for="tl-${type}-${id}">${label}</label>`).join('')}
            <span class="ex-spacer"></span>
            <button class="u mv-btn tl-now">Jump to now</button>
          </div>
          <div class="tl-scroll has-scrollbar"><ol class="tl-list"></ol></div>
          <div class="status-bar"><p class="status-bar-field tl-count"></p><p class="status-bar-field">Dates in the Seed Era (S.E.) calendar</p></div>
        </div>`);
      const listing = body.querySelector('.tl-list');
      const shownTypes = new Set(categories.map(([type]) => type));

      function draw() {
        let shown = 0;
        listing.innerHTML = events.map(entry => {
          const alwaysShown = entry.type === 'now' || entry.type === 'future';
          if (!alwaysShown && !shownTypes.has(entry.type)) return '';
          shown++;
          const text = entry.type === 'now'
            ? `<b class="tl-mark">${escapeHtml(entry.text)}</b>`
            : (entry.type === 'future' ? 'Coming up: ' : '') + escapeHtml(entry.text);
          const link = entry.file ? ` <a href="#" class="xlink" data-target="${escapeHtml(entry.file)}">Open file</a>` : '';
          return `<li class="tl-item c-${entry.type}">
            <span class="tl-date">${escapeHtml(entry.date)}</span>
            <span class="tl-text">${text}${link}</span>
          </li>`;
        }).join('');
        body.querySelector('.tl-count').textContent = `${shown} events`;
      }
      body.querySelector('.tl-toolbar').addEventListener('change', event => {
        const type = event.target.dataset.type;
        if (!type) return;
        if (event.target.checked) shownTypes.add(type);
        else shownTypes.delete(type);
        draw();
      });
      body.querySelector('.tl-now').addEventListener('click', () => {
        const now = listing.querySelector('.c-now');
        if (now) now.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      wireLinks(listing);
      draw();
      return WM.open({ key: 'file:' + node.path, title: 'Timeline - The Rind War', icon: 'timeline', width: 760, height: 620, body, minWidth: 360, minHeight: 260, app: 'timeline', appTitle: 'Timeline', glow: '#ff9a84' });
    }
  };

  const Calculator = {
    open() {
      const layout = [
        ['MC', 'mc'], ['MR', 'mr'], ['MS', 'ms'], ['M+', 'm+'], ['M-', 'm-'],
        ['←', 'back'], ['CE', 'ce'], ['C', 'clear'], ['±', 'negate'], ['√', 'sqrt'],
        ['7', '7'], ['8', '8'], ['9', '9'], ['/', '/'], ['%', 'percent'],
        ['4', '4'], ['5', '5'], ['6', '6'], ['*', '*'], ['1/x', 'invert'],
        ['1', '1'], ['2', '2'], ['3', '3'], ['-', '-'], ['=', 'equals'],
        ['0', '0'], ['.', '.'], ['+', '+']
      ];
      const body = makeElement(`
        <div class="calc" tabindex="0">
          <div class="calc-screen">
            <span class="calc-memory"></span>
            <span class="calc-history"></span>
            <span class="calc-value">0</span>
          </div>
          <div class="calc-keys">
            ${layout.map(([label, key]) => `<button type="button" class="calc-key calc-${key.replace(/[^a-z0-9]/g, '') || 'op'}" data-key="${escapeHtml(key)}">${escapeHtml(label)}</button>`).join('')}
          </div>
        </div>`);
      const valueEl = body.querySelector('.calc-value');
      const historyEl = body.querySelector('.calc-history');
      const memoryEl = body.querySelector('.calc-memory');
      const symbols = { '+': '+', '-': '-', '*': '*', '/': '/' };
      let entry = '0';
      let total = null;
      let pending = null;
      let fresh = false;
      let repeat = null;
      let memory = null;
      let history = '';
      let failed = false;
      let lastCode = '';

      function format(number) {
        if (!isFinite(number)) return null;
        let text = String(parseFloat(number.toPrecision(15)));
        if (text.replace(/[-.]/g, '').length > 16 && !text.includes('e')) text = String(parseFloat(number.toPrecision(12)));
        return text;
      }

      function apply(a, op, b) {
        if (op === '+') return a + b;
        if (op === '-') return a - b;
        if (op === '*') return a * b;
        if (op === '/') return b === 0 ? NaN : a / b;
        return b;
      }

      function fail(message) {
        failed = true;
        entry = '0';
        total = null;
        pending = null;
        repeat = null;
        history = '';
        valueEl.textContent = message;
        historyEl.textContent = '';
      }

      function show() {
        if (failed) return;
        valueEl.textContent = entry;
        historyEl.textContent = history;
        memoryEl.textContent = memory === null ? '' : 'M';
        valueEl.classList.toggle('is-long', entry.length > 11);
        checkCode();
      }

      async function checkCode() {
        if (!/^\d{4}$/.test(entry)) { lastCode = ''; return; }
        if (entry === lastCode) return;
        lastCode = entry;
        const tried = entry;
        const opened = await Archive.tryCode(tried);
        if (!opened || tried !== lastCode) return;
        Explorer.refreshAll();
        msgBox({ title: 'Archive', icon: 'flag', text: '<b>Access granted.</b><br><br>Every protected folder on this drive is open.' });
      }

      function settle(result) {
        const text = format(result);
        if (text === null) { fail(pending === '/' || repeat?.op === '/' ? 'Cannot divide by zero' : 'Invalid input'); return false; }
        entry = text;
        return true;
      }

      function press(key) {
        if (failed) {
          failed = false;
          if (!/^[0-9.]$/.test(key) && key !== 'clear' && key !== 'ce') { entry = '0'; show(); return; }
          entry = '0';
          fresh = true;
        }
        if (/^[0-9]$/.test(key)) {
          if (fresh || entry === '0') { entry = key; fresh = false; }
          else if (entry.replace(/[-.]/g, '').length < 16) entry += key;
        } else if (key === '.') {
          if (fresh) { entry = '0.'; fresh = false; }
          else if (!entry.includes('.')) entry += '.';
        } else if (symbols[key]) {
          const value = Number(entry);
          if (pending && !fresh) {
            if (!settle(apply(total, pending, value))) return;
            total = Number(entry);
          } else if (!pending) {
            total = value;
          }
          pending = key;
          repeat = null;
          history = `${format(total)} ${symbols[key]}`;
          fresh = true;
        } else if (key === 'equals') {
          if (pending) {
            const value = Number(entry);
            repeat = { op: pending, value };
            if (!settle(apply(total, pending, value))) return;
          } else if (repeat) {
            if (!settle(apply(Number(entry), repeat.op, repeat.value))) return;
          }
          pending = null;
          total = null;
          history = '';
          fresh = true;
        } else if (key === 'back') {
          if (!fresh) {
            entry = entry.slice(0, -1);
            if (!entry || entry === '-') entry = '0';
          }
        } else if (key === 'ce') {
          entry = '0';
          fresh = false;
        } else if (key === 'clear') {
          entry = '0';
          total = null;
          pending = null;
          repeat = null;
          history = '';
          fresh = false;
        } else if (key === 'negate') {
          if (entry !== '0') entry = entry.startsWith('-') ? entry.slice(1) : '-' + entry;
        } else if (key === 'sqrt') {
          const value = Number(entry);
          if (value < 0) { fail('Invalid input'); return; }
          if (!settle(Math.sqrt(value))) return;
          fresh = true;
        } else if (key === 'percent') {
          if (!settle(total === null ? 0 : total * Number(entry) / 100)) return;
          fresh = true;
        } else if (key === 'invert') {
          if (Number(entry) === 0) { fail('Cannot divide by zero'); return; }
          if (!settle(1 / Number(entry))) return;
          fresh = true;
        } else if (key === 'mc') {
          memory = null;
        } else if (key === 'mr') {
          if (memory !== null) { entry = format(memory); fresh = true; }
        } else if (key === 'ms') {
          memory = Number(entry);
          fresh = true;
        } else if (key === 'm+') {
          memory = (memory || 0) + Number(entry);
          fresh = true;
        } else if (key === 'm-') {
          memory = (memory || 0) - Number(entry);
          fresh = true;
        }
        show();
      }

      body.querySelector('.calc-keys').addEventListener('click', event => {
        const button = event.target.closest('[data-key]');
        if (!button) return;
        press(button.dataset.key);
        body.focus();
      });

      const keyboard = { Enter: 'equals', '=': 'equals', Backspace: 'back', Escape: 'clear', Delete: 'ce', ',': '.', F9: 'negate', r: 'invert', '@': 'sqrt', '%': 'percent' };
      body.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const key = keyboard[event.key] || (/^[0-9.+\-*/]$/.test(event.key) ? event.key : null);
        if (!key) return;
        event.preventDefault();
        event.stopPropagation();
        const button = body.querySelector(`[data-key="${CSS.escape(key)}"]`);
        if (button) {
          button.classList.add('is-down');
          setTimeout(() => button.classList.remove('is-down'), 110);
        }
        press(key);
      });

      show();
      const win = WM.open({ key: 'app:calculator', title: 'Calculator', icon: 'calculator', width: 236, height: 318, body, noMaximize: true, noResize: true, app: 'calculator', appTitle: 'Calculator', glow: '#8fc7f4' });
      setTimeout(() => body.focus(), 30);
      return win;
    }
  };

  window.Apps = { openNode, openPath, openTarget, Explorer, Calculator, msgBox, about, askPassword, displayPath, makeElement };
})();
