/* Sunmeadow Cup — Procedural WebAudio Synthesizer (No Files / No Network) */

SM.Audio = (function () {
  "use strict";

  var ctx = null;
  var master = null;
  var noiseBuffer = null;

  function getAudioContextCtor() {
    if (typeof window === "undefined") return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function createNoiseBuffer(audioCtx) {
    var duration = 1.6;
    var length = Math.floor(audioCtx.sampleRate * duration);
    var buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  function init() {
    try {
      if (!ctx) {
        var Ctor = getAudioContextCtor();
        if (!Ctor) return false;
        ctx = new Ctor();
        master = ctx.createGain();
        master.gain.value = 0.65;
        master.connect(ctx.destination);
        noiseBuffer = createNoiseBuffer(ctx);
      }
      if (ctx.state === "suspended" && typeof ctx.resume === "function") {
        var p = ctx.resume();
        if (p && typeof p.catch === "function") {
          p.catch(function () {});
        }
      }
      return true;
    } catch (e) {
      ctx = null;
      master = null;
      noiseBuffer = null;
      return false;
    }
  }

  function isReady() {
    return Boolean(ctx && master && ctx.state !== "closed");
  }

  function kick() {
    if (!isReady()) return;
    try {
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.08);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.55, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      osc.connect(gain);
      gain.connect(master);

      osc.start(now);
      osc.stop(now + 0.095);
    } catch (e) {}
  }

  function scheduleWhistleBlast(startTime, duration) {
    var osc = ctx.createOscillator();
    var filter = ctx.createBiquadFilter();
    var gain = ctx.createGain();

    osc.type = "square";
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(4200, startTime);

    // Two-tone trill centered around 2200 Hz.
    var toneA = 2140;
    var toneB = 2280;
    var step = 0.026;
    var toggle = false;
    for (var t = 0; t < duration; t += step) {
      osc.frequency.setValueAtTime(toggle ? toneB : toneA, startTime + t);
      toggle = !toggle;
    }

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.14, startTime + 0.012);
    gain.gain.setValueAtTime(0.13, startTime + Math.max(0.015, duration - 0.025));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.015);
  }

  function whistle(n) {
    if (!isReady()) return;
    try {
      var count = (typeof n === "number" && n >= 1) ? Math.floor(n) : 1;
      var cursor = ctx.currentTime;
      var gap = 0.075;

      for (var i = 0; i < count; i++) {
        var dur = (count > 1 && i === count - 1) ? 0.30 : 0.14;
        scheduleWhistleBlast(cursor, dur);
        cursor += dur + gap;
      }
    } catch (e) {}
  }

  function goal() {
    if (!isReady()) return;
    try {
      var now = ctx.currentTime;

      // Short celebratory referee whistle.
      scheduleWhistleBlast(now, 0.16);

      // Rising three-note arpeggio (C5 -> E5 -> G5).
      var notes = [523.25, 659.25, 783.99];
      for (var i = 0; i < notes.length; i++) {
        var t0 = now + 0.11 + i * 0.105;
        var noteDur = (i === notes.length - 1) ? 0.48 : 0.28;
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(notes[i], t0);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.28, t0 + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + noteDur);

        osc.connect(gain);
        gain.connect(master);

        osc.start(t0);
        osc.stop(t0 + noteDur + 0.02);
      }

      // Soft filtered noise swell simulating crowd roar.
      if (noiseBuffer) {
        var src = ctx.createBufferSource();
        src.buffer = noiseBuffer;

        var band = ctx.createBiquadFilter();
        band.type = "bandpass";
        band.frequency.setValueAtTime(850, now);
        band.frequency.linearRampToValueAtTime(1150, now + 0.45);
        band.frequency.linearRampToValueAtTime(700, now + 1.45);
        band.Q.setValueAtTime(0.85, now);

        var swell = ctx.createGain();
        swell.gain.setValueAtTime(0.0001, now);
        swell.gain.linearRampToValueAtTime(0.24, now + 0.32);
        swell.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

        src.connect(band);
        band.connect(swell);
        swell.connect(master);

        src.start(now);
        src.stop(now + 1.5);
      }
    } catch (e) {}
  }

  function click() {
    if (!isReady()) return;
    try {
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(540, now + 0.032);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.20, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);

      osc.connect(gain);
      gain.connect(master);

      osc.start(now);
      osc.stop(now + 0.045);
    } catch (e) {}
  }

  return {
    init: init,
    kick: kick,
    whistle: whistle,
    goal: goal,
    click: click
  };
})();
