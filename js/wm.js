(function () {
  const windowLayer = () => document.getElementById('windows');
  const taskStrip = () => document.getElementById('task-items');
  const windows = [];
  const taskGroups = new Map();
  let topZ = 20;
  let cascadeStep = 0;
  let windowList = null;

  const isSmallScreen = () => window.matchMedia('(max-width: 720px)').matches;

  function desktopSize() {
    const layer = windowLayer();
    return { width: layer.clientWidth, height: layer.clientHeight };
  }

  function groupFor(app, details = {}) {
    let group = taskGroups.get(app);
    if (group) {
      if (details.launch && !group.launch) group.launch = details.launch;
      return group;
    }
    group = {
      app,
      icon: details.icon || 'exe',
      title: details.title || '',
      launch: details.launch || null,
      glow: details.glow || '#8fc3ff',
      pinned: false,
      button: document.createElement('button')
    };
    const button = group.button;
    button.className = 'u task-btn';
    button.innerHTML = `<span class="task-icon">${Icons.get(group.icon, 32)}</span>`;
    button.style.setProperty('--glow', group.glow);
    button.addEventListener('click', () => clickGroup(group));
    button.addEventListener('pointermove', event => {
      const box = button.getBoundingClientRect();
      button.style.setProperty('--tx', (event.clientX - box.left) + 'px');
    });
    taskStrip().appendChild(button);
    taskGroups.set(app, group);
    return group;
  }

  function pin(details) {
    const group = groupFor(details.app, details);
    group.pinned = true;
    refreshTaskbar();
  }

  function windowsIn(group) {
    return windows.filter(win => win.app === group.app && !win.options.noTask);
  }

  function refreshTaskbar() {
    const current = activeWindow();
    taskGroups.forEach(group => {
      const groupWindows = windowsIn(group);
      if (!groupWindows.length && !group.pinned) {
        group.button.remove();
        taskGroups.delete(group.app);
        return;
      }
      group.button.classList.toggle('is-opened', groupWindows.length > 0);
      group.button.classList.toggle('is-stacked', groupWindows.length > 1);
      group.button.classList.toggle('is-active', !!current && groupWindows.includes(current));
      const label = groupWindows.length === 1
        ? groupWindows[0].title
        : groupWindows.length > 1 ? `${group.title} (${groupWindows.length} windows)` : group.title;
      group.button.title = label;
      group.button.setAttribute('aria-label', label);
    });
    if (windowList) hideWindowList();
  }

  function clickGroup(group) {
    const listWasOpen = windowList && windowList.group === group;
    hideWindowList();
    const groupWindows = windowsIn(group);
    if (!groupWindows.length) {
      if (group.launch) group.launch();
      return;
    }
    if (groupWindows.length === 1) {
      const win = groupWindows[0];
      if (win.minimized) { setMinimized(win, false); focus(win); }
      else if (win.el.classList.contains('active')) setMinimized(win, true);
      else focus(win);
      return;
    }
    if (!listWasOpen) showWindowList(group, groupWindows);
  }

  function showWindowList(group, groupWindows) {
    const panel = document.createElement('div');
    panel.className = 'task-popup';
    panel.setAttribute('role', 'menu');
    const heading = document.createElement('div');
    heading.className = 'task-popup-title';
    heading.textContent = group.title;
    panel.appendChild(heading);
    const menu = document.createElement('div');
    menu.className = 'task-popup-menu';
    panel.appendChild(menu);
    groupWindows.forEach(win => {
      const item = document.createElement('button');
      item.className = 'u task-popup-item' + (win.el.classList.contains('active') ? ' is-active' : '') + (win.minimized ? ' is-min' : '');
      item.setAttribute('role', 'menuitem');
      item.innerHTML = `<span class="tp-icon">${Icons.get(win.iconName, 16)}</span><span class="tp-label"></span><span class="tp-close" title="Close">&times;</span>`;
      item.querySelector('.tp-label').textContent = win.title;
      item.addEventListener('click', event => {
        if (event.target.closest('.tp-close')) { hideWindowList(); close(win); return; }
        hideWindowList();
        if (win.minimized) setMinimized(win, false);
        focus(win);
      });
      menu.appendChild(item);
    });
    document.body.appendChild(panel);
    const box = group.button.getBoundingClientRect();
    const left = Math.max(4, Math.min(window.innerWidth - panel.offsetWidth - 4, box.left + box.width / 2 - panel.offsetWidth / 2));
    panel.style.left = left + 'px';
    group.button.classList.add('popup-open');
    windowList = { panel, group };
  }

  function hideWindowList() {
    if (!windowList) return;
    windowList.panel.remove();
    windowList.group.button.classList.remove('popup-open');
    windowList = null;
  }
  document.addEventListener('pointerdown', event => {
    if (windowList && !event.target.closest('.task-popup') && !event.target.closest('.task-btn')) hideWindowList();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hideWindowList(); });

  function open(options) {
    if (options.key) {
      const existing = windows.find(win => win.key === options.key);
      if (existing) {
        if (existing.minimized) setMinimized(existing, false);
        focus(existing);
        return existing;
      }
    }

    const frame = document.createElement('div');
    frame.className = 'window glass app-window opening ' + (options.className || '');
    frame.setAttribute('aria-label', options.title || 'Window');
    frame.innerHTML = `
      <div class="title-bar">
        <div class="title-bar-text"><span class="tb-icon"></span><span class="tb-title"></span></div>
        <div class="title-bar-controls">
          ${options.noMinimize ? '' : '<button aria-label="Minimize" title="Minimize"></button>'}
          ${options.noMaximize ? '' : '<button aria-label="Maximize" title="Maximize"></button>'}
          <button aria-label="Close" title="Close"></button>
        </div>
      </div>
      <div class="window-body"></div>
      ${options.noResize ? '' : '<div class="resize-handle" aria-hidden="true"></div>'}`;

    const win = {
      key: options.key, el: frame, options,
      app: options.app || ('win:' + (options.key || Math.random().toString(36).slice(2))),
      title: '', iconName: options.icon || 'txt',
      body: frame.querySelector('.window-body'),
      titleText: frame.querySelector('.tb-title'),
      iconSlot: frame.querySelector('.tb-icon'),
      minimized: false, maximized: false, restoreTo: null,
      setTitle(text) {
        this.title = text;
        this.titleText.textContent = text;
        frame.setAttribute('aria-label', text);
        refreshTaskbar();
      },
      setIcon(name) {
        this.iconName = name;
        this.iconSlot.innerHTML = Icons.get(name, 16);
      },
      close() { close(win); },
      focus() { focus(win); }
    };

    if (options.toolbar) frame.insertBefore(options.toolbar, win.body);
    if (options.body) win.body.appendChild(options.body);
    if (options.bodyClass) win.body.classList.add(...options.bodyClass.split(' '));

    const desktop = desktopSize();
    const width = Math.min(options.width || 720, desktop.width - 20);
    const height = Math.min(options.height || 480, desktop.height - 20);
    let left, top;
    if (options.center) {
      left = (desktop.width - width) / 2;
      top = Math.max(10, (desktop.height - height) / 2.4);
    } else {
      left = 90 + (cascadeStep % 8) * 30;
      top = 24 + (cascadeStep % 8) * 26;
      if (left + width > desktop.width) left = Math.max(0, desktop.width - width - 10);
      if (top + height > desktop.height) top = Math.max(0, desktop.height - height - 10);
      cascadeStep++;
    }
    Object.assign(frame.style, { left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px' });

    windowLayer().appendChild(frame);
    windows.push(win);
    if (!options.noTask) groupFor(win.app, { icon: options.appIcon || options.icon, title: options.appTitle || options.title, glow: options.glow });
    win.setTitle(options.title || '');
    win.setIcon(options.icon || 'txt');

    wireFrame(win);
    if (isSmallScreen() && !options.noMaximize) setMaximized(win, true);
    focus(win);
    requestAnimationFrame(() => requestAnimationFrame(() => frame.classList.remove('opening')));
    return win;
  }

  function wireFrame(win) {
    const frame = win.el;
    const titleBar = frame.querySelector('.title-bar');

    frame.addEventListener('pointerdown', () => focus(win), true);

    const controlButton = label => frame.querySelector(`.title-bar-controls button[aria-label="${label}"]`);
    const minimizeButton = controlButton('Minimize');
    const maximizeButton = controlButton('Maximize');
    const closeButton = controlButton('Close');
    if (minimizeButton) minimizeButton.addEventListener('click', event => { event.stopPropagation(); setMinimized(win, true); });
    if (maximizeButton) maximizeButton.addEventListener('click', event => { event.stopPropagation(); setMaximized(win, !win.maximized); });
    closeButton.addEventListener('click', event => { event.stopPropagation(); close(win); });

    const dragHandles = [titleBar];
    if (win.options.toolbar) dragHandles.push(win.options.toolbar);
    const clickable = 'button, input, a, .ex-address, .searchbox';

    if (!win.options.noMaximize) {
      dragHandles.forEach(handle => handle.addEventListener('dblclick', event => {
        if (event.target.closest(clickable)) return;
        setMaximized(win, !win.maximized);
      }));
    }

    dragHandles.forEach(handle => handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest(clickable)) return;
      if (win.maximized && isSmallScreen()) return;
      event.preventDefault();
      let startX = event.clientX, startY = event.clientY;
      let startLeft = frame.offsetLeft, startTop = frame.offsetTop;
      let moved = false;
      handle.setPointerCapture(event.pointerId);

      const move = moveEvent => {
        const dx = moveEvent.clientX - startX, dy = moveEvent.clientY - startY;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
        if (!moved && win.maximized) {
          const grabPoint = moveEvent.clientX / frame.offsetWidth;
          setMaximized(win, false);
          startLeft = moveEvent.clientX - frame.offsetWidth * grabPoint;
          startTop = 0;
          startX = moveEvent.clientX;
          startY = moveEvent.clientY;
        }
        moved = true;
        frame.classList.add('dragging');
        const desktop = desktopSize();
        let left = startLeft + (moveEvent.clientX - startX), top = startTop + (moveEvent.clientY - startY);
        left = Math.min(Math.max(left, -frame.offsetWidth + 90), desktop.width - 90);
        top = Math.min(Math.max(top, 0), desktop.height - 32);
        frame.style.left = left + 'px';
        frame.style.top = top + 'px';
      };
      const stop = () => {
        frame.classList.remove('dragging');
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', stop);
        handle.removeEventListener('pointercancel', stop);
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', stop);
      handle.addEventListener('pointercancel', stop);
    }));

    const resizeGrip = frame.querySelector('.resize-handle');
    if (resizeGrip) {
      resizeGrip.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        const startX = event.clientX, startY = event.clientY;
        const startWidth = frame.offsetWidth, startHeight = frame.offsetHeight;
        const minWidth = win.options.minWidth || 320, minHeight = win.options.minHeight || 200;
        resizeGrip.setPointerCapture(event.pointerId);
        frame.classList.add('dragging');
        const move = moveEvent => {
          frame.style.width = Math.max(minWidth, startWidth + moveEvent.clientX - startX) + 'px';
          frame.style.height = Math.max(minHeight, startHeight + moveEvent.clientY - startY) + 'px';
          if (win.options.onResize) win.options.onResize(win);
        };
        const stop = () => {
          frame.classList.remove('dragging');
          resizeGrip.removeEventListener('pointermove', move);
          resizeGrip.removeEventListener('pointerup', stop);
          if (win.options.onResize) win.options.onResize(win);
        };
        resizeGrip.addEventListener('pointermove', move);
        resizeGrip.addEventListener('pointerup', stop);
      });
    }
  }

  function focus(win) {
    if (!win || win.minimized) return;
    windows.forEach(other => other.el.classList.toggle('active', other === win));
    win.el.style.zIndex = ++topZ;
    if (win.options.onFocus) win.options.onFocus(win);
    refreshTaskbar();
  }

  function focusTopWindow() {
    const visible = windows.filter(win => !win.minimized);
    if (!visible.length) {
      windows.forEach(win => win.el.classList.remove('active'));
      refreshTaskbar();
      return;
    }
    visible.sort((a, b) => (+b.el.style.zIndex) - (+a.el.style.zIndex));
    focus(visible[0]);
  }

  function setMinimized(win, on) {
    win.minimized = on;
    win.el.classList.toggle('minimized', on);
    if (on) {
      win.el.classList.remove('active');
      focusTopWindow();
    }
    refreshTaskbar();
  }

  function setMaximized(win, on) {
    const sizeButton = win.el.querySelector('.title-bar-controls button[aria-label="Maximize"], .title-bar-controls button[aria-label="Restore"]');
    if (on && !win.maximized) {
      win.restoreTo = { left: win.el.style.left, top: win.el.style.top, width: win.el.style.width, height: win.el.style.height };
    }
    win.maximized = on;
    win.el.classList.toggle('maximized', on);
    if (!on && win.restoreTo) Object.assign(win.el.style, win.restoreTo);
    if (sizeButton) {
      sizeButton.setAttribute('aria-label', on ? 'Restore' : 'Maximize');
      sizeButton.title = on ? 'Restore Down' : 'Maximize';
    }
    if (win.options.onResize) setTimeout(() => win.options.onResize(win), 0);
  }

  function close(win) {
    const index = windows.indexOf(win);
    if (index < 0) return;
    if (win.options.onClose && win.options.onClose(win) === false) return;
    windows.splice(index, 1);
    win.el.classList.add('closing');
    setTimeout(() => win.el.remove(), 140);
    focusTopWindow();
    refreshTaskbar();
  }

  function minimizeAll() {
    const anyShowing = windows.some(win => !win.minimized);
    if (anyShowing) {
      windows.forEach(win => {
        if (!win.minimized) { win.hiddenByShowDesktop = true; setMinimized(win, true); }
      });
    } else {
      windows.forEach(win => {
        if (win.hiddenByShowDesktop) { win.hiddenByShowDesktop = false; setMinimized(win, false); }
      });
      focusTopWindow();
    }
  }

  function activeWindow() {
    return windows.find(win => win.el.classList.contains('active')) || null;
  }

  window.addEventListener('resize', () => {
    hideWindowList();
    const desktop = desktopSize();
    windows.forEach(win => {
      if (win.maximized) return;
      if (win.el.offsetLeft > desktop.width - 90) win.el.style.left = Math.max(0, desktop.width - win.el.offsetWidth) + 'px';
      if (win.el.offsetTop > desktop.height - 32) win.el.style.top = Math.max(0, desktop.height - win.el.offsetHeight) + 'px';
    });
  });

  window.WM = {
    open, close, focus, minimizeAll, setMaximized, setMinimized, pin,
    active: activeWindow,
    list: () => windows.slice()
  };
})();
