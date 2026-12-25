/* =========================================================
   SAKUGA STUDIO — State, Palettes, Cel Storage & Audio FX
   ========================================================= */

(function () {
  "use strict";

  const PALETTES = {
    twilight: [
      "#1b1929", "#2e294e", "#4b3f72", "#e0485e", "#ff7b6b", "#ffb86c",
      "#ffe5b4", "#fdf8f0", "#f6d1c1", "#d69f92", "#4a6fa5", "#88b0d8",
      "#364156", "#6b7b96", "#c23b56", "#7a1f3d", "#f4d35e", "#2b938d"
    ],
    ova90s: [
      "#181620", "#2f3348", "#5b6482", "#b84c59", "#e07a5f", "#f2cc8f",
      "#fbf3e4", "#f0c4b2", "#c88d7c", "#507dbc", "#8ab6d6", "#d65db1",
      "#3d405b", "#81b29a", "#f4e04d", "#e63946", "#355070", "#9e2a2b"
    ],
    ghibli: [
      "#272b28", "#475841", "#6c875f", "#9ebc7f", "#d7e3b5", "#fffcf2",
      "#e8d5b5", "#d4a373", "#a96e4c", "#4b7f9e", "#7eb2cc", "#c7e2ed",
      "#c95b48", "#e89262", "#f6d57a", "#5f5268", "#8f7e8e", "#264653"
    ],
    cyber: [
      "#0d0f1a", "#1a1f38", "#2d3561", "#ff2a6d", "#ff6b9d", "#05d9e8",
      "#7bf1ff", "#d1f7ff", "#f9f871", "#9b5de5", "#560bad", "#00f5d4",
      "#fe5f55", "#3a0ca3", "#4cc9f0", "#ffffff", "#8d99ae", "#2b2d42"
    ],
    noir: [
      "#0e0e12", "#1e1e26", "#353542", "#59596b", "#8a8a9e", "#c2c2d1",
      "#e8e8f0", "#ffffff", "#d92638", "#ff4d5a", "#8a1220", "#f2b880",
      "#c99768", "#2d4c5b", "#648394", "#a9c1cf", "#e5c158", "#12263a"
    ],
    genga: [
      "#1b1c24", "#444755", "#e13b4e", "#ff7585", "#2a7cd6", "#6bb1ff",
      "#2ba36a", "#68d39f", "#e89f24", "#f6ca63", "#8b5cf6", "#c4b5fd",
      "#a0522d", "#d4a373", "#ffffff", "#f5f1e6", "#d8e6f2", "#fbe8eb"
    ]
  };

  const LAYER_COLORS = ["#f0485e", "#38bdf8", "#34d399", "#f59e0b", "#a78bfa", "#fb7185", "#22d3ee"];

  const SE_CUES = [
    { id: "click", label: "Click", icon: "·" },
    { id: "whoosh", label: "Whoosh", icon: "≈" },
    { id: "slash", label: "Slash", icon: "⚔" },
    { id: "impact", label: "Impact", icon: "⚡" },
    { id: "sparkle", label: "Sparkle", icon: "✦" },
    { id: "powerup", label: "Power Up", icon: "▲" }
  ];

  function createCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function cloneCanvas(src) {
    const c = createCanvas(src.width, src.height);
    c.getContext("2d").drawImage(src, 0, 0);
    return c;
  }

  function hexToRgb(hex) {
    const clean = (hex || "#1b1c24").replace("#", "").trim();
    const full = clean.length === 3
      ? clean.split("").map(ch => ch + ch).join("")
      : clean.padEnd(6, "0").slice(0, 6);
    const num = parseInt(full, 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function rgbToHex(r, g, b) {
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    return (
      "#" +
      clamp(r).toString(16).padStart(2, "0") +
      clamp(g).toString(16).padStart(2, "0") +
      clamp(b).toString(16).padStart(2, "0")
    ).toUpperCase();
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }
    return { h: h * 360, s, l };
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(1, s));
    l = Math.max(0, Math.min(1, l));
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }

  function lerpHue(h1, h2, t) {
    let diff = ((h2 - h1 + 540) % 360) - 180;
    return (h1 + diff * t + 360) % 360;
  }

  /**
   * Generates an authentic anime cel-shading ramp:
   * - Highlight shifted warmer toward golden/cream
   * - 1st & 2nd shadows shifted cooler toward slate indigo/purple
   */
  function computeCelRamp(hex) {
    const { r, g, b } = hexToRgb(hex);
    const { h, s, l } = rgbToHsl(r, g, b);
    return [
      { label: "HI", jp: "ハイライト", hex: hslToHex(lerpHue(h, 48, 0.25), Math.max(0.08, s * 0.85), Math.min(0.95, l + (1 - l) * 0.42)) },
      { label: "BASE", jp: "基本色", hex: hex.toUpperCase() },
      { label: "SH1", jp: "1影", hex: hslToHex(lerpHue(h, 248, 0.22), Math.min(0.92, s * 1.08 + 0.05), Math.max(0.12, l * 0.72)) },
      { label: "SH2", jp: "2影", hex: hslToHex(lerpHue(h, 258, 0.36), Math.min(0.95, s * 1.15 + 0.08), Math.max(0.07, l * 0.46)) }
    ];
  }

  function makeLayer(name, opts = {}) {
    return {
      id: opts.id || "L_" + Math.random().toString(36).slice(2, 9),
      name: name || "Cel Layer",
      visible: opts.visible !== false,
      locked: !!opts.locked,
      opacity: typeof opts.opacity === "number" ? opts.opacity : 1,
      blend: opts.blend || "source-over",
      color: opts.color || LAYER_COLORS[Math.floor(Math.random() * LAYER_COLORS.length)],
      cels: opts.cels || {} // frameIdx string -> { type: 'key' | 'inbetween', canvas } | { type: 'blank' }
    };
  }

  /**
   * Resolves which cel drawing is exposed at frameIndex on a given layer.
   * Implements true anime exposure hold semantics (RETAS / OpenToonz / Clip Studio).
   */
  function resolveCel(layer, frameIndex) {
    if (!layer || !layer.cels) return null;
    for (let f = frameIndex; f >= 0; f--) {
      const entry = layer.cels[f];
      if (entry) {
        if (entry.type === "blank") return null;
        return { sourceFrame: f, cel: entry, isHold: f !== frameIndex };
      }
    }
    return null;
  }

  /**
   * Ensures a writable cel exists at exact frameIndex on layer.
   * If cloneHold is true, copies the currently held drawing so edits don't destroy previous frames.
   */
  function ensureEditableCel(layer, frameIndex, width, height, cloneHold = true, type = "key") {
    const existing = layer.cels[frameIndex];
    if (existing && existing.canvas) {
      return existing;
    }
    const canvas = createCanvas(width, height);
    if (cloneHold) {
      const resolved = resolveCel(layer, frameIndex);
      if (resolved && resolved.cel && resolved.cel.canvas) {
        canvas.getContext("2d").drawImage(resolved.cel.canvas, 0, 0);
      }
    }
    const cel = { type, canvas };
    layer.cels[frameIndex] = cel;
    return cel;
  }

  // Web Audio Studio Foley Synth
  class StudioAudio {
    constructor() {
      this.ctx = null;
      this.customAudio = null;
      this.customName = "";
      this.recordDest = null;
    }

    setRecordDestination(dest) {
      this.recordDest = dest || null;
    }

    _connectOut(gainNode) {
      const ctx = this.ctx;
      if (!ctx) return;
      gainNode.connect(ctx.destination);
      if (this.recordDest) {
        try { gainNode.connect(this.recordDest); } catch (_) {}
      }
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playCue(cueId) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (cueId === "click") {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.035);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        osc.connect(g);
        this._connectOut(g);
        osc.start(now); osc.stop(now + 0.045);
      } else if (cueId === "impact") {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + 0.28);
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(g);
        this._connectOut(g);
        osc.start(now); osc.stop(now + 0.31);
        this._noiseBurst(0.18, 0.2, 1200);
      } else if (cueId === "slash") {
        this._noiseBurst(0.19, 0.17, 3600, 600);
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(1900, now);
        osc.frequency.exponentialRampToValueAtTime(480, now + 0.14);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        osc.connect(g);
        this._connectOut(g);
        osc.start(now); osc.stop(now + 0.16);
      } else if (cueId === "whoosh") {
        this._noiseBurst(0.28, 0.14, 900, 260);
      } else if (cueId === "sparkle") {
        [1046, 1318, 1568, 2093].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + i * 0.045);
          g.gain.setValueAtTime(0.07, now + i * 0.045);
          g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.22);
          osc.connect(g);
          this._connectOut(g);
          osc.start(now + i * 0.045); osc.stop(now + i * 0.045 + 0.24);
        });
      } else if (cueId === "powerup") {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(110, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.38);
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(420, now);
        filter.frequency.exponentialRampToValueAtTime(2800, now + 0.35);
        g.gain.setValueAtTime(0.11, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        osc.connect(filter).connect(g);
        this._connectOut(g);
        osc.start(now); osc.stop(now + 0.44);
      }
    }

    _noiseBurst(duration, gainVal, startFreq, endFreq = 400) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * duration);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(startFreq, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(endFreq, ctx.currentTime + duration);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainVal, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      src.connect(filter).connect(g);
      this._connectOut(g);
      src.start();
    }

    loadAudioFile(file) {
      if (this.customAudio) {
        this.customAudio.pause();
        URL.revokeObjectURL(this.customAudio.src);
      }
      const url = URL.createObjectURL(file);
      this.customAudio = new Audio(url);
      this.customName = file.name;
      return this.customName;
    }

    clearCustomAudio() {
      if (this.customAudio) {
        this.customAudio.pause();
        URL.revokeObjectURL(this.customAudio.src);
      }
      this.customAudio = null;
      this.customName = "";
    }
  }

  // Centralized Studio State
  const state = {
    project: {
      title: "EP01 · Cut 01 — Rooftop Wind",
      width: 1280,
      height: 720,
      fps: 12,
      frameCount: 16,
      memo: "Opening twilight rooftop shot. Slow push-in as wind catches scarf & hair. Blink on frames 9-11.",
      paperTint: "white",
      layers: [],
      frameMemos: {}, // frameIndex -> text
      cues: {}        // frameIndex -> cueId
    },
    activeLayerId: null,
    currentFrame: 0,
    isPlaying: false,
    loop: true,
    viewMode: "studio",
    timelineMode: "timeline",

    tool: "gpen",
    color: "#1B1C24",
    secondaryColor: "#F8F5EF",
    recentColors: ["#1B1C24", "#E0485E", "#2A7CD6", "#FFB86C", "#FDF8F0", "#2E294E", "#2BA36A", "#38BDF8"],
    palettePreset: "twilight",

    brush: {
      size: 6,
      opacity: 1,
      smooth: 4,
      symmetry: false,
      fillTolerance: 28,
      fillExpand: 1,
      fillRefAll: true,
      tonePattern: "dots-med",
      speedlineStyle: "radial"
    },

    onion: {
      enabled: false,
      prevCount: 2,
      nextCount: 1,
      opacity: 0.32
    },

    guides: true,
    view: {
      zoom: 1,
      panX: 0,
      panY: 0,
      rotation: 0,
      flipH: false
    },

    fx: {
      enabled: true,
      cameraPreset: "push",
      cameraAmount: 36,
      bloom: 32,
      grain: 18,
      vignette: 34,
      grade: "sunset",
      letterbox: false,
      halftoneOverlay: false
    },

    sound: {
      click: false,
      autoFx: true
    },

    storyboard: [
      {
        id: "CUT 01",
        shotType: "MCU",
        durationSec: 1.3,
        camera: "Slow Push In",
        action: "Twilight rooftop wind sweeps heroine's hair and red scarf; gentle blink with sakura petals drifting past.",
        dialogue: "(quiet wind ambience)",
        sampleKey: "rooftop",
        thumb: null
      },
      {
        id: "CUT 02",
        shotType: "CU / ACT",
        durationSec: 1.0,
        camera: "Impact Shake",
        action: "Sudden flash-step strike! Dramatic blade arc sweeps across crimson sky with radial speed lines and impact frame.",
        dialogue: "SE: Slash + Impact!",
        sampleKey: "blade",
        thumb: null
      },
      {
        id: "CUT 03",
        shotType: "INS / HUD",
        durationSec: 1.2,
        camera: "Slow Pull Out",
        action: "Cockpit ignition sequence — visor optics flare online with hex sync grid and pressurized steam vents.",
        dialogue: "\"System green. Launch!\"",
        sampleKey: "mecha",
        thumb: null
      }
    ],

    colorRoles: [
      { name: "Hair (Main)", base: "#2E294E" },
      { name: "Skin Tone", base: "#F6D1C1" },
      { name: "Scarf Accent", base: "#E0485E" },
      { name: "Uniform Jacket", base: "#364156" },
      { name: "Eye Iris", base: "#4A6FA5" },
      { name: "Energy FX", base: "#FFB86C" }
    ],

    history: {
      undo: [],
      redo: [],
      max: 36
    },

    audio: new StudioAudio(),
    listeners: new Set(),

    getActiveLayer() {
      return this.project.layers.find(l => l.id === this.activeLayerId) || this.project.layers[this.project.layers.length - 1] || null;
    },

    pushUndo(layerId, frameIndex, prevEntry) {
      const snap = {
        layerId,
        frameIndex,
        hadEntry: !!prevEntry,
        type: prevEntry ? prevEntry.type : null,
        canvas: prevEntry && prevEntry.canvas ? cloneCanvas(prevEntry.canvas) : null
      };
      this.history.undo.push(snap);
      if (this.history.undo.length > this.history.max) {
        this.history.undo.shift();
      }
      this.history.redo.length = 0;
    },

    undo() {
      const snap = this.history.undo.pop();
      if (!snap) return false;
      const layer = this.project.layers.find(l => l.id === snap.layerId);
      if (!layer) return false;
      const current = layer.cels[snap.frameIndex];
      this.history.redo.push({
        layerId: snap.layerId,
        frameIndex: snap.frameIndex,
        hadEntry: !!current,
        type: current ? current.type : null,
        canvas: current && current.canvas ? cloneCanvas(current.canvas) : null
      });
      if (!snap.hadEntry) {
        delete layer.cels[snap.frameIndex];
      } else if (snap.type === "blank") {
        layer.cels[snap.frameIndex] = { type: "blank" };
      } else {
        layer.cels[snap.frameIndex] = { type: snap.type || "key", canvas: cloneCanvas(snap.canvas) };
      }
      return true;
    },

    redo() {
      const snap = this.history.redo.pop();
      if (!snap) return false;
      const layer = this.project.layers.find(l => l.id === snap.layerId);
      if (!layer) return false;
      const current = layer.cels[snap.frameIndex];
      this.history.undo.push({
        layerId: snap.layerId,
        frameIndex: snap.frameIndex,
        hadEntry: !!current,
        type: current ? current.type : null,
        canvas: current && current.canvas ? cloneCanvas(current.canvas) : null
      });
      if (!snap.hadEntry) {
        delete layer.cels[snap.frameIndex];
      } else if (snap.type === "blank") {
        layer.cels[snap.frameIndex] = { type: "blank" };
      } else {
        layer.cels[snap.frameIndex] = { type: snap.type || "key", canvas: cloneCanvas(snap.canvas) };
      }
      return true;
    }
  };

  window.SakugaState = {
    state,
    PALETTES,
    LAYER_COLORS,
    SE_CUES,
    createCanvas,
    cloneCanvas,
    hexToRgb,
    rgbToHex,
    computeCelRamp,
    makeLayer,
    resolveCel,
    ensureEditableCel
  };
})();
