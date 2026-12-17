(function () {
  const pick = selector => document.querySelector(selector);
  const escapeHtml = Archive.escape;
  const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
  const sound = name => { if (window.Sound) Sound.play(name); };

  const desktopIcons = [
    { label: 'Archive (C:)', icon: 'computer', path: 'C:' },
    { label: 'Recycle Bin', icon: 'bin-full', path: 'Recycle Bin' },
    { label: 'README.txt', icon: 'txt', path: 'C:/README.txt' },
    { label: 'The Rind War', icon: 'folder-docs', path: 'C:/The Rind War', shortcut: true },
    { label: 'A Short History', icon: 'doc', path: 'C:/The Rind War/The Rind War, A Short History.doc', shortcut: true },
    { label: 'World Map', icon: 'map', path: 'C:/Maps/World Map.map', shortcut: true },
    { label: 'Timeline', icon: 'timeline', path: 'C:/The Rind War/Timeline.exe', shortcut: true },
    { label: 'Arsenal', icon: 'folder', path: 'C:/Military and Technology/Arsenal', shortcut: true },
    { label: 'Calculator', icon: 'calculator', path: 'app:calculator', shortcut: true }
  ];

  function renderDesktop() {
    pick('#desktop-icons').innerHTML = desktopIcons.map(icon => `
      <li><button class="u dt-icon" data-path="${escapeHtml(icon.path)}" title="${escapeHtml(icon.label)}">
        <span class="dt-img">${Icons.get(icon.icon, 48)}${icon.shortcut ? Icons.get('lnk', 48, 'lnk-overlay') : ''}</span>
        <span class="dt-label">${escapeHtml(icon.label)}</span>
      </button></li>`).join('');
  }
  renderDesktop();

  pick('#desktop-icons').addEventListener('click', event => {
    const icon = event.target.closest('.dt-icon');
    if (!icon) return;
    if (isTouch() || event.detail === 0) Apps.openPath(icon.dataset.path);
  });
  pick('#desktop-icons').addEventListener('dblclick', event => {
    const icon = event.target.closest('.dt-icon');
    if (icon && !isTouch()) Apps.openPath(icon.dataset.path);
  });
  pick('#desktop').addEventListener('pointerdown', event => {
    const onEmptyDesktop = event.target === pick('#desktop') || event.target === pick('#desktop-icons');
    const focused = document.activeElement;
    if (onEmptyDesktop && focused && focused.closest && focused.closest('#desktop-icons')) focused.blur();
  });

  window.Desktop = { refresh: renderDesktop };

  WM.pin({ app: 'explorer', icon: 'folder', title: 'Explorer', glow: '#f5cd52', launch: () => Apps.openPath('C:') });
  WM.pin({ app: 'reader', icon: 'reader', title: 'Archive Reader', glow: '#5c9dff', launch: () => Apps.openPath('C:/The Rind War/The Rind War, A Short History.doc') });
  WM.pin({ app: 'map', icon: 'map', title: 'Map Viewer', glow: '#86d886', launch: () => Apps.openPath('C:/Maps/World Map.map') });
  WM.pin({ app: 'timeline', icon: 'timeline', title: 'Timeline', glow: '#ff9a84', launch: () => Apps.openPath('C:/The Rind War/Timeline.exe') });

  const pinnedItems = [
    { path: 'C:/The Rind War/The Rind War, A Short History.doc', label: 'The Rind War', note: 'A short history' },
    { path: 'C:/Maps/World Map.map', label: 'World Map', note: 'The known world, Thaw 1073' },
    { path: 'C:/The Rind War/Timeline.exe', label: 'Timeline', note: 'From the Vine Pact to now' },
    { path: 'C:/The Rind War/Speeches/joo_rindhaven_address.txt', label: 'The Rindhaven Address', note: 'General Joo C. Watermelon' },
    { path: 'C:/Military and Technology/Arsenal', label: 'Arsenal', note: 'Every gun in the war' },
    { path: 'app:calculator', label: 'Calculator', note: 'Accessories', icon: 'calculator' },
    { path: 'C:/README.txt', label: 'README.txt', note: 'Start here' }
  ];
  const startLinks = [
    ['C:/README.txt', 'Nell Watermelon', 'user'],
    ['C:/The Rind War', 'The Rind War'], ['C:/Nations', 'Nations'], ['C:/People', 'People'],
    ['C:/Military and Technology', 'Military and Technology'],
    ['C:/Faith and Culture', 'Faith and Culture'], ['C:/The Camps', 'The Camps'],
    ['divider'],
    ['C:', 'Computer'], ['C:/Maps', 'Maps'], ['C:/CLASSIFIED', 'CLASSIFIED'], ['Recycle Bin', 'Recycle Bin']
  ];

  const startMenu = pick('#start-menu');
  const startButton = pick('#start-btn');
  const startSearch = pick('#sm-search');
  let searchTicket = 0;
  startButton.innerHTML = '<span class="orb" aria-hidden="true"></span>';
  pick('#sm-avatar').innerHTML = `<span class="frame-pic">${Icons.get('user', 48)}</span>`;

  function pinnedHtml() {
    return pinnedItems.map(item => {
      const node = Archive.get(item.path);
      return `<li><button class="u sm-item" data-path="${escapeHtml(item.path)}">${Icons.get(item.icon || (node ? Archive.iconOf(node) : 'txt'), 32)}
        <span><b>${escapeHtml(item.label)}</b><small>${escapeHtml(item.note)}</small></span></button></li>`;
    }).join('') + `<li class="sm-sep"></li><li><button class="u sm-item sm-all" data-path="C:"><span><b>All Files</b></span><i class="sm-arrow" aria-hidden="true"></i></button></li>`;
  }

  function linksHtml() {
    return startLinks.map(([path, label, kind]) => path === 'divider'
      ? '<li class="sm-sep"></li>'
      : `<li><button class="u sm-link${kind === 'user' ? ' is-user' : ''}" data-path="${escapeHtml(path)}">${escapeHtml(label)}</button></li>`).join('') +
      `<li><button class="u sm-link" data-act="about">Help and Support</button></li>`;
  }

  function openStart() {
    searchTicket++;
    pick('#sm-pinned').innerHTML = pinnedHtml();
    pick('#sm-links').innerHTML = linksHtml();
    startSearch.value = '';
    startMenu.hidden = false;
    startButton.classList.add('open');
    setTimeout(() => { if (!isTouch()) startSearch.focus(); }, 20);
  }

  function closeStart() {
    startMenu.hidden = true;
    startButton.classList.remove('open');
  }

  startButton.addEventListener('click', event => {
    event.stopPropagation();
    if (startMenu.hidden) openStart();
    else closeStart();
  });
  document.addEventListener('pointerdown', event => {
    if (!startMenu.hidden && !event.target.closest('#start-menu') && !event.target.closest('#start-btn')) closeStart();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !startMenu.hidden) closeStart();
  });
  startMenu.addEventListener('click', event => {
    const button = event.target.closest('[data-path], [data-act]');
    if (!button || button.id === 'sm-shutdown') return;
    closeStart();
    if (button.dataset.act === 'about') Apps.about();
    else Apps.openPath(button.dataset.path);
  });

  const searchEverything = query => {
    closeStart();
    Apps.Explorer.open('C:', { query });
  };

  startSearch.addEventListener('input', async () => {
    const query = startSearch.value.trim();
    const ticket = ++searchTicket;
    if (!query) { pick('#sm-pinned').innerHTML = pinnedHtml(); return; }
    const results = (await Archive.search(query).catch(() => [])).slice(0, 8);
    if (ticket !== searchTicket || startMenu.hidden) return;
    pick('#sm-pinned').innerHTML = results.length
      ? `<li class="sm-head">Files (${results.length})</li>` + results.map(result => `<li><button class="u sm-item is-small" data-path="${escapeHtml(result.node.path)}">${Icons.get(Archive.iconOf(result.node), 16)}
          <span><b>${escapeHtml(result.node.name)}</b></span></button></li>`).join('') +
        `<li class="sm-sep"></li><li><button class="u sm-item is-small sm-more" data-search="${escapeHtml(query)}">${Icons.get('folder', 16)}<span><b>See more results</b></span></button></li>`
      : `<li class="sm-head">No items match your search.</li>`;
  });
  startSearch.addEventListener('keydown', event => {
    if (event.key === 'Enter' && startSearch.value.trim()) searchEverything(startSearch.value.trim());
  });
  pick('#sm-pinned').addEventListener('click', event => {
    const more = event.target.closest('[data-search]');
    if (!more) return;
    event.stopPropagation();
    searchEverything(more.dataset.search);
  });
  startMenu.querySelector('.sm-search button').addEventListener('click', () => {
    if (startSearch.value.trim()) searchEverything(startSearch.value.trim());
  });

  function shutDown() {
    closeStart();
    document.body.classList.add('shutting-down');
    const logon = pick('#logon');
    logon.hidden = false;
    logon.classList.add('is-busy');
    pick('#logon-status').textContent = 'Shutting down...';
    setTimeout(() => {
      logon.hidden = true;
      pick('#shutdown-screen').hidden = false;
    }, 2200);
  }
  pick('#sm-shutdown').addEventListener('click', shutDown);
  pick('#logon-off').addEventListener('click', shutDown);
  pick('#shutdown-screen').addEventListener('click', () => {
    try { sessionStorage.removeItem('fw-booted'); } catch (err) {}
    history.replaceState(null, '', location.pathname);
    location.reload();
  });

  pick('#tray-flag').innerHTML = `<img src="${Icons.root}assets/icons/action-center.webp" width="16" height="16" alt="">`;
  pick('#tray-net').innerHTML = `<img src="${Icons.root}assets/icons/network.webp" width="16" height="16" alt="">`;
  pick('#tray-vol').innerHTML = `<img src="${Icons.root}assets/icons/volume-100.webp" width="16" height="16" alt=""><i class="mute-x" aria-hidden="true"></i>`;

  pick('#tray-flag').addEventListener('click', () => {
    Apps.msgBox({
      title: 'Rindhaven', icon: 'flag',
      text: `<p><b>The siege of Rindhaven, day 83.</b></p><p>The walls are holding. The flies are grounded until the thaw. The Bush Assembly in Bilberry opens on 1 Bloom.</p><p class="mb-small">Last archive update: 28 Thaw 1073.</p>`,
      buttons: ['OK', 'Open siege file'],
      onButton: index => { if (index === 1) Apps.openTarget('The Siege of Rindhaven'); }
    });
  });
  pick('#tray-net').addEventListener('click', () => {
    Apps.msgBox({
      title: 'Rind Guard Signals', icon: 'recorder',
      text: `<p><b>Connected: South Wall teletype line</b></p><p>The cable runs under the river wall, so it stays up when the shelling starts. The line to the Gourd coast has been down since Frost.</p>`,
      buttons: ['OK', 'Read the signals'],
      onButton: index => { if (index === 1) Apps.openPath('C:/The Rind War/Field Reports'); }
    });
  });

  const volumeButton = pick('#tray-vol');
  const paintVolume = () => {
    const muted = window.Sound && Sound.isMuted();
    volumeButton.classList.toggle('is-muted', !!muted);
    volumeButton.title = muted ? 'Speakers: Muted' : 'Speakers: 100%';
  };
  volumeButton.addEventListener('click', () => {
    Sound.setMuted(!Sound.isMuted());
    paintVolume();
    sound('ding');
  });
  paintVolume();
  pick('#show-desktop').addEventListener('click', () => WM.minimizeAll());

  function updateClock() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const half = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    pick('#clock-time').textContent = `${hours}:${minutes} ${half}`;
    pick('#clock-date').textContent = '28 Thaw 1073';
    pick('#clock').title = `Seed Era: 28 Thaw 1073\nSiege of Rindhaven, day 83\n\nYour time: ${now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`;
  }
  updateClock();
  setInterval(updateClock, 15000);

  function showWelcome() {
    const balloon = document.createElement('div');
    balloon.setAttribute('role', 'tooltip');
    balloon.className = 'is-top is-left tray-balloon';
    balloon.innerHTML = `<button class="u balloon-x" aria-label="Close">&times;</button>
      <b>Welcome to the archive</b>
      <p>Double-click a file to open it. Start with <a href="#" data-open="C:/README.txt">README.txt</a>, or go straight to <a href="#" data-open="C:/The Rind War">The Rind War</a>.</p>`;
    pick('#balloon-layer').appendChild(balloon);
    const dismiss = () => {
      balloon.classList.add('fade');
      setTimeout(() => balloon.remove(), 300);
    };
    balloon.querySelector('.balloon-x').addEventListener('click', dismiss);
    balloon.addEventListener('click', event => {
      const link = event.target.closest('[data-open]');
      if (!link) return;
      event.preventDefault();
      Apps.openPath(link.dataset.open);
      dismiss();
    });
    setTimeout(dismiss, 16000);
  }

  function openFromHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    if (!raw) return false;
    let path;
    try { path = decodeURI(raw); } catch (err) { path = raw; }
    if (!Archive.get(path) && !Archive.blockerFor(path)) return false;
    Apps.openPath(path);
    return true;
  }
  window.addEventListener('hashchange', openFromHash);

  pick('#logon-pic').innerHTML = Icons.get('user', 128);
  pick('.logon-brand-icon').innerHTML = Icons.get('windows', 40);

  function afterLogon() {
    const openedSomething = openFromHash();
    let welcomed = false;
    try { welcomed = !!localStorage.getItem('fw-welcomed'); } catch (err) {}
    if (!welcomed) {
      if (!openedSomething) Apps.openPath('C:/README.txt');
      setTimeout(showWelcome, 900);
      try { localStorage.setItem('fw-welcomed', '1'); } catch (err) {}
    }
  }

  function biosText(online) {
    const driveLines = online
      ? [
          `  Primary Master   : ARCHIVE (C:)  ${Archive.totals('C:')} files`,
          `  Primary Slave    : RECYCLE BIN   ${Archive.totals('Recycle Bin')} files`,
          '  Secondary Master : CLASSIFIED    LOCKED'
        ]
      : [
          '  Primary Master   : ARCHIVE (C:)  NOT RESPONDING',
          '  Primary Slave    : RECYCLE BIN   NOT RESPONDING'
        ];
    return [
      'Rindhaven Engineering BIOS v4.07, Works No. 2',
      'Copyright (C) 1058-1073 Rindhaven Engineering. Built at the tractor works.',
      '',
      'Records Terminal RT-12, Office of Records, Rindhaven (basement)',
      '',
      'Memory Test :  65536K OK',
      '',
      'Detecting drives...',
      ...driveLines,
      '',
      online ? 'Power: Works generator 3 (the river turbine is down again)' : 'Disk error. The archive server is not answering.',
      '',
      online ? 'Press DEL to enter SETUP. Press any key to skip.' : 'Press any key to try again.'
    ];
  }

  function boot(online) {
    const bootScreen = pick('#boot');
    const logon = pick('#logon');
    let alreadyBooted = false;
    try { alreadyBooted = !!sessionStorage.getItem('fw-booted'); } catch (err) {}
    if (alreadyBooted && online) {
      bootScreen.remove();
      logon.hidden = true;
      afterLogon();
      return;
    }

    new Image().src = Icons.root + 'assets/img/logon.webp';
    new Image().src = Icons.root + 'assets/img/user-frame.webp';
    const post = pick('#post');
    const lines = biosText(online);
    const timers = [];
    let stage = 'post';
    lines.forEach((line, i) => timers.push(setTimeout(() => { post.textContent += line + '\n'; }, 90 + i * 85)));
    if (online) timers.push(setTimeout(showLogon, 90 + lines.length * 85 + 700));

    function showLogon() {
      if (stage === 'logon') return;
      stage = 'logon';
      timers.forEach(clearTimeout);
      bootScreen.classList.add('fade');
      logon.hidden = false;
      setTimeout(() => bootScreen.remove(), 500);
      setTimeout(() => { if (!isTouch()) pick('#logon-user').focus(); }, 60);
    }

    const skip = () => {
      if (!online) { location.reload(); return; }
      if (stage !== 'logon') showLogon();
    };
    bootScreen.addEventListener('click', skip);
    document.addEventListener('keydown', function onKey() {
      if (stage === 'logon') { document.removeEventListener('keydown', onKey); return; }
      skip();
    });

    pick('#logon-user').addEventListener('click', () => {
      if (logon.classList.contains('is-busy')) return;
      logon.classList.add('is-busy');
      pick('#logon-status').textContent = 'Welcome';
      try { sessionStorage.setItem('fw-booted', '1'); } catch (err) {}
      setTimeout(() => {
        sound('startup');
        logon.classList.add('fade');
        setTimeout(() => {
          logon.hidden = true;
          logon.classList.remove('fade', 'is-busy');
          afterLogon();
        }, 500);
      }, 1400);
    });
  }

  Archive.ready.then(() => boot(true), () => boot(false));
})();
