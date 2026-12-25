/* =========================================================
   SAKUGA STUDIO — Built-in Hand-Crafted Anime Sample Cuts
   Multi-layer cel animations ready to play, edit & export
   ========================================================= */

(function () {
  "use strict";

  const { state, createCanvas, makeLayer } = window.SakugaState;
  const { drawSpeedLines } = window.SakugaBrushes;

  /* ---------------- CUT 01: Rooftop Wind (屋上の風) ---------------- */
  function buildRooftopWind(w = 1280, h = 720) {
    const sx = w / 1280;
    const sy = h / 720;

    // 1. BG Twilight Sky
    const bgCanvas = createCanvas(w, h);
    {
      const ctx = bgCanvas.getContext("2d");
      ctx.scale(sx, sy);

      // Rich Makoto Shinkai / twilight anime sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, 720);
      sky.addColorStop(0, "#1d2754");
      sky.addColorStop(0.28, "#3e3c78");
      sky.addColorStop(0.55, "#a64c79");
      sky.addColorStop(0.76, "#ef836b");
      sky.addColorStop(0.92, "#ffd194");
      sky.addColorStop(1, "#fff1c7");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 1280, 720);

      // Subtle high stars
      ctx.fillStyle = "rgba(255,250,235,0.75)";
      const stars = [
        [110, 62, 1.8], [210, 118, 1.2], [320, 48, 2.1], [480, 92, 1.4],
        [610, 38, 1.6], [760, 105, 1.1], [890, 52, 2.2], [1040, 88, 1.6],
        [1180, 46, 1.9], [160, 185, 1.1], [960, 160, 1.3], [1120, 150, 1.2]
      ];
      stars.forEach(([x, y, r]) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Low radiant sun disc & atmospheric halo
      const sunX = 930, sunY = 485;
      const halo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 310);
      halo.addColorStop(0, "rgba(255, 248, 210, 0.95)");
      halo.addColorStop(0.24, "rgba(255, 198, 132, 0.55)");
      halo.addColorStop(0.6, "rgba(240, 112, 104, 0.16)");
      halo.addColorStop(1, "rgba(240, 112, 104, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, 1280, 720);

      ctx.fillStyle = "#fff8dc";
      ctx.beginPath();
      ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
      ctx.fill();

      // Dramatic painted anime cumulus cloud banks
      const drawCloudBank = (cx, cy, sc, shadeTop, shadeBot) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        ctx.fillStyle = shadeBot;
        ctx.beginPath();
        ctx.moveTo(-210, 38);
        ctx.bezierCurveTo(-185, -18, -110, -26, -78, -6);
        ctx.bezierCurveTo(-50, -58, 32, -64, 68, -18);
        ctx.bezierCurveTo(108, -42, 178, -28, 200, 16);
        ctx.bezierCurveTo(222, 18, 232, 32, 226, 38);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = shadeTop;
        ctx.beginPath();
        ctx.moveTo(-180, 16);
        ctx.bezierCurveTo(-165, -20, -104, -28, -76, -8);
        ctx.bezierCurveTo(-48, -56, 30, -62, 66, -18);
        ctx.bezierCurveTo(104, -38, 164, -24, 184, 10);
        ctx.bezierCurveTo(130, 6, 40, -14, -40, 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };

      drawCloudBank(240, 290, 1.35, "#ffd0ab", "#7e467a");
      drawCloudBank(1080, 320, 1.15, "#ffe0b8", "#8b4b75");
      drawCloudBank(690, 395, 1.25, "#ffdfc0", "#9e5578");
      drawCloudBank(180, 460, 1.0, "#ffbe9b", "#653d6d");

      // Diagonal god-ray beams
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 4; i++) {
        const g = ctx.createLinearGradient(sunX, sunY, sunX - 580 - i * 90, 0);
        g.addColorStop(0, "rgba(255,220,165,0.14)");
        g.addColorStop(1, "rgba(255,220,165,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(sunX - 18, sunY);
        ctx.lineTo(sunX + 20, sunY);
        ctx.lineTo(sunX - 420 - i * 165, 0);
        ctx.lineTo(sunX - 520 - i * 165, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. City Horizon & Rooftop Fence (slight cloud/contrail parallax across frames)
    const cityLayer = makeLayer("City & Fence (背景)", { color: "#a78bfa" });
    for (let f = 0; f < 16; f += 4) {
      const c = createCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.scale(sx, sy);

      // Subtle drifting contrail streak
      ctx.save();
      ctx.strokeStyle = "rgba(255, 240, 225, 0.36)";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(80 + f * 6, 175);
      ctx.quadraticCurveTo(460 + f * 4, 148, 860 + f * 5, 195);
      ctx.stroke();
      ctx.restore();

      // Distant city silhouette
      ctx.fillStyle = "#2c2448";
      const towers = [
        [0, 520, 75], [72, 485, 58], [126, 535, 84], [208, 498, 66], [272, 540, 90],
        [360, 468, 74], [430, 512, 95], [520, 492, 60], [578, 536, 108],
        [684, 505, 76], [758, 542, 88], [844, 498, 68], [910, 526, 74],
        [980, 465, 84], [1062, 508, 92], [1152, 480, 72], [1222, 520, 62]
      ];
      towers.forEach(([x, y, bw]) => {
        ctx.fillRect(x, y, bw, 720 - y);
      });

      // Tiny warm sunset window glints
      ctx.fillStyle = "rgba(255, 214, 148, 0.58)";
      for (let i = 0; i < 65; i++) {
        const bx = (i * 97) % 1250;
        const by = 505 + ((i * 53) % 125);
        ctx.fillRect(bx, by, 5, 3);
      }

      // Rooftop concrete parapet
      const para = ctx.createLinearGradient(0, 622, 0, 720);
      para.addColorStop(0, "#3a2e52");
      para.addColorStop(1, "#1e182e");
      ctx.fillStyle = para;
      ctx.fillRect(0, 628, 1280, 92);
      ctx.fillStyle = "#c96f7b";
      ctx.fillRect(0, 626, 1280, 4);

      // Rooftop chain-link railing posts & top bar
      ctx.strokeStyle = "#261d3a";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 512); ctx.lineTo(1280, 512);
      ctx.moveTo(0, 570); ctx.lineTo(1280, 570);
      for (let px = 70; px < 1280; px += 220) {
        ctx.moveTo(px, 506); ctx.lineTo(px, 630);
      }
      ctx.stroke();

      // Subtle diamond fence wire
      ctx.strokeStyle = "rgba(38, 29, 58, 0.38)";
      ctx.lineWidth = 1.4;
      for (let wx = -120; wx < 1400; wx += 42) {
        ctx.beginPath();
        ctx.moveTo(wx, 512); ctx.lineTo(wx + 115, 626);
        ctx.moveTo(wx + 115, 512); ctx.lineTo(wx, 626);
        ctx.stroke();
      }

      cityLayer.cels[f] = { type: "key", canvas: c };
    }

    // Helper: Draws expressive anime heroine bust on given frame index
    const drawHeroine = (paintCtx, lineCtx, phase, blinkAmount, breathY) => {
      paintCtx.save();
      lineCtx.save();
      paintCtx.scale(sx, sy);
      lineCtx.scale(sx, sy);
      paintCtx.translate(0, breathY);
      lineCtx.translate(0, breathY);

      const cx = 560;
      const headY = 305;

      // Back flowing hair mass (curved wind-swept tapered strands!)
      const sway1 = Math.sin(phase) * 26;
      const sway2 = Math.cos(phase * 1.15) * 34;
      paintCtx.fillStyle = "#272145";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 102, headY - 72);
      paintCtx.bezierCurveTo(cx - 196, headY - 8, cx - 245 - sway1 * 0.7, headY + 95, cx - 355 - sway2, headY + 215);
      paintCtx.quadraticCurveTo(cx - 260 - sway1 * 0.5, headY + 195, cx - 238 - sway1 * 0.4, headY + 265);
      paintCtx.quadraticCurveTo(cx - 178 - sway1 * 0.3, headY + 215, cx - 142, headY + 258);
      paintCtx.quadraticCurveTo(cx - 102, headY + 205, cx - 64, headY + 225);
      paintCtx.lineTo(cx + 82, headY + 188);
      paintCtx.bezierCurveTo(cx + 124, headY + 75, cx + 114, headY - 62, cx + 18, headY - 122);
      paintCtx.closePath();
      paintCtx.fill();

      // Sculpted warm twilight rim highlight tucked neatly along outer hair contour
      paintCtx.strokeStyle = "#ffa87c";
      paintCtx.lineWidth = 4.5;
      paintCtx.lineCap = "round";
      paintCtx.beginPath();
      paintCtx.moveTo(cx + 30, headY - 114);
      paintCtx.bezierCurveTo(cx + 96, headY - 68, cx + 108, headY + 14, cx + 92, headY + 96);
      paintCtx.stroke();

      // School sailor/blazer uniform torso
      paintCtx.fillStyle = "#2a3552";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 122, 725);
      paintCtx.quadraticCurveTo(cx - 118, 535, cx - 54, 488);
      paintCtx.lineTo(cx + 58, 488);
      paintCtx.quadraticCurveTo(cx + 132, 535, cx + 148, 725);
      paintCtx.closePath();
      paintCtx.fill();

      // Uniform warm rim light & cel shadow
      paintCtx.fillStyle = "#1a2238";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 122, 725);
      paintCtx.quadraticCurveTo(cx - 118, 540, cx - 54, 488);
      paintCtx.lineTo(cx - 10, 488);
      paintCtx.quadraticCurveTo(cx - 48, 600, cx - 32, 725);
      paintCtx.closePath();
      paintCtx.fill();

      paintCtx.fillStyle = "#f4efe8";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 38, 488);
      paintCtx.lineTo(cx + 42, 488);
      paintCtx.lineTo(cx + 6, 565);
      paintCtx.closePath();
      paintCtx.fill();

      // Neck & subtle shadow
      paintCtx.fillStyle = "#f8d4c4";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 24, headY + 86);
      paintCtx.lineTo(cx - 30, 505);
      paintCtx.quadraticCurveTo(cx + 4, 520, cx + 34, 502);
      paintCtx.lineTo(cx + 28, headY + 86);
      paintCtx.closePath();
      paintCtx.fill();

      paintCtx.fillStyle = "#d99d8d";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 26, headY + 90);
      paintCtx.quadraticCurveTo(cx + 4, headY + 128, cx + 28, headY + 98);
      paintCtx.lineTo(cx + 28, headY + 135);
      paintCtx.quadraticCurveTo(cx - 8, headY + 148, cx - 28, headY + 125);
      paintCtx.closePath();
      paintCtx.fill();

      // Iconic anime face silhouette (3/4 view looking toward sunset!)
      paintCtx.fillStyle = "#fde0d2";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 72, headY - 40);
      paintCtx.bezierCurveTo(cx - 78, headY + 35, cx - 54, headY + 86, cx + 10, headY + 114);
      paintCtx.bezierCurveTo(cx + 56, headY + 92, cx + 82, headY + 42, cx + 80, headY - 35);
      paintCtx.bezierCurveTo(cx + 78, headY - 105, cx - 64, headY - 110, cx - 72, headY - 40);
      paintCtx.closePath();
      paintCtx.fill();

      // Soft left-side cel shadow on cheek
      paintCtx.fillStyle = "#e8b3a2";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 72, headY - 25);
      paintCtx.bezierCurveTo(cx - 78, headY + 38, cx - 52, headY + 84, cx + 8, headY + 112);
      paintCtx.bezierCurveTo(cx - 32, headY + 72, cx - 44, headY + 28, cx - 42, headY - 32);
      paintCtx.closePath();
      paintCtx.fill();

      // Warm blush tint
      paintCtx.fillStyle = "rgba(240, 108, 122, 0.25)";
      paintCtx.beginPath();
      paintCtx.ellipse(cx - 24, headY + 48, 22, 9, 0.1, 0, Math.PI * 2);
      paintCtx.ellipse(cx + 46, headY + 44, 17, 8, -0.1, 0, Math.PI * 2);
      paintCtx.fill();

      // Subtle rim light on right jawline
      paintCtx.strokeStyle = "#fff1cf";
      paintCtx.lineWidth = 4;
      paintCtx.beginPath();
      paintCtx.moveTo(cx + 76, headY + 2);
      paintCtx.quadraticCurveTo(cx + 72, headY + 66, cx + 16, headY + 110);
      paintCtx.stroke();

      // Expressive Anime Eyes (with smooth blink animation!)
      const drawEye = (ex, ey, ew, eh, isLeft) => {
        const openH = Math.max(2, eh * (1 - blinkAmount));
        if (blinkAmount > 0.78) {
          // Graceful closed eyelash arc
          lineCtx.strokeStyle = "#191528";
          lineCtx.lineWidth = 4.5;
          lineCtx.lineCap = "round";
          lineCtx.beginPath();
          lineCtx.moveTo(ex - ew, ey + 6);
          lineCtx.quadraticCurveTo(ex, ey + 15, ex + ew, ey + 5);
          lineCtx.stroke();
          return;
        }

        // Sclera white
        paintCtx.fillStyle = "#fffdfc";
        paintCtx.beginPath();
        paintCtx.ellipse(ex, ey, ew, openH * 0.92, isLeft ? 0.08 : -0.06, 0, Math.PI * 2);
        paintCtx.fill();

        // Gradient anime iris (clipped inside eye opening)
        paintCtx.save();
        paintCtx.beginPath();
        paintCtx.ellipse(ex, ey, ew * 0.96, openH * 0.9, 0, 0, Math.PI * 2);
        paintCtx.clip();

        const irisX = ex + 4;
        const irisG = paintCtx.createLinearGradient(irisX, ey - eh, irisX, ey + eh);
        irisG.addColorStop(0, "#1d2a5c");
        irisG.addColorStop(0.45, "#4668b0");
        irisG.addColorStop(0.85, "#e0877a");
        irisG.addColorStop(1, "#ffdb9e");
        paintCtx.fillStyle = irisG;
        paintCtx.beginPath();
        paintCtx.ellipse(irisX, ey + 2, ew * 0.56, eh * 0.85, 0, 0, Math.PI * 2);
        paintCtx.fill();

        // Deep pupil
        paintCtx.fillStyle = "#171429";
        paintCtx.beginPath();
        paintCtx.ellipse(irisX + 1, ey + 3, ew * 0.25, eh * 0.42, 0, 0, Math.PI * 2);
        paintCtx.fill();

        // Glossy anime double catchlights reflecting twilight sky!
        paintCtx.fillStyle = "#ffffff";
        paintCtx.beginPath();
        paintCtx.arc(irisX - ew * 0.2, ey - eh * 0.34, 5.2, 0, Math.PI * 2);
        paintCtx.arc(irisX + ew * 0.24, ey + eh * 0.32, 2.8, 0, Math.PI * 2);
        paintCtx.fill();
        paintCtx.restore();

        // Crisp upper eyelash stroke
        lineCtx.strokeStyle = "#191528";
        lineCtx.lineWidth = 6.2;
        lineCtx.lineCap = "round";
        lineCtx.beginPath();
        lineCtx.moveTo(ex - ew * 1.08, ey - openH * 0.12);
        lineCtx.quadraticCurveTo(ex, ey - openH * 1.28, ex + ew * 1.06, ey - openH * 0.16);
        lineCtx.stroke();

        // Winged flick
        lineCtx.lineWidth = 3;
        lineCtx.beginPath();
        lineCtx.moveTo(ex + (isLeft ? -ew * 0.95 : ew * 0.95), ey - openH * 0.15);
        lineCtx.lineTo(ex + (isLeft ? -ew * 1.25 : ew * 1.22), ey - openH * 0.45);
        lineCtx.stroke();

        // Lower delicate lid line
        lineCtx.lineWidth = 1.8;
        lineCtx.strokeStyle = "rgba(40, 26, 48, 0.55)";
        lineCtx.beginPath();
        lineCtx.moveTo(ex - ew * 0.55, ey + openH * 0.85);
        lineCtx.quadraticCurveTo(ex, ey + openH * 1.02, ex + ew * 0.55, ey + openH * 0.8);
        lineCtx.stroke();
      };

      drawEye(cx - 22, headY + 12, 26, 22, true);
      drawEye(cx + 46, headY + 10, 21, 21, false);

      // Eyebrows
      lineCtx.strokeStyle = "#261f3d";
      lineCtx.lineWidth = 3.2;
      lineCtx.lineCap = "round";
      lineCtx.beginPath();
      lineCtx.moveTo(cx - 48, headY - 26 + blinkAmount * 6);
      lineCtx.quadraticCurveTo(cx - 20, headY - 34 + blinkAmount * 6, cx + 4, headY - 23 + blinkAmount * 5);
      lineCtx.moveTo(cx + 28, headY - 23 + blinkAmount * 5);
      lineCtx.quadraticCurveTo(cx + 48, headY - 32 + blinkAmount * 6, cx + 68, headY - 24 + blinkAmount * 6);
      lineCtx.stroke();

      // Delicate anime nose & slight wind-swept smile
      lineCtx.fillStyle = "#c98b7c";
      lineCtx.beginPath();
      lineCtx.moveTo(cx + 22, headY + 42);
      lineCtx.lineTo(cx + 27, headY + 50);
      lineCtx.lineTo(cx + 21, headY + 52);
      lineCtx.closePath();
      lineCtx.fill();

      lineCtx.strokeStyle = "#6e3d49";
      lineCtx.lineWidth = 2.6;
      lineCtx.beginPath();
      lineCtx.moveTo(cx + 4, headY + 72);
      lineCtx.quadraticCurveTo(cx + 20, headY + 79, cx + 34, headY + 70);
      lineCtx.stroke();

      // Front wind-swept bangs & hair strands (drawn over forehead)
      const bangSway = Math.sin(phase - 0.5) * 14;
      paintCtx.fillStyle = "#352d5c";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 98, headY - 20);
      paintCtx.bezierCurveTo(cx - 92, headY - 125, cx + 10, headY - 152, cx + 82, headY - 90);
      paintCtx.bezierCurveTo(cx + 106, headY - 58, cx + 106, headY - 2, cx + 88, headY + 25);
      // Side swept fringe tufts
      paintCtx.quadraticCurveTo(cx + 68, headY - 42, cx + 52, headY - 24);
      paintCtx.quadraticCurveTo(cx + 38, headY - 58, cx + 18, headY - 10 + bangSway * 0.35);
      paintCtx.quadraticCurveTo(cx + 8, headY - 54, cx - 18, headY - 22 + bangSway * 0.45);
      paintCtx.quadraticCurveTo(cx - 28, headY - 62, cx - 64, headY + 28 + bangSway * 0.8);
      paintCtx.quadraticCurveTo(cx - 88, headY + 85, cx - 118 - sway1 * 0.6, headY + 135);
      paintCtx.quadraticCurveTo(cx - 106, headY + 45, cx - 98, headY - 20);
      paintCtx.closePath();
      paintCtx.fill();

      // Glossy anime hair halo ribbon highlight (天使の輪)
      paintCtx.strokeStyle = "rgba(255, 206, 178, 0.72)";
      paintCtx.lineWidth = 7;
      paintCtx.lineCap = "round";
      paintCtx.beginPath();
      paintCtx.moveTo(cx - 56, headY - 72);
      paintCtx.quadraticCurveTo(cx - 12, headY - 88, cx + 28, headY - 76);
      paintCtx.moveTo(cx + 42, headY - 68);
      paintCtx.quadraticCurveTo(cx + 62, headY - 58, cx + 72, headY - 42);
      paintCtx.stroke();

      // Clean sumi ink master outlines on separate Line layer
      lineCtx.strokeStyle = "#191528";
      lineCtx.lineWidth = 3.2;
      lineCtx.lineCap = "round";
      lineCtx.lineJoin = "round";

      // Face contour line
      lineCtx.beginPath();
      lineCtx.moveTo(cx - 72, headY - 20);
      lineCtx.bezierCurveTo(cx - 76, headY + 35, cx - 54, headY + 86, cx + 10, headY + 114);
      lineCtx.bezierCurveTo(cx + 56, headY + 92, cx + 82, headY + 42, cx + 80, headY - 32);
      lineCtx.stroke();

      // Uniform collar & shoulders outline
      lineCtx.beginPath();
      lineCtx.moveTo(cx - 122, 725);
      lineCtx.quadraticCurveTo(cx - 118, 535, cx - 54, 488);
      lineCtx.lineTo(cx - 28, 488);
      lineCtx.moveTo(cx + 28, 488);
      lineCtx.lineTo(cx + 58, 488);
      lineCtx.quadraticCurveTo(cx + 132, 535, cx + 148, 725);
      lineCtx.stroke();

      // Hair outer lineart
      lineCtx.lineWidth = 3.4;
      lineCtx.beginPath();
      lineCtx.moveTo(cx - 102, headY - 72);
      lineCtx.bezierCurveTo(cx - 196, headY - 8, cx - 245 - sway1 * 0.7, headY + 95, cx - 355 - sway2, headY + 215);
      lineCtx.moveTo(cx - 98, headY - 20);
      lineCtx.bezierCurveTo(cx - 92, headY - 125, cx + 10, headY - 152, cx + 82, headY - 90);
      lineCtx.bezierCurveTo(cx + 106, headY - 58, cx + 106, headY - 2, cx + 88, headY + 25);
      lineCtx.stroke();

      paintCtx.restore();
      lineCtx.restore();
    };

    const paintLayer = makeLayer("A · Heroine Paint (仕上)", { color: "#34d399" });
    const lineLayer = makeLayer("A · Heroine Line (原画)", { color: "#f0485e" });
    const scarfLayer = makeLayer("B · Scarf Flow (動画)", { color: "#f59e0b" });
    const petalsLayer = makeLayer("C · Sakura Petals (FX)", { color: "#fb7185" });

    // Animate on 2s (8 keys across 16 frames!)
    for (let f = 0; f < 16; f += 2) {
      const phase = (f / 16) * Math.PI * 2;
      const blink = f === 8 ? 0.96 : (f === 6 || f === 10 ? 0.38 : 0);
      const breath = Math.sin(phase) * 4;

      const pc = createCanvas(w, h);
      const lc = createCanvas(w, h);
      drawHeroine(pc.getContext("2d"), lc.getContext("2d"), phase, blink, breath);
      paintLayer.cels[f] = { type: f === 0 || f === 8 ? "key" : "inbetween", canvas: pc };
      lineLayer.cels[f] = { type: f === 0 || f === 8 ? "key" : "inbetween", canvas: lc };

      // Dynamic wind-swept red scarf streaming gracefully left!
      const sc = createCanvas(w, h);
      {
        const ctx = sc.getContext("2d");
        ctx.scale(sx, sy);
        ctx.translate(0, breath);
        const w1 = Math.sin(phase) * 28;
        const w2 = Math.cos(phase + 0.8) * 36;
        const w3 = Math.sin(phase + 1.6) * 42;

        // Trailing main tail
        const drawTail = (oy, thick, fill, stroke) => {
          ctx.fillStyle = fill;
          ctx.strokeStyle = stroke;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(525, 495 + oy);
          ctx.bezierCurveTo(380, 488 + oy + w1, 235, 468 + oy + w2, 85, 490 + oy + w3);
          ctx.lineTo(106, 540 + oy + w3 + thick);
          ctx.bezierCurveTo(255, 520 + oy + w2 + thick, 405, 558 + oy + w1 * 0.8, 535, 548 + oy);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        };

        drawTail(8, 22, "#9e1c36", "#1d1024");
        drawTail(0, 14, "#e03a52", "#1d1024");

        // Warm rim edge on top of scarf
        ctx.strokeStyle = "#ffaa96";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(518, 498);
        ctx.bezierCurveTo(378, 492 + w1, 236, 472 + w2, 94, 493 + w3);
        ctx.stroke();

        // Cozy wrap around neck
        ctx.fillStyle = "#e03a52";
        ctx.strokeStyle = "#1d1024";
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(506, 466);
        ctx.quadraticCurveTo(562, 484, 622, 466);
        ctx.quadraticCurveTo(638, 502, 620, 528);
        ctx.quadraticCurveTo(562, 548, 500, 524);
        ctx.quadraticCurveTo(492, 496, 506, 466);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Scarf cel fold shadow
        ctx.fillStyle = "#9e1c36";
        ctx.beginPath();
        ctx.moveTo(504, 506);
        ctx.quadraticCurveTo(562, 524, 622, 502);
        ctx.lineTo(618, 526);
        ctx.quadraticCurveTo(562, 545, 500, 522);
        ctx.closePath();
        ctx.fill();
      }
      scarfLayer.cels[f] = { type: f === 0 || f === 8 ? "key" : "inbetween", canvas: sc };
    }

    // Drifting sakura petals on 1s/2s
    for (let f = 0; f < 16; f++) {
      const c = createCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.scale(sx, sy);
      const t = f / 16;
      const petals = [
        [1180, 140, 1.3], [960, 80, 0.9], [740, 260, 1.1],
        [440, 120, 0.85], [1080, 420, 1.4], [620, 520, 0.95],
        [1240, 580, 1.2], [860, 620, 1.0], [320, 340, 1.1]
      ];
      petals.forEach(([px0, py0, sc], i) => {
        const px = ((px0 - (t * 980 + i * 130)) % 1420 + 1420) % 1420 - 80;
        const py = ((py0 + t * 240 + Math.sin(t * Math.PI * 2 + i) * 32) % 760 + 760) % 760 - 20;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(t * Math.PI * 2 + i * 1.4);
        ctx.scale(sc, sc * (0.6 + 0.4 * Math.sin(t * Math.PI * 4 + i)));
        ctx.fillStyle = i % 2 === 0 ? "#ffd6e0" : "#ffeff4";
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      petalsLayer.cels[f] = { type: f % 4 === 0 ? "key" : "inbetween", canvas: c };
    }

    const bgLayer = makeLayer("BG · Twilight Sky", { color: "#38bdf8", locked: true });
    bgLayer.cels[0] = { type: "key", canvas: bgCanvas };

    return {
      title: "EP01 · Cut 01 — Rooftop Wind",
      width: w,
      height: h,
      fps: 12,
      frameCount: 16,
      paperTint: "dark",
      memo: "Opening twilight rooftop shot. Slow push-in as wind catches scarf & hair. Blink on frames 07-11.",
      layers: [bgLayer, cityLayer, paintLayer, lineLayer, scarfLayer, petalsLayer],
      frameMemos: {
        0: "KEY 1 — Wind settle",
        6: "Blink ease-in",
        8: "KEY 2 — Full blink / peak sway",
        10: "Blink open"
      },
      cues: { 0: "whoosh", 8: "sparkle" },
      fx: { enabled: true, cameraPreset: "push", cameraAmount: 36, bloom: 34, grain: 16, vignette: 32, grade: "sunset", letterbox: false, halftoneOverlay: false }
    };
  }

  /* ---------------- CUT 02: Blade Flash (一閃) ---------------- */
  function buildBladeFlash(w = 1280, h = 720) {
    const sx = w / 1280;
    const sy = h / 720;

    const bgLayer = makeLayer("BG · Crimson Sky", { color: "#f59e0b", locked: true });
    {
      const c = createCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.scale(sx, sy);
      const g = ctx.createLinearGradient(0, 0, 1280, 720);
      g.addColorStop(0, "#1c0f24");
      g.addColorStop(0.45, "#591533");
      g.addColorStop(0.85, "#c92b48");
      g.addColorStop(1, "#ff7b54");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1280, 720);
      // Giant blood moon
      ctx.fillStyle = "#ffe5d9";
      ctx.beginPath();
      ctx.arc(980, 210, 108, 0, Math.PI * 2);
      ctx.fill();
      bgLayer.cels[0] = { type: "key", canvas: c };
    }

    const focusLayer = makeLayer("BG · Focus Lines (集中線)", { color: "#38bdf8", opacity: 0.72 });
    const slashLayer = makeLayer("A · Blade Arc (エフェクト)", { color: "#f0485e" });
    const figLayer = makeLayer("B · Fighter (シルエット)", { color: "#a78bfa" });

    for (let f = 0; f < 12; f++) {
      // Speedlines ramp up and peak at strike
      const flc = createCanvas(w, h);
      const fctx = flc.getContext("2d");
      if (f === 4) {
        // Authentic black & white anime IMPACT FRAME!
        drawSpeedLines(fctx, w, h, w * 0.56, h * 0.48, "impact", "#ffffff");
      } else if (f >= 3 && f <= 9) {
        drawSpeedLines(fctx, w, h, w * 0.54, h * 0.5, f % 2 === 0 ? "radial" : "diagonal", f === 5 ? "#fff4dc" : "#180a1d");
      }
      focusLayer.cels[f] = { type: f === 4 || f === 5 ? "key" : "inbetween", canvas: flc };

      // Dynamic samurai/ronin silhouette: crouch anticipation -> dash lunge -> follow-through
      const fc = createCanvas(w, h);
      {
        const ctx = fc.getContext("2d");
        ctx.scale(sx, sy);
        const ink = f === 4 ? "#000000" : "#120c1c";
        ctx.fillStyle = ink;
        ctx.strokeStyle = ink;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        const isStrike = f >= 4;
        const px = isStrike ? (f === 4 ? 560 : 770 + (f - 5) * 14) : (350 - f * 12);
        const py = isStrike ? 430 : (458 + f * 5);

        // Wide billowing cloak/haori tails streaming behind
        ctx.beginPath();
        ctx.moveTo(px - 10, py - 58);
        ctx.quadraticCurveTo(px - (isStrike ? 195 : 120), py - 38 + Math.sin(f) * 12, px - (isStrike ? 310 : 195), py + 24);
        ctx.quadraticCurveTo(px - (isStrike ? 210 : 135), py + 58, px - (isStrike ? 265 : 155), py + 112);
        ctx.quadraticCurveTo(px - 110, py + 95, px - 24, py + 128);
        ctx.lineTo(px + 28, py + 92);
        ctx.lineTo(px + 42, py - 36);
        ctx.closePath();
        ctx.fill();

        // Wide grounded legs (hakama silhouette)
        ctx.beginPath();
        ctx.moveTo(px - 18, py + 58);
        ctx.lineTo(px - (isStrike ? 128 : 84), py + 195);
        ctx.lineTo(px - (isStrike ? 70 : 38), py + 195);
        ctx.lineTo(px + 6, py + 98);
        ctx.lineTo(px + (isStrike ? 92 : 66), py + 195);
        ctx.lineTo(px + (isStrike ? 146 : 112), py + 195);
        ctx.lineTo(px + 34, py + 54);
        ctx.closePath();
        ctx.fill();

        // Head & flowing windswept ponytail
        ctx.beginPath();
        ctx.arc(px + (isStrike ? 22 : 12), py - 84, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(px + (isStrike ? -2 : -10), py - 92);
        ctx.quadraticCurveTo(px - (isStrike ? 105 : 75), py - 112, px - (isStrike ? 158 : 112), py - 70);
        ctx.quadraticCurveTo(px - (isStrike ? 92 : 62), py - 78, px + (isStrike ? 2 : -6), py - 78);
        ctx.closePath();
        ctx.fill();

        // Katana held low (anticipation) or extended back (follow-through)
        ctx.lineWidth = 7;
        ctx.beginPath();
        if (!isStrike) {
          ctx.moveTo(px + 26, py + 18);
          ctx.lineTo(px - 165, py + 68);
        } else {
          ctx.moveTo(px + 54, py - 16);
          ctx.lineTo(px + 295, py - 92);
        }
        ctx.stroke();

        // Crimson visor / eye glint trail
        if (f >= 2 && f <= 10) {
          ctx.fillStyle = "#ff4d6d";
          ctx.beginPath();
          ctx.moveTo(px + (isStrike ? 28 : 16), py - 88);
          ctx.lineTo(px + (isStrike ? 116 : 86), py - 104);
          ctx.lineTo(px + (isStrike ? 32 : 20), py - 80);
          ctx.closePath();
          ctx.fill();
        }
      }
      figLayer.cels[f] = { type: f === 0 || f === 4 || f === 6 ? "key" : "inbetween", canvas: fc };

      // Sweeping glowing energy katana crescent arc!
      const sc = createCanvas(w, h);
      {
        const ctx = sc.getContext("2d");
        ctx.scale(sx, sy);
        if (f >= 4 && f <= 9) {
          const prog = (f - 4) / 5;
          const alpha = f === 4 ? 1 : Math.max(0.15, 1 - prog * 0.72);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = f === 4 ? "#ffffff" : "#ff5a79";
          ctx.beginPath();
          ctx.moveTo(140, 560 - prog * 55);
          ctx.quadraticCurveTo(640, 120 + prog * 70, 1185, 290 + prog * 40);
          ctx.quadraticCurveTo(670, 260 + prog * 35, 140, 560 - prog * 55);
          ctx.fill();

          // White hot inner slash core
          ctx.fillStyle = "#fff8eb";
          ctx.beginPath();
          ctx.moveTo(185, 535 - prog * 48);
          ctx.quadraticCurveTo(655, 165 + prog * 62, 1140, 305 + prog * 35);
          ctx.quadraticCurveTo(670, 228 + prog * 30, 185, 535 - prog * 48);
          ctx.fill();
          ctx.restore();

          // Flying spark triangles
          ctx.fillStyle = "#ffe58f";
          for (let i = 0; i < 16; i++) {
            const ang = (i / 16) * Math.PI * 2 + f * 0.4;
            const dist = 120 + prog * 380 + (i % 3) * 65;
            const sxp = 640 + Math.cos(ang) * dist;
            const syp = 340 + Math.sin(ang) * dist * 0.55;
            ctx.beginPath();
            ctx.arc(sxp, syp, 3 + (1 - prog) * 6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      slashLayer.cels[f] = { type: f === 4 || f === 5 ? "key" : "inbetween", canvas: sc };
    }

    return {
      title: "EP01 · Cut 02 — Blade Flash",
      width: w,
      height: h,
      fps: 12,
      frameCount: 12,
      paperTint: "dark",
      memo: "Action sakuga cut: anticipation (1-4), B&W Impact Frame (5), sweeping crescent slash (6-9), settle.",
      layers: [bgLayer, focusLayer, figLayer, slashLayer],
      frameMemos: { 0: "Anticipation crouch", 4: "IMPACT FRAME!", 5: "Peak slash arc" },
      cues: { 3: "whoosh", 4: "impact", 5: "slash" },
      fx: { enabled: true, cameraPreset: "shake", cameraAmount: 48, bloom: 52, grain: 22, vignette: 40, grade: "none", letterbox: true, halftoneOverlay: false }
    };
  }

  /* ---------------- CUT 03: Mecha Visor Ignition (起動) ---------------- */
  function buildMechaVisor(w = 1280, h = 720) {
    const sx = w / 1280;
    const sy = h / 720;

    const bgLayer = makeLayer("BG · Hangar Grid", { color: "#38bdf8", locked: true });
    {
      const c = createCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.scale(sx, sy);
      ctx.fillStyle = "#0b0f1b";
      ctx.fillRect(0, 0, 1280, 720);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
      ctx.lineWidth = 1.5;
      for (let x = 0; x < 1280; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 720); ctx.stroke();
      }
      for (let y = 0; y < 720; y += 64) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1280, y); ctx.stroke();
      }
      // Subtle warning stripes at bottom
      ctx.fillStyle = "rgba(245, 158, 11, 0.22)";
      for (let x = -40; x < 1320; x += 56) {
        ctx.beginPath();
        ctx.moveTo(x, 720); ctx.lineTo(x + 28, 720);
        ctx.lineTo(x + 56, 678); ctx.lineTo(x + 28, 678);
        ctx.closePath();
        ctx.fill();
      }
      bgLayer.cels[0] = { type: "key", canvas: c };
    }

    const armorLayer = makeLayer("A · Armor Chassis", { color: "#34d399", locked: false });
    {
      const c = createCanvas(w, h);
      const ctx = c.getContext("2d");
      ctx.scale(sx, sy);

      // Sharp angular mecha head / crest silhouette
      ctx.fillStyle = "#1c2238";
      ctx.strokeStyle = "#5c6c94";
      ctx.lineWidth = 3;

      // Shoulder pylons
      ctx.beginPath();
      ctx.moveTo(140, 720); ctx.lineTo(250, 290); ctx.lineTo(395, 250); ctx.lineTo(440, 720);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(1140, 720); ctx.lineTo(1030, 290); ctx.lineTo(885, 250); ctx.lineTo(840, 720);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Helmet main plate
      ctx.fillStyle = "#262e4c";
      ctx.beginPath();
      ctx.moveTo(640, 118);
      ctx.lineTo(790, 210);
      ctx.lineTo(835, 390);
      ctx.lineTo(718, 598);
      ctx.lineTo(640, 625);
      ctx.lineTo(562, 598);
      ctx.lineTo(445, 390);
      ctx.lineTo(490, 210);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Central V-fin accent
      ctx.fillStyle = "#e0485e";
      ctx.beginPath();
      ctx.moveTo(640, 260);
      ctx.lineTo(885, 112);
      ctx.lineTo(745, 272);
      ctx.lineTo(640, 315);
      ctx.lineTo(535, 272);
      ctx.lineTo(395, 112);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark visor recess
      ctx.fillStyle = "#080a12";
      ctx.beginPath();
      ctx.moveTo(476, 360);
      ctx.lineTo(640, 392);
      ctx.lineTo(804, 360);
      ctx.lineTo(778, 444);
      ctx.lineTo(640, 466);
      ctx.lineTo(502, 444);
      ctx.closePath();
      ctx.fill();

      armorLayer.cels[0] = { type: "key", canvas: c };
    }

    const visorLayer = makeLayer("B · Visor Optics (発光)", { color: "#22d3ee", blend: "screen" });
    const steamLayer = makeLayer("C · Steam & HUD (FX)", { color: "#f59e0b" });

    for (let f = 0; f < 14; f++) {
      const vc = createCanvas(w, h);
      const vctx = vc.getContext("2d");
      vctx.scale(sx, sy);

      const power = f < 3 ? 0 : Math.min(1, (f - 2) / 5);
      if (power > 0) {
        const glowColor = f < 6 ? "#38bdf8" : "#7bf1ff";
        const grad = vctx.createRadialGradient(640, 415, 20, 640, 415, 260 * power);
        grad.addColorStop(0, "rgba(210,252,255,0.95)");
        grad.addColorStop(0.4, "rgba(56,189,248,0.55)");
        grad.addColorStop(1, "rgba(56,189,248,0)");
        vctx.fillStyle = grad;
        vctx.fillRect(360, 220, 560, 360);

        // Twin angular optic lenses
        vctx.fillStyle = "#ffffff";
        vctx.beginPath();
        vctx.moveTo(502, 386); vctx.lineTo(618, 410); vctx.lineTo(608, 428); vctx.lineTo(514, 414);
        vctx.closePath(); vctx.fill();
        vctx.beginPath();
        vctx.moveTo(778, 386); vctx.lineTo(662, 410); vctx.lineTo(672, 428); vctx.lineTo(766, 414);
        vctx.closePath(); vctx.fill();

        // Anamorphic horizontal lens flare
        if (f >= 5) {
          vctx.fillStyle = glowColor;
          vctx.globalAlpha = 0.72;
          const fw = 360 + (f - 5) * 32;
          vctx.fillRect(640 - fw, 410, fw * 2, 5);
        }
      }
      visorLayer.cels[f] = { type: f === 3 || f === 7 ? "key" : "inbetween", canvas: vc };

      // Steam vents & HUD telemetry text
      const hc = createCanvas(w, h);
      const hctx = hc.getContext("2d");
      hctx.scale(sx, sy);

      // Soft radial pressurized steam billows on sides
      for (let i = 0; i < 6; i++) {
        const t = ((f / 14) + i * 0.18) % 1;
        const r = 34 + t * 68;
        const alpha = (1 - t) * 0.28;
        const drawPuff = (px, py) => {
          const g = hctx.createRadialGradient(px, py, 2, px, py, r);
          g.addColorStop(0, `rgba(220, 244, 255, ${alpha})`);
          g.addColorStop(1, "rgba(220, 244, 255, 0)");
          hctx.fillStyle = g;
          hctx.beginPath();
          hctx.arc(px, py, r, 0, Math.PI * 2);
          hctx.fill();
        };
        drawPuff(345 - t * 145, 530 - t * 220);
        drawPuff(935 + t * 145, 530 - t * 220);
      }

      // HUD brackets & boot readout (spaced cleanly away from V-fin crest!)
      hctx.strokeStyle = f % 4 < 2 ? "#38bdf8" : "#f59e0b";
      hctx.lineWidth = 2.4;
      hctx.strokeRect(118, 62, 1044, 596);
      hctx.font = "bold 20px Consolas, monospace";
      hctx.fillStyle = f >= 7 ? "#34d399" : "#f59e0b";
      hctx.fillText(f >= 7 ? "SYNC: 100.0% // ONLINE" : `OPTICS INIT... ${Math.round((f / 7) * 100)}%`, 144, 98);
      hctx.fillStyle = "#38bdf8";
      hctx.fillText(`UNIT-01  FRM:${String(f + 1).padStart(2, "0")}`, 924, 636);

      steamLayer.cels[f] = { type: f % 3 === 0 ? "key" : "inbetween", canvas: hc };
    }

    return {
      title: "EP01 · Cut 03 — Mecha Ignition",
      width: w,
      height: h,
      fps: 12,
      frameCount: 14,
      paperTint: "dark",
      memo: "Optics boot-up cut. Visor ignites on frame 04 with anamorphic flare & rising coolant steam.",
      layers: [bgLayer, armorLayer, visorLayer, steamLayer],
      frameMemos: { 0: "Power standby", 3: "Optics flare ON", 7: "SYNC 100% locked" },
      cues: { 0: "click", 3: "powerup", 7: "sparkle" },
      fx: { enabled: true, cameraPreset: "pull", cameraAmount: 42, bloom: 58, grain: 20, vignette: 38, grade: "cyber", letterbox: false, halftoneOverlay: false }
    };
  }

  /* ---------------- BLANK STUDIO PROJECT ---------------- */
  function buildBlankProject(opts = {}) {
    const w = opts.width || 1280;
    const h = opts.height || 720;
    const fps = opts.fps || 12;
    const frameCount = opts.frameCount || 16;

    const bg = makeLayer("BG · Background (背景)", { color: "#38bdf8" });
    const paint = makeLayer("A · Paint (仕上)", { color: "#34d399" });
    const genga = makeLayer("A · Genga (原画)", { color: "#f0485e" });
    genga.cels[0] = { type: "key", canvas: createCanvas(w, h) };
    const fx = makeLayer("FX · Effects (特殊)", { color: "#f59e0b" });

    return {
      title: opts.title || "Untitled Cut 01",
      width: w,
      height: h,
      fps,
      frameCount,
      paperTint: opts.paperTint || "white",
      memo: "",
      layers: [bg, paint, genga, fx],
      frameMemos: {},
      cues: {},
      fx: { enabled: false, cameraPreset: "static", cameraAmount: 30, bloom: 20, grain: 10, vignette: 20, grade: "none", letterbox: false, halftoneOverlay: false }
    };
  }

  function applyCutToState(cut) {
    state.project.title = cut.title;
    state.project.width = cut.width;
    state.project.height = cut.height;
    state.project.fps = cut.fps;
    state.project.frameCount = cut.frameCount;
    state.project.paperTint = cut.paperTint;
    state.project.memo = cut.memo || "";
    state.project.layers = cut.layers;
    state.project.frameMemos = cut.frameMemos || {};
    state.project.cues = cut.cues || {};
    if (cut.fx) Object.assign(state.fx, cut.fx);

    state.currentFrame = 0;
    state.activeLayerId = cut.layers[Math.min(3, cut.layers.length - 1)]?.id || cut.layers[0]?.id || null;
    state.history.undo.length = 0;
    state.history.redo.length = 0;
  }

  window.SakugaSamples = {
    list: [
      { key: "rooftop", title: "Rooftop Wind", jp: "屋上の風", meta: "16f · 12fps · Twilight Drama", desc: "Expressive heroine with blinking eyes, wind-swept hair & red scarf, glowing sunset clouds, and drifting sakura petals." },
      { key: "blade", title: "Blade Flash", jp: "一閃", meta: "12f · 12fps · Action Sakuga", desc: "High-energy katana strike with radial speed lines, black-and-white anime impact frame, glowing slash arc & sparks." },
      { key: "mecha", title: "Mecha Ignition", jp: "起動", meta: "14f · 12fps · Sci-Fi / HUD", desc: "Angular mecha cockpit head booting up with cyan visor flare, steam vents, and live sync telemetry." },
      { key: "blank", title: "Blank Anime Cut", jp: "新規カット", meta: "16f · 12fps · Clean Desk", desc: "Fresh paper desk with pre-organized BG, Paint, Genga, and FX layers ready for your own hand-drawn animation." }
    ],
    build(key, opts) {
      if (key === "blade") return buildBladeFlash(1280, 720);
      if (key === "mecha") return buildMechaVisor(1280, 720);
      if (key === "blank") return buildBlankProject(opts);
      return buildRooftopWind(1280, 720);
    },
    applyCutToState
  };
})();
