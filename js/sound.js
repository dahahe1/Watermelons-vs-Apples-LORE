(function () {
  const root = window.ArchiveRoot || '';
  const sounds = {
    startup: root + 'assets/sounds/startup.mp3',
    logon: root + 'assets/sounds/logon.mp3',
    ding: root + 'assets/sounds/ding.mp3'
  };
  let muted = false;
  try { muted = localStorage.getItem('fw-muted') === '1'; } catch (err) {}

  Object.values(sounds).forEach(src => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = src;
  });

  function play(name, volume = 1) {
    if (muted || !sounds[name]) return;
    try {
      const audio = new Audio(sounds[name]);
      audio.volume = volume;
      const playing = audio.play();
      if (playing && playing.catch) playing.catch(() => {});
    } catch (err) {}
  }

  function setMuted(on) {
    muted = !!on;
    try { localStorage.setItem('fw-muted', muted ? '1' : '0'); } catch (err) {}
    document.dispatchEvent(new CustomEvent('fw-mute', { detail: muted }));
  }

  window.Sound = { play, setMuted, isMuted: () => muted };
})();
