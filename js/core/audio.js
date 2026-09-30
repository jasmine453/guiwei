/* 《诡味》音频：仅保留指定 BGM、恐怖/摇一摇音频与电话声音。 */
"use strict";

const Aud = (() => {
  // 用户进入后播放 BGM；每次播完静默 30 秒，再开始下一轮。
  // Only the supplied MP3 tracks provide the musical bed. Existing interactive
  // effects remain available; no generated ambience, hum, breathing, or heartbeat
  // is allowed to run underneath the game.
  let ctx = null, master = null, masterFilter = null, sfxGain = null;
  let enabled = true;
  let sfxPct = 90, ambientPct = 68, lowFrequencyEnabled = true;
  // The supplied track is long enough for a run; the deliberate gap keeps it
  // from becoming a continuous wall of sound.
  const BGM_PLAYLIST = [
    "assets/audio/music/bgm-01.mp3",
  ];
  const BGM_VOLUME_SCALE = 0.62;
  const BGM_RESTART_DELAY_MS = 30_000;
  let bgmEl = null, bgmIndex = 0, bgmPlayPending = null, bgmLastError = "";
  // Keep the cooldown explicit so scene changes and ordinary clicks cannot
  // restart the track before the 30-second quiet period has elapsed.
  let bgmEnded = false;
  let bgmRestartTimer = null;
  let bgmRestartAt = 0;
  // Audio must wait for an intentional user gesture.  This prevents a page
  // load (or a restored/debug route) from starting music by itself.
  let userActivated = false;
  let focusedTrack = null, focusedTrackVolumeScale = 1;
  const FILE_SFX = {
    ring: "assets/audio/sfx/phone-ring.mp3",
    stinger: "assets/audio/sfx/horror-stinger.mp3",
    stinger2: "assets/audio/sfx/horror-stinger.mp3",
  };

  function recordBgmState(state) {
    const root = document.documentElement;
    if (!root) return;
    root.dataset.bgmState = state;
    root.dataset.bgmStateAt = String(Date.now());
    if (state === "starting") root.dataset.bgmAttemptedAt = root.dataset.bgmStateAt;
    if (state === "playing") root.dataset.bgmPlayingAt = root.dataset.bgmStateAt;
  }

  function playFile(src, level) {
    if (!userActivated || !enabled || !src) return Promise.reject(new Error("audio disabled"));
    const el = new Audio(src);
    el.preload = "auto";
    el.volume = Math.max(0, Math.min(1, level));
    return el.play().then(() => el);
  }

  function ensureBgm() {
    if (bgmEl) return bgmEl;
    bgmEl = new Audio(BGM_PLAYLIST[bgmIndex]);
    bgmEl.preload = "auto";
    bgmEl.loop = false;
    bgmEl.muted = false;
    bgmEl.defaultMuted = false;
    bgmEl.volume = Math.max(0, Math.min(1, (ambientPct / 100) * BGM_VOLUME_SCALE));
    bgmEl.addEventListener("ended", () => {
      scheduleBgmRestart();
    });
    bgmEl.addEventListener("error", () => {
      bgmLastError = bgmEl.error ? `media-${bgmEl.error.code}` : "media-error";
    });
    return bgmEl;
  }

  function cancelBgmRestart() {
    if (bgmRestartTimer !== null) {
      clearTimeout(bgmRestartTimer);
      bgmRestartTimer = null;
    }
    bgmRestartAt = 0;
    bgmEnded = false;
  }

  function scheduleBgmRestart() {
    if (bgmRestartTimer !== null) clearTimeout(bgmRestartTimer);
    bgmEnded = true;
    bgmRestartAt = Date.now() + BGM_RESTART_DELAY_MS;
    recordBgmState("cooldown");
    if (BGM_PLAYLIST.length > 1) {
      bgmIndex = (bgmIndex + 1) % BGM_PLAYLIST.length;
      bgmEl.src = BGM_PLAYLIST[bgmIndex];
      bgmEl.load();
    }
    bgmRestartTimer = setTimeout(() => {
      bgmRestartTimer = null;
      bgmRestartAt = 0;
      bgmEnded = false;
      if (bgmEl) {
        try { bgmEl.currentTime = 0; } catch (_) {}
      }
      if (document.hidden || !userActivated || focusedTrack || !enabled || ambientPct <= 0) {
        recordBgmState("paused");
        return;
      }
      void startBgm();
    }, BGM_RESTART_DELAY_MS);
  }

  function startBgm() {
    if (document.hidden || !userActivated || bgmEnded || focusedTrack || !enabled || ambientPct <= 0) return Promise.resolve(false);
    const el = ensureBgm();
    el.muted = false;
    el.volume = Math.max(0, Math.min(1, (ambientPct / 100) * BGM_VOLUME_SCALE));
    if (!el.paused) {
      bgmLastError = "";
      recordBgmState("playing");
      return Promise.resolve(true);
    }
    if (bgmPlayPending) return bgmPlayPending;
    try {
      recordBgmState("starting");
      bgmPlayPending = Promise.resolve(el.play())
        .then(() => {
          bgmLastError = "";
          const playing = !el.paused;
          recordBgmState(playing ? "playing" : "paused");
          return playing;
        })
        .catch(error => {
          bgmLastError = error && error.name ? error.name : String(error || "play-rejected");
          recordBgmState("blocked");
          return false;
        })
        .finally(() => { bgmPlayPending = null; });
      return bgmPlayPending;
    } catch (error) {
      bgmLastError = error && error.name ? error.name : String(error || "play-failed");
      return Promise.resolve(false);
    }
  }

  function restartBgm() {
    // 返回首页等明确场景需要立刻恢复音乐，不受 30 秒冷却限制。
    cancelBgmRestart();
    return startBgm();
  }

  function stopBgm({ cancelRestart = false } = {}) {
    if (cancelRestart) cancelBgmRestart();
    if (bgmEl) {
      bgmEl.pause();
      recordBgmState("paused");
    }
  }

  function startFocusedTrack() {
    if (document.hidden || !userActivated || !focusedTrack || !enabled || ambientPct <= 0) return Promise.resolve(false);
    focusedTrack.volume = Math.max(
      0,
      Math.min(1, (ambientPct / 100) * focusedTrackVolumeScale),
    );
    return Promise.resolve(focusedTrack.play())
      .then(() => !focusedTrack.paused)
      .catch(() => false);
  }

  function createTrack(src, options = {}) {
    const el = new Audio(src);
    const requestedScale = Number(options.volumeScale);
    const volumeScale = Number.isFinite(requestedScale)
      ? Math.max(0, Math.min(1, requestedScale))
      : 1;
    let ownsMusicFocus = false;
    el.preload = "auto";
    el.loop = false;

    const currentVolume = () => (
      Math.max(0, Math.min(1, (ambientPct / 100) * volumeScale))
    );

    return {
      async play() {
        if (!userActivated || !src || !enabled || ambientPct <= 0) return false;
        if (!ownsMusicFocus) {
          stopBgm();
          ownsMusicFocus = true;
          focusedTrack = el;
          focusedTrackVolumeScale = volumeScale;
        }
        el.volume = currentVolume();
        try {
          await el.play();
          return !el.paused;
        } catch (_) {
          return false;
        }
      },
      pause() {
        el.pause();
      },
      stop() {
        el.pause();
        try { el.currentTime = 0; } catch (_) {}
        if (ownsMusicFocus) {
          ownsMusicFocus = false;
          if (focusedTrack === el) {
            focusedTrack = null;
            focusedTrackVolumeScale = 1;
          }
          if (enabled && ambientPct > 0) void startBgm();
        }
      },
      get currentTime() {
        return Number(el.currentTime) || 0;
      },
    };
  }

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.85;
      masterFilter = ctx.createBiquadFilter(); masterFilter.type = "highpass"; masterFilter.frequency.value = 20;
      master.connect(masterFilter); masterFilter.connect(ctx.destination);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.9; sfxGain.connect(master);
      return true;
    } catch (e) { return false; }
  }
  function resume() {
    const hasContext = ensure();
    const bgmAttempt = focusedTrack ? startFocusedTrack() : startBgm();
    const contextAttempt = hasContext && ctx && ctx.state === "suspended"
      ? Promise.resolve(ctx.resume()).catch(() => false)
      : Promise.resolve(true);
    return Promise.all([contextAttempt, bgmAttempt]).then(([, playing]) => playing);
  }

  function activate() {
    userActivated = true;
    return resume();
  }

  function retryBgmFromGesture(event) {
    if (event && event.type === "keydown" && !["Enter", "Space", "KeyM"].includes(event.code)) return;
    if (!enabled || ambientPct <= 0) return;
    void activate();
  }

  document.addEventListener("pointerdown", retryBgmFromGesture, { capture: true, passive: true });
  document.addEventListener("touchstart", retryBgmFromGesture, { capture: true, passive: true });
  document.addEventListener("keydown", retryBgmFromGesture, { capture: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopBgm();
      focusedTrack?.pause();
    } else if (focusedTrack) {
      void startFocusedTrack();
    } else {
      void startBgm();
    }
  });
  function setEnabled(v) {
    enabled = v;
    if (master) master.gain.value = v ? 0.85 : 0;
    if (enabled) {
      if (focusedTrack) void startFocusedTrack();
      else void startBgm();
    } else {
      stopBgm({ cancelRestart: true });
      focusedTrack?.pause();
      recordBgmState("disabled");
    }
  }

  function setAmbientVol(pct) {
    ambientPct = Math.max(0, Math.min(100, Number(pct) || 0));
    if (bgmEl) bgmEl.volume = Math.max(0, Math.min(1, (ambientPct / 100) * BGM_VOLUME_SCALE));
    if (focusedTrack) {
      focusedTrack.volume = Math.max(
        0,
        Math.min(1, (ambientPct / 100) * focusedTrackVolumeScale),
      );
    }
    if (ambientPct <= 0) {
      stopBgm({ cancelRestart: true });
      focusedTrack?.pause();
    } else if (focusedTrack && enabled) {
      void startFocusedTrack();
    } else if (ctx && ctx.state === "running") void startBgm();
  }

  function getBgmState() {
    return {
      source: BGM_PLAYLIST[bgmIndex],
      playlist: BGM_PLAYLIST.slice(),
      index: bgmIndex,
      ready: !!bgmEl,
      playing: !!bgmEl && !bgmEl.paused,
      volume: bgmEl ? bgmEl.volume : Math.max(0, Math.min(1, (ambientPct / 100) * BGM_VOLUME_SCALE)),
      currentTime: bgmEl ? bgmEl.currentTime : 0,
      ended: bgmEnded,
      cooldownRemainingMs: bgmRestartAt ? Math.max(0, bgmRestartAt - Date.now()) : 0,
      error: bgmLastError,
    };
  }

  function setLowFrequencyEnabled(value) {
    lowFrequencyEnabled = value !== false;
    if (masterFilter && ctx) masterFilter.frequency.setTargetAtTime(lowFrequencyEnabled ? 20 : 120, ctx.currentTime, 0.08);
  }

  function setSfxVol(pct) {
    sfxPct = Math.max(0, Math.min(100, Number(pct) || 0));
    if (!ensure()) return;
    sfxGain.gain.value = (sfxPct / 100) * 0.95;
  }

  /* --- 噪声 buffer --- */
  let noiseBuf = null;
  function getNoise() {
    if (noiseBuf) return noiseBuf;
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  /* Scene ambience calls now only keep BGM alive; they create no sound layer. */
  function stopAmbient() {}
  function ambient() { void resume(); }

  /* --- 一次性音效 --- */
  function blip(freq, dur, gain, type = "sine", to = null) {
    if (!userActivated || !ensure() || !enabled) return; resume();
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    if (to) o.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g); g.connect(sfxGain);
    o.start(); o.stop(ctx.currentTime + dur + 0.05);
  }
  function noiseHit(dur, gain, freq = 900) {
    if (!userActivated || !ensure() || !enabled) return; resume();
    const src = ctx.createBufferSource(); src.buffer = getNoise();
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(sfxGain);
    src.start(); src.stop(ctx.currentTime + dur + 0.05);
  }

  const SFX = {
    qteOk() { blip(520, 0.16, 0.045); setTimeout(() => blip(780, 0.2, 0.035), 120); },
    qteFail() { noiseHit(0.22, 0.045, 170); },
    smellFound() { blip(660, 0.2, 0.028); },
    phoneOpen() { blip(1800, 0.07, 0.04); setTimeout(() => blip(2400, 0.06, 0.03), 70); },
    phoneBuzz() {
      for (let i = 0; i < 3; i++) setTimeout(() => noiseHit(0.12, 0.10, 140), i * 220);
    },
    ring() {
      blip(880, 0.35, 0.08, "sine"); blip(1108, 0.35, 0.06, "sine");
      setTimeout(() => { blip(880, 0.35, 0.08, "sine"); blip(1108, 0.35, 0.06, "sine"); }, 480);
    },
    // A short, breathy rising/falling laugh for the revealed slit-woman.
    // It is synthesized locally so the reveal does not reuse the blunt stinger.
    ghostLaugh() {
      blip(310, 0.18, 0.045, "triangle", 620);
      setTimeout(() => blip(510, 0.2, 0.05, "triangle", 860), 120);
      setTimeout(() => blip(720, 0.24, 0.042, "sine", 360), 260);
      setTimeout(() => noiseHit(0.22, 0.022, 780), 320);
    },
  };

  // Kept as no-op API methods because existing story/UI code calls them.
  function heartbeat() {}
  function breathing() {}

  const ALLOWED_SFX = new Set([
    "ring", "phoneOpen", "phoneBuzz", "stinger", "stinger2", "ghostLaugh", "qteOk", "qteFail", "smellFound",
  ]);

  function sfx(name) {
    if (!ALLOWED_SFX.has(name)) return;
    const src = FILE_SFX[name];
    if (src) {
      playFile(src, (sfxPct / 100) * 0.88).catch(() => { if (SFX[name]) SFX[name](); });
      return;
    }
    if (SFX[name]) SFX[name]();
  }

  function scene() {}

  /* 触觉：移动端震动兜底 */
  let vibrationEnabled = true;
  function setVibrationEnabled(value) { vibrationEnabled = value !== false; }
  function vibe(pattern) {
    const reduceMotion = document.body.classList.contains("reduce-fx")
      || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (navigator.vibrate && vibrationEnabled && !reduceMotion) {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  }

  return { ensure, resume, activate, ambient, stopAmbient, restartBgm, sfx, scene, heartbeat, breathing, createTrack, setEnabled, setAmbientVol, setSfxVol, setLowFrequencyEnabled, setVibrationEnabled, vibe, getBgmState, get enabled() { return enabled; } };
})();
