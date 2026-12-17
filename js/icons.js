(function () {
  const root = window.ArchiveRoot || '';
  const iconFolder = root + 'assets/icons/';
  const images = {
    folder: ['folder.webp', 'folder-s.webp'],
    'folder-docs': ['folder-docs.webp', 'folder-s.webp'],
    'folder-pics': ['folder-pics.webp', 'folder-s.webp'],
    'folder-locked': ['folder.webp', 'folder-s.webp', 'ico-faded'],
    'folder-open-lock': ['folder-docs.webp', 'folder-s.webp'],
    txt: ['text.webp', 'text-s.webp'],
    doc: ['wordpad.webp'],
    reader: ['wordpad.webp'],
    notepad: ['notepad.webp'],
    map: ['magnifier.webp'],
    timeline: ['sticky.webp'],
    exe: ['programs.webp'],
    drive: ['disk-os.webp'],
    computer: ['computer.webp'],
    'bin-empty': ['bin.webp'],
    'bin-full': ['bin.webp'],
    lnk: ['shortcut.webp'],
    favorites: ['favorites.webp'],
    programs: ['programs.webp'],
    user: ['user.webp'],
    windows: ['windows.webp'],
    flag: ['flag.webp'],
    recorder: ['recorder.webp'],
    cmd: ['cmd.webp'],
    calculator: ['calculator.webp']
  };

  function get(name, size = 48, extraClass = '') {
    const [big, small, look] = images[name] || images.txt;
    const file = size <= 20 && small ? small : big;
    const lookClass = look ? ' ' + look : '';
    return `<img class="ico${lookClass} ${extraClass}" src="${iconFolder}${file}" width="${size}" height="${size}" alt="" draggable="false">`;
  }

  window.Icons = { get, root };
})();
