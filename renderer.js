/* =========================================================
   SAKUGA STUDIO — Multi-Layer Compositor, Onion Skin & Post-FX
   ========================================================= */

(function () {
  "use strict";

  const { state, createCanvas, resolveCel } = window.SakugaState;

  let scratchCanvas = null;
  let onionCanvas = null;
  let bloomCanvas = null;
  let grainCanvas = null;

  function ensureScratch(w, h) {
    if (!scratchCanvas || scratchCanvas.width !== w || scratchCanvas.height !== h) {
      scratchCanvas = createCanvas(w, h);
    }
    if (!onionCanvas || onionCanvas.width !== w || onionCanvas.height !== h) {
      onionCanvas = createCanvas(w, h);
    }
    if (!bloomCanvas || bloomCanvas.width !== Math.round(w / 4) || bloomCanvas.height !== Math.round(h / 4)) {
      bloomCanvas = createCanvas(Math.max(1, Math.round(w / 4)), Math.max(1, Math.round(h / 4)));
    }
  }

  function ensureGrainTexture() {
    if (grainCanvas) return grainCanvas;
    grainCanvas = createCanvas(256, 256);
    const ctx = grainCanvas.getContext("2d");
    const img = ctx.createImageData(256, 256);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = 110 + Math.random() * 145;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 22;
    }
    ctx.putImageData(img, 0, 0);
    return grainCanvas;
  }

  function drawPaperBackground(ctx, w, h, paperTint) {
    if (paperTint === "alpha") {
      const size = 24;
      for (let y = 0; y < h; y += size) {
        for (let x = 0; x < w; x += size) {
          ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? "#e5e8ef" : "#cfd5e2";
          ctx.fillRect(x, y, size, size);
        }
      }
    } else if (paperTint === "warm") {
      ctx.fillStyle = "#f7f1e3";
      ctx.fillRect(0, 0, w, h);
    } else if (paperTint === "lighttable") {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, Math.max(w, h) * 0.72);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(1, "#eaf3f7");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (paperTint === "dark") {
      ctx.fillStyle = "#181a24";
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }
  }

  function getCameraTransform(frameIndex, totalFrames, fx) {
    if (!fx.enabled || fx.cameraPreset === "static" || fx.cameraAmount <= 0) {
      return { scale: 1, tx: 0, ty: 0, rot: 0 };
    }
    const t = totalFrames > 1 ? frameIndex / (totalFrames - 1) : 0;
    const ease = t * t * (3 - 2 * t);
    const amt = fx.cameraAmount / 100;

    switch (fx.cameraPreset) {
      case "push":
        return { scale: 1 + 0.18 * amt * ease, tx: 0, ty: 0, rot: 0 };
      case "pull":
        return { scale: 1 + 0.18 * amt * (1 - ease), tx: 0, ty: 0, rot: 0 };
      case "panR":
        return { scale: 1 + 0.16 * amt, tx: (0.5 - ease) * 0.12 * amt, ty: 0, rot: 0 };
      case "panL":
        return { scale: 1 + 0.16 * amt, tx: (ease - 0.5) * 0.12 * amt, ty: 0, rot: 0 };
      case "shake": {
        // Deterministic pseudo-random per frame for consistent playback/export
        const s1 = Math.sin(frameIndex * 127.1 + 11.7) * 43758.5453;
        const s2 = Math.sin(frameIndex * 269.5 + 37.3) * 43758.5453;
        const jx = (s1 - Math.floor(s1) - 0.5) * 0.045 * amt;
        const jy = (s2 - Math.floor(s2) - 0.5) * 0.045 * amt;
        const jr = (s1 - Math.floor(s1) - 0.5) * 0.025 * amt;
        return { scale: 1 + 0.07 * amt, tx: jx, ty: jy, rot: jr };
      }
      case "drift": {
        const ang = t * Math.PI * 2;
        return {
          scale: 1 + 0.06 * amt,
          tx: Math.sin(ang) * 0.018 * amt,
          ty: Math.cos(ang * 2) * 0.011 * amt,
          rot: Math.sin(ang) * 0.008 * amt
        };
      }
      default:
        return { scale: 1, tx: 0, ty: 0, rot: 0 };
    }
  }

  function tintAndDrawOnion(dstCtx, srcCanvas, tintHex, alpha) {
    const w = srcCanvas.width;
    const h = srcCanvas.height;
    const octx = onionCanvas.getContext("2d");
    octx.clearRect(0, 0, w, h);
    octx.globalCompositeOperation = "source-over";
    octx.drawImage(srcCanvas, 0, 0);
    octx.globalCompositeOperation = "source-in";
    octx.fillStyle = tintHex;
    octx.fillRect(0, 0, w, h);
    octx.globalCompositeOperation = "source-over";

    dstCtx.save();
    dstCtx.globalAlpha = alpha;
    dstCtx.drawImage(onionCanvas, 0, 0);
    dstCtx.restore();
  }

  function applyPostFx(ctx, w, h, frameIndex, fx) {
    if (!fx.enabled) return;

    // 1. Anime Halation / Bloom Glow (透過光)
    if (fx.bloom > 0) {
      const bw = bloomCanvas.width;
      const bh = bloomCanvas.height;
      const bctx = bloomCanvas.getContext("2d");
      bctx.clearRect(0, 0, bw, bh);
      bctx.filter = "blur(6px) brightness(1.12)";
      bctx.drawImage(ctx.canvas, 0, 0, bw, bh);
      bctx.filter = "none";

      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = (fx.bloom / 100) * 0.42;
      ctx.drawImage(bloomCanvas, 0, 0, w, h);
      ctx.restore();
    }

    // 2. Color Grade
    if (fx.grade === "sunset") {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "rgba(255, 130, 80, 0.14)");
      grad.addColorStop(1, "rgba(70, 35, 100, 0.16)");
      ctx.save();
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (fx.grade === "ova") {
      ctx.save();
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "rgba(252, 238, 212, 0.18)";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (fx.grade === "cyber") {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "rgba(5, 217, 232, 0.16)");
      grad.addColorStop(1, "rgba(255, 42, 109, 0.16)");
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (fx.grade === "noir") {
      ctx.save();
      ctx.globalCompositeOperation = "saturation";
      ctx.fillStyle = "#888";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 3. Subtle 35mm Film Grain
    if (fx.grain > 0) {
      const grain = ensureGrainTexture();
      const pat = ctx.createPattern(grain, "repeat");
      const ox = (frameIndex * 73) % 256;
      const oy = (frameIndex * 41) % 256;
      ctx.save();
      ctx.globalAlpha = (fx.grain / 100) * 0.55;
      ctx.translate(-ox, -oy);
      ctx.fillStyle = pat;
      ctx.fillRect(ox, oy, w, h);
      ctx.restore();
    }

    // 4. Print Halftone Overlay
    if (fx.halftoneOverlay) {
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = "#000";
      for (let y = 2; y < h; y += 8) {
        for (let x = 2; x < w; x += 8) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
      ctx.restore();
    }

    // 5. Lens Vignette
    if (fx.vignette > 0) {
      const rad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.hypot(w, h) * 0.58);
      rad.addColorStop(0, "rgba(0,0,0,0)");
      rad.addColorStop(1, `rgba(8,6,14,${(fx.vignette / 100) * 0.72})`);
      ctx.save();
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 6. Cinema Letterbox (2.39:1)
    if (fx.letterbox) {
      const targetH = w / 2.39;
      const barH = Math.max(0, (h - targetH) / 2);
      ctx.save();
      ctx.fillStyle = "#050608";
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
      ctx.restore();
    }
  }

  /**
   * Composites all visible layers at frameIndex onto targetCtx.
   * opts: { transparent, showOnion, applyFx, applyCamera }
   */
  function compositeFrame(targetCtx, frameIndex, opts = {}) {
    const { project, onion, fx } = state;
    const w = project.width;
    const h = project.height;
    ensureScratch(w, h);

    const sctx = scratchCanvas.getContext("2d");
    sctx.clearRect(0, 0, w, h);
    sctx.globalCompositeOperation = "source-over";
    sctx.globalAlpha = 1;

    if (!opts.transparent) {
      drawPaperBackground(sctx, w, h, project.paperTint);
    }

    // Onion skinning (Light Table) rendered behind active drawing layer only during editing
    const showOnion = opts.showOnion && onion.enabled && !state.isPlaying;
    const activeLayer = state.getActiveLayer();

    // Composite layers bottom-to-top
    for (const layer of project.layers) {
      if (!layer.visible) continue;

      if (showOnion && activeLayer && layer.id === activeLayer.id) {
        // Previous frames (cool blue tint)
        for (let k = onion.prevCount; k >= 1; k--) {
          const f = frameIndex - k;
          if (f < 0) continue;
          const prevRes = resolveCel(layer, f);
          const curRes = resolveCel(layer, frameIndex);
          if (prevRes && (!curRes || prevRes.sourceFrame !== curRes.sourceFrame)) {
            const a = onion.opacity * (1 - (k - 1) * 0.25);
            tintAndDrawOnion(sctx, prevRes.cel.canvas, "#2b7de9", Math.max(0.06, a));
          }
        }
        // Next frames (warm coral/vermilion tint)
        for (let k = onion.nextCount; k >= 1; k--) {
          const f = frameIndex + k;
          if (f >= project.frameCount) continue;
          const nextRes = resolveCel(layer, f);
          const curRes = resolveCel(layer, frameIndex);
          if (nextRes && (!curRes || nextRes.sourceFrame !== curRes.sourceFrame)) {
            const a = onion.opacity * (1 - (k - 1) * 0.25);
            tintAndDrawOnion(sctx, nextRes.cel.canvas, "#ef4456", Math.max(0.06, a));
          }
        }
      }

      const resolved = resolveCel(layer, frameIndex);
      if (!resolved || !resolved.cel || !resolved.cel.canvas) continue;
      sctx.save();
      sctx.globalAlpha = layer.opacity;
      sctx.globalCompositeOperation = layer.blend || "source-over";
      sctx.drawImage(resolved.cel.canvas, 0, 0);
      sctx.restore();
    }

    // Copy to targetCtx with optional camera transform + Post-FX
    targetCtx.clearRect(0, 0, w, h);
    targetCtx.save();
    if (opts.applyCamera) {
      const cam = getCameraTransform(frameIndex, project.frameCount, fx);
      targetCtx.translate(w / 2 + cam.tx * w, h / 2 + cam.ty * h);
      targetCtx.rotate(cam.rot);
      targetCtx.scale(cam.scale, cam.scale);
      targetCtx.drawImage(scratchCanvas, -w / 2, -h / 2);
    } else {
      targetCtx.drawImage(scratchCanvas, 0, 0);
    }
    targetCtx.restore();

    if (opts.applyFx) {
      applyPostFx(targetCtx, w, h, frameIndex, fx);
    }
  }

  /**
   * Renders non-destructive Anime Production Field Guides, Safe Area, Symmetry axis
   * and Camera Frame overlay on the overlayCanvas.
   */
  function drawGuidesOverlay(overlayCtx, w, h) {
    overlayCtx.clearRect(0, 0, w, h);
    if (state.isPlaying) return;

    if (state.guides) {
      overlayCtx.save();
      // Action Safe (90%)
      overlayCtx.strokeStyle = "rgba(56, 189, 248, 0.34)";
      overlayCtx.lineWidth = 1.5;
      overlayCtx.setLineDash([8, 6]);
      overlayCtx.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);

      // Title Safe (80%)
      overlayCtx.strokeStyle = "rgba(240, 72, 94, 0.24)";
      overlayCtx.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);

      // Rule of Thirds
      overlayCtx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      overlayCtx.setLineDash([4, 8]);
      overlayCtx.beginPath();
      overlayCtx.moveTo(w / 3, 0); overlayCtx.lineTo(w / 3, h);
      overlayCtx.moveTo((w * 2) / 3, 0); overlayCtx.lineTo((w * 2) / 3, h);
      overlayCtx.moveTo(0, h / 3); overlayCtx.lineTo(w, h / 3);
      overlayCtx.moveTo(0, (h * 2) / 3); overlayCtx.lineTo(w, (h * 2) / 3);
      overlayCtx.stroke();

      // Center Registration Crosshair
      overlayCtx.setLineDash([]);
      overlayCtx.strokeStyle = "rgba(240, 72, 94, 0.42)";
      overlayCtx.lineWidth = 1.2;
      overlayCtx.beginPath();
      overlayCtx.moveTo(w / 2 - 14, h / 2); overlayCtx.lineTo(w / 2 + 14, h / 2);
      overlayCtx.moveTo(w / 2, h / 2 - 14); overlayCtx.lineTo(w / 2, h / 2 + 14);
      overlayCtx.stroke();
      overlayCtx.restore();
    }

    if (state.brush.symmetry) {
      overlayCtx.save();
      overlayCtx.strokeStyle = "rgba(52, 211, 153, 0.72)";
      overlayCtx.lineWidth = 2;
      overlayCtx.setLineDash([10, 6]);
      overlayCtx.beginPath();
      overlayCtx.moveTo(w / 2, 0);
      overlayCtx.lineTo(w / 2, h);
      overlayCtx.stroke();
      overlayCtx.restore();
    }
  }

  /**
   * Builds a clean reference canvas (either active layer or all visible layers) for flood fill.
   */
  function buildFillReferenceCanvas(frameIndex, refAllLayers) {
    const w = state.project.width;
    const h = state.project.height;
    const c = createCanvas(w, h);
    const ctx = c.getContext("2d");
    if (refAllLayers) {
      for (const layer of state.project.layers) {
        if (!layer.visible) continue;
        const res = resolveCel(layer, frameIndex);
        if (res && res.cel && res.cel.canvas) {
          ctx.drawImage(res.cel.canvas, 0, 0);
        }
      }
    } else {
      const layer = state.getActiveLayer();
      const res = resolveCel(layer, frameIndex);
      if (res && res.cel && res.cel.canvas) {
        ctx.drawImage(res.cel.canvas, 0, 0);
      }
    }
    return c;
  }

  function renderMainDisplay(displayCanvas, overlayCanvas) {
    const ctx = displayCanvas.getContext("2d");
    const octx = overlayCanvas.getContext("2d");
    compositeFrame(ctx, state.currentFrame, {
      transparent: false,
      showOnion: !state.isPlaying,
      applyFx: state.fx.enabled,
      applyCamera: state.isPlaying && state.fx.enabled
    });
    drawGuidesOverlay(octx, overlayCanvas.width, overlayCanvas.height);
  }

  function renderThumbnailDataUrl(frameIndex, tw = 320, th = 180) {
    const full = createCanvas(state.project.width, state.project.height);
    compositeFrame(full.getContext("2d"), frameIndex, {
      transparent: false,
      showOnion: false,
      applyFx: state.fx.enabled,
      applyCamera: state.fx.enabled
    });
    const thumb = createCanvas(tw, th);
    thumb.getContext("2d").drawImage(full, 0, 0, tw, th);
    return thumb.toDataURL("image/jpeg", 0.86);
  }

  window.SakugaRenderer = {
    compositeFrame,
    drawGuidesOverlay,
    buildFillReferenceCanvas,
    renderMainDisplay,
    renderThumbnailDataUrl,
    getCameraTransform
  };
})();
