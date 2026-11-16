/* =========================================================
   Dessin du cadre en haute définition (pour le téléchargement).
   Fonction indépendante : elle reçoit l'état du configurateur
   et renvoie un <canvas>.
   ========================================================= */
(() => {
  "use strict";

  const FINITIONS = {
    "white-gold": { base: ["#fffdf8", "#e9e4d8", "#fbf8f1", "#ddd6c6"], beads: true, fillet: ["#d4a640", "#8a6420"] },
    black:        { base: ["#2a2a2a", "#0d0d0d", "#262626", "#080808"], fillet: ["#d4a640"] },
    wood:         { base: ["#7a4a2a", "#5a331b", "#7d4f2e", "#4a2a15"], grain: true, fillet: ["#3b2110"] },
    gold:         { base: ["#fbe6a2", "#c39232", "#fff4c4", "#a97a22", "#e8c873"], stripes: true }
  };

  function wrapLines(ctx, text, maxW) {
    const lines = [];
    let line = "";
    text.split(/\s+/).forEach(w => {
      const test = line ? line + " " + w : w;
      if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
      else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  function drawMoulure(ctx, fin, fx, fy, FW, FH, border) {
    const g = ctx.createLinearGradient(fx, fy, fx + FW, fy + FH);
    fin.base.forEach((col, i) => g.addColorStop(i / (fin.base.length - 1), col));
    ctx.fillStyle = g;
    ctx.fillRect(fx, fy, FW, FH);

    if (fin.grain) {
      ctx.save();
      ctx.globalAlpha = .14;
      ctx.strokeStyle = "#000";
      for (let x = fx; x < fx + FW; x += 9 + (x * 7) % 11) {
        ctx.lineWidth = 1 + (x % 3);
        ctx.beginPath(); ctx.moveTo(x, fy); ctx.lineTo(x + 6, fy + FH); ctx.stroke();
      }
      ctx.restore();
    }
    if (fin.stripes) {
      ctx.save();
      ctx.globalAlpha = .2;
      ctx.fillStyle = "#785010";
      for (let x = fx; x < fx + FW; x += 14) ctx.fillRect(x, fy, 2, FH);
      ctx.restore();
    }
    if (fin.beads) {
      // Une seule perle dessinée puis répétée en motif : beaucoup plus rapide
      const step = Math.max(18, border / 3.2), r = step * .26;
      const tile = document.createElement("canvas");
      tile.width = tile.height = Math.round(step);
      const t = tile.getContext("2d");
      t.fillStyle = "#b8892e"; t.beginPath(); t.arc(step / 2, step / 2, r, 0, Math.PI * 2); t.fill();
      t.fillStyle = "#f6e3a1"; t.beginPath(); t.arc(step / 2, step / 2, r * .7, 0, Math.PI * 2); t.fill();
      ctx.save();
      ctx.beginPath();
      ctx.rect(fx, fy, FW, FH);
      ctx.rect(fx + border, fy + border, FW - border * 2, FH - border * 2);
      ctx.clip("evenodd");
      ctx.translate(fx, fy);
      ctx.fillStyle = ctx.createPattern(tile, "repeat");
      ctx.fillRect(0, 0, FW, FH);
      ctx.restore();
    }

    // Relief : biseau clair en haut/gauche, sombre en bas/droite
    ctx.save();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(255,255,255,.35)";
    ctx.beginPath(); ctx.moveTo(fx + 2, fy + FH); ctx.lineTo(fx + 2, fy + 2); ctx.lineTo(fx + FW, fy + 2); ctx.stroke();
    ctx.strokeStyle = "rgba(0,0,0,.3)";
    ctx.beginPath(); ctx.moveTo(fx + FW - 2, fy); ctx.lineTo(fx + FW - 2, fy + FH - 2); ctx.lineTo(fx, fy + FH - 2); ctx.stroke();
    ctx.restore();
  }

  /**
   * @param {object} o
   * @param {string} o.finish   white-gold | black | wood | gold
   * @param {string} o.font     serif | script | modern
   * @param {number[]} o.ratio  [largeur, hauteur] du cadre
   * @param {{matBg:string, ink:string, inkSoft:string}} o.colors
   * @param {string} o.title, o.sub
   * @param {HTMLImageElement} o.img
   * @param {number} o.zoom     ≥ 1
   * @param {number} o.px, o.py position du recadrage, de 0 à 1
   * @param {number} o.taille   grand côté du cadre en pixels
   */
  async function dessinerCadre(o) {
    const fin = FINITIONS[o.finish];
    const [rw, rh] = o.ratio;
    const scale = o.taille / Math.max(rw, rh);
    const FW = Math.round(rw * scale), FH = Math.round(rh * scale);
    const margin = Math.round(Math.max(FW, FH) * .08);

    const c = document.createElement("canvas");
    c.width = FW + margin * 2;
    c.height = FH + margin * 2;
    const ctx = c.getContext("2d");

    await Promise.all([
      document.fonts.load('600 60px "Playfair Display"'),
      document.fonts.load('400 60px "Great Vibes"'),
      document.fonts.load('700 60px "Sora"')
    ]).catch(() => {});

    // Mur
    const wall = ctx.createLinearGradient(0, 0, 0, c.height);
    wall.addColorStop(0, "#e3dacd");
    wall.addColorStop(1, "#cbbfae");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, c.width, c.height);

    // Ombre portée
    const fx = margin, fy = margin;
    ctx.save();
    ctx.shadowColor = "rgba(40,25,10,.45)";
    ctx.shadowBlur = margin * .6;
    ctx.shadowOffsetY = margin * .25;
    ctx.fillStyle = fin.base[1];
    ctx.fillRect(fx, fy, FW, FH);
    ctx.restore();

    const border = Math.round(Math.min(FW, FH) * .075);
    drawMoulure(ctx, fin, fx, fy, FW, FH, border);

    // Filets intérieurs (du plus extérieur au plus intérieur)
    const mx = fx + border, my = fy + border, MW = FW - border * 2, MH = FH - border * 2;
    const u = Math.min(MW, MH); // unité de mise en page, identique en portrait et en paysage
    (fin.fillet || []).map((col, i) => [col, Math.round(u * (.014 + i * .004))])
      .reverse()
      .forEach(([col, w]) => { ctx.fillStyle = col; ctx.fillRect(mx - w, my - w, MW + w * 2, MH + w * 2); });

    // Passe-partout + ombre intérieure
    ctx.fillStyle = o.colors.matBg;
    ctx.fillRect(mx, my, MW, MH);
    const inner = ctx.createLinearGradient(0, my, 0, my + u * .025);
    inner.addColorStop(0, "rgba(0,0,0,.16)");
    inner.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = inner;
    ctx.fillRect(mx, my, MW, u * .025);

    // Textes : on calcule d'abord la place qu'ils prennent
    const pad = u * .09, padB = u * .06, textW = MW - pad * 2;
    const t = o.title.trim(), s = o.sub.trim();
    const titleSize = u * (o.font === "script" ? .085 : o.font === "modern" ? .055 : .058);
    const subSize = u * (o.font === "modern" ? .03 : .035);
    const titleFont = o.font === "script" ? `400 ${titleSize}px "Great Vibes", cursive`
                    : o.font === "modern" ? `700 ${titleSize}px Sora, sans-serif`
                    : `600 ${titleSize}px "Playfair Display", Georgia, serif`;
    const subFont = o.font === "modern" ? `500 ${subSize}px Inter, sans-serif` : `italic 400 ${subSize}px Georgia, serif`;
    const titleSpacing = o.font === "script" ? 0 : u * (o.font === "modern" ? .01 : .006);
    const subSpacing = o.font === "modern" ? u * .006 : 0;
    const setSpacing = px => { if ("letterSpacing" in ctx) ctx.letterSpacing = px + "px"; };

    ctx.font = titleFont; setSpacing(titleSpacing);
    const tLines = t ? wrapLines(ctx, o.font === "script" ? t : t.toUpperCase(), textW) : [];
    ctx.font = subFont; setSpacing(subSpacing);
    const sLines = s ? wrapLines(ctx, o.font === "modern" ? s.toUpperCase() : s, textW) : [];
    const tLH = titleSize * 1.2, sLH = subSize * 1.35;
    const capH = (tLines.length || sLines.length) ? tLines.length * tLH + sLines.length * sLH + u * .03 : 0;

    // Photo (même calcul que l'aperçu : couvre la zone, zoom, puis recadrage)
    const bx = mx + pad, by = my + pad, bw = MW - pad * 2, bh = MH - pad - padB - capH;
    ctx.fillStyle = "rgba(0,0,0,.12)";
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    const iw = o.img.naturalWidth, ih = o.img.naturalHeight;
    const k = Math.max(bw / iw, bh / ih) * o.zoom;
    const dw = iw * k, dh = ih * k;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(o.img, bx + (bw - dw) * o.px, by + (bh - dh) * o.py, dw, dh);
    ctx.restore();

    // Textes
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    let ty = by + bh + u * .03;
    ctx.font = titleFont; setSpacing(titleSpacing);
    ctx.fillStyle = o.font === "script" ? o.colors.inkSoft : o.colors.ink;
    tLines.forEach(line => { ctx.fillText(line, mx + MW / 2, ty + tLH / 2); ty += tLH; });
    ctx.font = subFont; setSpacing(subSpacing);
    ctx.fillStyle = o.colors.inkSoft;
    sLines.forEach(line => { ctx.fillText(line, mx + MW / 2, ty + sLH / 2); ty += sLH; });

    // Reflet du verre
    const glass = ctx.createLinearGradient(mx, my, mx + MW, my + MH);
    glass.addColorStop(0, "rgba(255,255,255,.14)");
    glass.addColorStop(.3, "rgba(255,255,255,0)");
    glass.addColorStop(.65, "rgba(255,255,255,0)");
    glass.addColorStop(.72, "rgba(255,255,255,.06)");
    glass.addColorStop(.8, "rgba(255,255,255,0)");
    ctx.fillStyle = glass;
    ctx.fillRect(mx, my, MW, MH);

    return c;
  }

  Site.dessinerCadre = dessinerCadre;
})();
