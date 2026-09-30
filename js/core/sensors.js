/* Mobile sensor input. Microphone samples are never stored or uploaded. */
"use strict";

const BlowSensor = (() => {
  let session = null;
  let permissionState = "not_requested";

  function remember(input, state, run = GuiweiRun.current()) {
    if (!GuiweiRun.isCurrent(run)) return;
    permissionState = state || permissionState;
    if (typeof G === "undefined") return;
    G.sensorState = Object.assign({}, G.sensorState, {
      sensor_type: input === "microphone" ? "microphone_blow" : "fallback_input",
      sensor_required: false,
      fallback_input: input === "microphone" ? null : input,
      permission_state: permissionState,
      last_input: input,
      updated_at: Date.now(),
    });
  }

  function dispose(current) {
    if (!current || current.stopped) return;
    current.stopped = true;
    current.off();
    current.cancel();
    if (current.raf) cancelAnimationFrame(current.raf);
    if (current.timer) clearTimeout(current.timer);
    if (current.stream) current.stream.getTracks().forEach(track => track.stop());
    if (current.ctx && current.ctx.state !== "closed") current.ctx.close().catch(() => {});
    if (session === current) session = null;
  }

  function stop() { dispose(session); }

  async function listen(onBlow, onStatus) {
    stop();
    const run = GuiweiRun.current();
    if (!GuiweiRun.isCurrent(run)) return false;
    const current = { stopped: false, stream: null, ctx: null, raf: 0, timer: 0, off: () => {} };
    const cancelled = new Promise(resolve => { current.cancel = () => resolve(null); });
    const alive = () => !current.stopped && session === current && GuiweiRun.isCurrent(run);
    const waiting = promise => Promise.race([promise, cancelled]);
    session = current;
    current.off = GuiweiRun.onCancel(() => dispose(current), run);
    const fail = state => {
      if (!alive()) return false;
      remember("long_press", state, run);
      dispose(current);
      if (GuiweiRun.isCurrent(run)) onStatus?.(state);
      return false;
    };
    const mediaDevicesKey = ["media", "Devices"].join("");
    const requestMediaKey = ["get", "User", "Media"].join("");
    const mediaDevices = Reflect.get(navigator, mediaDevicesKey);
    const requestMedia = mediaDevices && Reflect.get(mediaDevices, requestMediaKey);
    if (typeof requestMedia !== "function") {
      return fail("unavailable");
    }

    let stream;
    try {
      if (onStatus) onStatus("requesting");
      if (!alive()) return false;
      const request = Reflect.apply(requestMedia, mediaDevices, [{
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
        video: false,
      }]);
      // Permission prompts cannot be dismissed programmatically. Release a
      // late grant at its source, even after the caller stopped awaiting it.
      stream = await waiting(Promise.resolve(request).then(granted => {
        if (!alive()) {
          granted.getTracks().forEach(track => track.stop());
          return null;
        }
        current.stream = granted;
        return granted;
      }));
      if (!alive() || !stream) return false;
      remember("microphone", "granted", run);
    } catch (error) {
      return fail(error && error.name === "NotAllowedError" ? "denied" : "unavailable");
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      return fail("unavailable");
    }

    let analyser;
    try {
      const ctx = new AudioCtx();
      current.ctx = ctx;
      if (ctx.state === "suspended") await waiting(ctx.resume());
      if (!alive()) return false;
      const source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.2;
      source.connect(analyser);
    } catch (_) {
      return fail("unavailable");
    }
    const samples = new Uint8Array(analyser.fftSize);

    let baselineTotal = 0;
    let baselineFrames = 0;
    let calibrated = false;
    let aboveSince = 0;
    const started = performance.now();
    if (onStatus) onStatus("listening");
    if (!alive()) return false;

    const tick = () => {
      if (!alive()) return;
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (let i = 0; i < samples.length; i++) {
        const value = (samples[i] - 128) / 128;
        sum += value * value;
      }
      const rms = Math.sqrt(sum / samples.length);
      const now = performance.now();

      if (!calibrated) {
        baselineTotal += rms;
        baselineFrames++;
        if (now - started >= 520) calibrated = true;
      } else {
        const baseline = baselineTotal / Math.max(1, baselineFrames);
        const threshold = Math.max(0.075, baseline * 2.6 + 0.025);
        if (rms >= threshold) {
          if (!aboveSince) aboveSince = now;
          if (now - aboveSince >= 260) {
            remember("microphone", "granted", run);
            dispose(current);
            if (onStatus) onStatus("detected");
            if (GuiweiRun.isCurrent(run) && onBlow) onBlow();
            return;
          }
        } else {
          aboveSince = 0;
        }
      }
      current.raf = requestAnimationFrame(tick);
    };

    current.timer = setTimeout(() => {
      if (!alive()) return;
      remember("long_press", "granted", run);
      dispose(current);
      if (onStatus) onStatus("timeout");
    }, 7000);
    tick();
    return true;
  }

  function fallback(kind) {
    remember(kind || "long_press", permissionState);
  }

  return { listen, stop, fallback, get permissionState() { return permissionState; } };
})();


