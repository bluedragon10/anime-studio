/* =========================================================
   SAKUGA STUDIO — Anime Brushes, Fill, Screentones & FX
   ========================================================= */

(function () {
  "use strict";

  const { createCanvas, hexToRgb } = window.SakugaState;

  const patternCache = new Map();

  function getScreentonePattern(ctx, style, colorHex) {
    const key = `${style}_${colorHex}`;
    if (patternCache.has(key)) return patternCache.get(key);

    const tile = createCanvas(24, 24);
    const tctx = tile.getContext("2d");
    tctx.fillStyle = colorHex;
    tctx.strokeStyle = colorHex;

    if (style === "dots-light") {
      for (let y = 3; y < 24; y += 8) {
        for (let x = 3; x < 24; x += 8) {
          const ox = ((y - 3) / 8) % 2 === 0 ? 0 : 4;
          tctx.beginPath();
          tctx.arc((x + ox) % 24, y, 1.35, 0, Math.PI * 2);
          tctx.fill();
        }
      }
    } else if (style === "dots-med") {
      for (let y = 3; y < 24; y += 8) {
        for (let x = 3; x < 24; x += 8) {
          const ox = ((y - 3) / 8) % 2 === 0 ? 0 : 4;
          tctx.beginPath();
          tctx.arc((x + ox) % 24, y, 2.15, 0, Math.PI * 2);
          tctx.fill();
        }
      }
    } else if (style === "dots-heavy") {
      for (let y = 3; y < 24; y += 6) {
        for (let x = 3; x < 24; x += 6) {
          const ox = ((y - 3) / 6) % 2 === 0 ? 0 : 3;
          tctx.beginPath();
          tctx.arc((x + ox) % 24, y, 2.1, 0, Math.PI * 2);
          tctx.fill();
        }
      }
    } else if (style === "hatch") {
      tctx.lineWidth = 1.4;
      for (let i = -24; i < 48; i += 6) {
        tctx.beginPath();
        tctx.moveTo(i, 0);
        tctx.lineTo(i + 24, 24);
        tctx.stroke();
      }
    } else if (style === "crosshatch") {
      tctx.lineWidth = 1.1;
      for (let i = -24; i < 48; i += 6) {
        tctx.beginPath();
        tctx.moveTo(i, 0);
        tctx.lineTo(i + 24, 24);
        tctx.moveTo(i + 24, 0);
        tctx.lineTo(i, 24);
        tctx.stroke();
      }
    }

    const pat = ctx.createPattern(tile, "repeat");
    patternCache.set(key, pat);
    return pat;
  }

  /**
   * Draws a single tapered ink/pencil dab segment onto target context.
   */
  function drawStrokeSegment(ctx, p0, p1, opts) {
    const { tool, color, size, opacity, pressure, width, symmetry } = opts;

    const doDraw = (ax, ay, bx, by) => {
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (tool === "eraser") {
        ctx.globalCompositeOperation = "destination-out";
        ctx.strokeStyle = "rgba(0,0,0,1)";
        ctx.lineWidth = Math.max(1, size * (0.45 + pressure * 0.7));
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      } else if (tool === "gpen") {
        // Tapered high-contrast anime ink nib
        const dist = Math.hypot(bx - ax, by - ay);
        const speedFactor = Math.max(0.45, Math.min(1.18, 1.15 - dist * 0.018));
        const w = Math.max(0.8, size * (0.35 + pressure * 0.85) * speedFactor);
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      } else if (tool === "maru") {
        // Crisp uniform fine linework pen for eyes/lashes/hair tips
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(0.7, size * 0.55 * (0.7 + pressure * 0.4));
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      } else if (tool === "pencil") {
        // Textured graphite / Col-erase Genga rough pencil
        const dist = Math.max(1, Math.hypot(bx - ax, by - ay));
        const steps = Math.ceil(dist / 2.2);
        const r = Math.max(0.8, size * 0.45 * (0.55 + pressure * 0.55));
        ctx.fillStyle = color;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = ax + (bx - ax) * t;
          const y = ay + (by - ay) * t;
          // Main textured core
          ctx.globalAlpha = opacity * (0.32 + Math.random() * 0.28);
          ctx.beginPath();
          ctx.arc(x + (Math.random() - 0.5) * r * 0.35, y + (Math.random() - 0.5) * r * 0.35, r * (0.65 + Math.random() * 0.35), 0, Math.PI * 2);
          ctx.fill();
          // Dry tooth speckles
          if (Math.random() < 0.55) {
            ctx.globalAlpha = opacity * 0.22;
            ctx.fillRect(x + (Math.random() - 0.5) * r * 1.4, y + (Math.random() - 0.5) * r * 1.4, 1.4, 1.4);
          }
        }
      } else if (tool === "marker") {
        // Flat translucent cel-shading wash marker
        ctx.strokeStyle = color;
        ctx.globalAlpha = opacity * 0.32;
        ctx.lineCap = "square";
        ctx.lineWidth = Math.max(2, size * 1.5);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      } else if (tool === "tone") {
        const pat = getScreentonePattern(ctx, opts.tonePattern || "dots-med", color);
        ctx.strokeStyle = pat;
        ctx.lineWidth = Math.max(4, size * 1.6);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }

      ctx.restore();
    };

    doDraw(p0.x, p0.y, p1.x, p1.y);
    if (symmetry) {
      doDraw(width - p0.x, p0.y, width - p1.x, p1.y);
    }
  }

  /**
   * Gap-closing anime Cel Flood Fill.
   * Uses reference canvas (either active cel or all visible layers) so painters
   * can ink on Genga and paint clean flats on a separate Paint layer!
   */
  function floodFill(targetCanvas, refCanvas, startX, startY, colorHex, tolerance = 28, expandPx = 1, alpha = 1) {
    const w = targetCanvas.width;
    const h = targetCanvas.height;
    const sx = Math.floor(startX);
    const sy = Math.floor(startY);
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return false;

    const rCtx = refCanvas.getContext("2d", { willReadFrequently: true });
    const tCtx = targetCanvas.getContext("2d", { willReadFrequently: true });
    const refData = rCtx.getImageData(0, 0, w, h).data;
    const tgtImg = tCtx.getImageData(0, 0, w, h);
    const tgtData = tgtImg.data;

    const idx0 = (sy * w + sx) * 4;
    const sr = refData[idx0], sg = refData[idx0 + 1], sb = refData[idx0 + 2], sa = refData[idx0 + 3];
    const fillRgb = hexToRgb(colorHex);
    const fillA = Math.round(alpha * 255);

    const tol = tolerance * 2.1;
    const match = (i) => {
      return (
        Math.abs(refData[i] - sr) +
        Math.abs(refData[i + 1] - sg) +
        Math.abs(refData[i + 2] - sb) +
        Math.abs(refData[i + 3] - sa)
      ) <= tol * 1.4;
    };

    const visited = new Uint8Array(w * h);
    const mask = new Uint8Array(w * h);
    const stack = [sy * w + sx];
    visited[sy * w + sx] = 1;

    while (stack.length > 0) {
      const p = stack.pop();
      const x = p % w;
      const y = (p - x) / w;
      const i4 = p * 4;
      if (!match(i4)) continue;
      mask[p] = 1;

      if (x > 0 && !visited[p - 1]) { visited[p - 1] = 1; stack.push(p - 1); }
      if (x < w - 1 && !visited[p + 1]) { visited[p + 1] = 1; stack.push(p + 1); }
      if (y > 0 && !visited[p - w]) { visited[p - w] = 1; stack.push(p - w); }
      if (y < h - 1 && !visited[p + w]) { visited[p + w] = 1; stack.push(p + w); }
    }

    // Optional anti-halo expand (1-2px) to tuck neatly under antialiased ink lines
    let writeMask = mask;
    if (expandPx > 0) {
      const exp = new Uint8Array(mask);
      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
          const p = row + x;
          if (!mask[p] && (mask[p - 1] || mask[p + 1] || mask[p - w] || mask[p + w])) {
            exp[p] = 1;
          }
        }
      }
      writeMask = exp;
    }

    const fa = fillA / 255;
    for (let p = 0; p < w * h; p++) {
      if (!writeMask[p]) continue;
      const i4 = p * 4;
      if (fa >= 0.999) {
        tgtData[i4] = fillRgb.r;
        tgtData[i4 + 1] = fillRgb.g;
        tgtData[i4 + 2] = fillRgb.b;
        tgtData[i4 + 3] = 255;
      } else {
        const da = tgtData[i4 + 3] / 255;
        const outA = fa + da * (1 - fa);
        tgtData[i4] = Math.round((fillRgb.r * fa + tgtData[i4] * da * (1 - fa)) / outA);
        tgtData[i4 + 1] = Math.round((fillRgb.g * fa + tgtData[i4 + 1] * da * (1 - fa)) / outA);
        tgtData[i4 + 2] = Math.round((fillRgb.b * fa + tgtData[i4 + 2] * da * (1 - fa)) / outA);
        tgtData[i4 + 3] = Math.round(outA * 255);
      }
    }

    tCtx.putImageData(tgtImg, 0, 0);
    return true;
  }

  /**
   * Procedural Anime Focus Lines (集中線 / Shuchu-sen), Speed Lines, and Impact Flash!
   */
  function drawSpeedLines(ctx, w, h, cx, cy, style = "radial", color = "#1b1c24") {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    if (style === "radial") {
      const count = 96;
      const maxR = Math.hypot(w, h) * 0.85;
      const innerBase = Math.min(w, h) * 0.22;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
        const rIn = innerBase + Math.random() * Math.min(w, h) * 0.16;
        const spread = 0.004 + Math.random() * 0.017;
        ctx.globalAlpha = 0.65 + Math.random() * 0.35;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
        ctx.lineTo(cx + Math.cos(ang - spread) * maxR, cy + Math.sin(ang - spread) * maxR);
        ctx.lineTo(cx + Math.cos(ang + spread) * maxR, cy + Math.sin(ang + spread) * maxR);
        ctx.closePath();
        ctx.fill();
      }
    } else if (style === "horizontal") {
      const count = 58;
      for (let i = 0; i < count; i++) {
        const y = Math.random() * h;
        const len = w * (0.25 + Math.random() * 0.72);
        const x = Math.random() < 0.5 ? Math.random() * (w - len) : 0;
        const thick = 1 + Math.random() * 4.5;
        ctx.globalAlpha = 0.45 + Math.random() * 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len * 0.5, y - thick * 0.5);
        ctx.lineTo(x + len, y);
        ctx.lineTo(x + len * 0.5, y + thick * 0.5);
        ctx.closePath();
        ctx.fill();
      }
    } else if (style === "diagonal") {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.34);
      const span = Math.hypot(w, h);
      for (let i = 0; i < 64; i++) {
        const y = (Math.random() - 0.5) * span;
        const len = span * (0.25 + Math.random() * 0.65);
        const x = (Math.random() - 0.5) * span * 0.6;
        const thick = 1.2 + Math.random() * 5;
        ctx.globalAlpha = 0.5 + Math.random() * 0.45;
        ctx.beginPath();
        ctx.moveTo(x - len / 2, y);
        ctx.lineTo(x, y - thick / 2);
        ctx.lineTo(x + len / 2, y);
        ctx.lineTo(x, y + thick / 2);
        ctx.closePath();
        ctx.fill();
      }
    } else if (style === "impact") {
      // Dramatic anime black/white starburst flash
      ctx.fillStyle = "#0b0b0f";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ffffff";
      const spikes = 34;
      const maxR = Math.hypot(w, h) * 0.85;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i / (spikes * 2)) * Math.PI * 2;
        const r = i % 2 === 0
          ? maxR * (0.55 + Math.random() * 0.45)
          : Math.min(w, h) * (0.1 + Math.random() * 0.14);
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  function drawShapePrimitive(ctx, tool, p0, p1, opts) {
    const drawOne = (x0, y0, x1, y1) => {
      ctx.save();
      ctx.strokeStyle = opts.color;
      ctx.lineWidth = Math.max(1, opts.size);
      ctx.globalAlpha = opts.opacity;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      if (tool === "line") {
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
      } else if (tool === "rect") {
        ctx.rect(x0, y0, x1 - x0, y1 - y0);
      } else if (tool === "ellipse") {
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        const rx = Math.abs(x1 - x0) / 2;
        const ry = Math.abs(y1 - y0) / 2;
        ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    };
    drawOne(p0.x, p0.y, p1.x, p1.y);
    if (opts.symmetry) {
      drawOne(opts.width - p0.x, p0.y, opts.width - p1.x, p1.y);
    }
  }

  function flipCanvasHorizontal(canvas) {
    const tmp = createCanvas(canvas.width, canvas.height);
    tmp.getContext("2d").drawImage(canvas, 0, 0);
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(tmp, 0, 0);
    ctx.restore();
  }

  window.SakugaBrushes = {
    getScreentonePattern,
    drawStrokeSegment,
    floodFill,
    drawSpeedLines,
    drawShapePrimitive,
    flipCanvasHorizontal
  };
})();
