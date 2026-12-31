// Procedural, seamless material textures drawn on <canvas> (no image files needed).
// Used by the 3D view (as colour + bump maps) and by the configurator swatches.
(function () {
  window.SAH = window.SAH || {};

  const SIZE = 512;
  const cache = {};
  const swatchCache = {};

  // ---- seeded random + tileable value noise ----
  function rng(seed) {
    let s = seed % 2147483647 || 1;
    return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }
  function makeNoise(seed, grid) {
    const r = rng(seed);
    const v = Array.from({ length: grid * grid }, r);
    const at = (i, j) => v[((j % grid + grid) % grid) * grid + ((i % grid + grid) % grid)];
    const sm = (t) => t * t * (3 - 2 * t);
    return (x, y) => { // x, y in [0,1) — wraps seamlessly
      const fx = x * grid, fy = y * grid;
      const i = Math.floor(fx), j = Math.floor(fy);
      const tx = sm(fx - i), ty = sm(fy - j);
      const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
      return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    };
  }
  function fbm(seed, grids) {
    const ns = grids.map((g, k) => makeNoise(seed + k * 101, g));
    return (x, y) => {
      let sum = 0, amp = 1, norm = 0;
      for (const n of ns) { sum += n(x, y) * amp; norm += amp; amp *= 0.55; }
      return sum / norm;
    };
  }
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

  function newCanvas(size) {
    const c = document.createElement("canvas");
    c.width = c.height = size || SIZE;
    return c;
  }

  // Fill pixels with fn(x, y) → [r, g, b] (x, y in 0..1).
  function paint(c, fn) {
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(c.width, c.height);
    const d = img.data, W = c.width, H = c.height;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const p = fn(x / W, y / H, x, y);
        const k = (y * W + x) * 4;
        d[k] = clamp(p[0]); d[k + 1] = clamp(p[1]); d[k + 2] = clamp(p[2]); d[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Running-bond masonry: cols × rows blocks, mortar width in px, per-block colour from palette.
  function masonry(o) {
    const c = newCanvas();
    const r = rng(o.seed);
    const pal = o.palette.map(hex);
    const blockCol = [];
    for (let j = 0; j < o.rows; j++) {
      blockCol.push([]);
      for (let i = 0; i < o.cols + 1; i++) {
        const base = pal[Math.floor(r() * pal.length)];
        const k = 0.9 + r() * 0.2;
        blockCol[j].push([base[0] * k, base[1] * k, base[2] * k]);
      }
    }
    const grain = fbm(o.seed + 7, [8, 16, 32, 64, 128]);
    const fine = makeNoise(o.seed + 3, 256);
    const mortar = hex(o.mortar);
    const bw = 1 / o.cols, bh = 1 / o.rows;
    return paint(c, (x, y, px, py) => {
      const j = Math.floor(y / bh);
      const off = (j % 2) * (o.offset != null ? o.offset : 0.5) * bw;
      const xx = (x + off) % 1;
      const i = Math.floor(xx / bw);
      const lx = (xx - i * bw) * SIZE, ly = (y - j * bh) * SIZE;
      const bwPx = bw * SIZE, bhPx = bh * SIZE;
      const m = o.mortarPx;
      const edge = Math.min(lx, bwPx - lx, ly, bhPx - ly);
      if (edge < m) {
        const t = 0.9 + fine(x, y) * 0.2;
        return [mortar[0] * t, mortar[1] * t, mortar[2] * t];
      }
      const col = blockCol[j][i % (o.cols)];
      const g = grain(x, y);
      const f = fine(x, y);
      let shade = 0.82 + g * 0.3 + (f - 0.5) * (o.rough || 0.18);
      if (edge < m + 2.5) shade *= 0.86; // soft bevel next to the joint
      if (o.pores && f > 0.9) shade *= 0.7; // tuff porosity
      return [col[0] * shade, col[1] * shade, col[2] * shade];
    });
  }

  function planks(o) {
    const c = newCanvas();
    const r = rng(o.seed);
    const pal = o.palette.map(hex);
    const rows = o.rows, bh = 1 / rows;
    const seams = Array.from({ length: rows }, () => r());
    const tints = Array.from({ length: rows }, () => { const k = 0.9 + r() * 0.18; return pal[Math.floor(r() * pal.length)].map((v) => v * k); });
    const grainA = fbm(o.seed + 11, [4, 8, 16]);
    const fine = makeNoise(o.seed + 5, 256);
    return paint(c, (x, y) => {
      const j = Math.floor(y / bh);
      const ly = (y - j * bh) / bh;
      const col = tints[j];
      if (ly < 0.045 || ly > 0.955) return col.map((v) => v * 0.45); // gap between boards
      const sx = (x - seams[j] + 1) % 1;
      if (o.seams && (sx < 0.004 || Math.abs(sx - 0.5) < 0.002)) return col.map((v) => v * 0.55);
      // Wood grain: noise stretched along the board.
      const g = grainA(x * 0.25, y * 4 + j * 0.37);
      const stripes = Math.sin((y * rows * 18 + g * 9) * Math.PI) * 0.5 + 0.5;
      const shade = 0.84 + stripes * 0.12 + (fine(x, y) - 0.5) * 0.06;
      return col.map((v) => v * shade);
    });
  }

  const recipes = {
    // Armenian pink/orange tuff (Artik): 40×20 cm blocks.
    tuff: { size: 3.2, bump: 0.03, rough: 0.92, make: () => masonry({ seed: 21, cols: 6, rows: 12, mortarPx: 1.6, mortar: "#e0d2c4", pores: true, rough: 0.22,
      palette: ["#c99a86", "#d1a693", "#bf8d78", "#d8b09c", "#c4927c", "#cc9f8a"] }) },
    tuffBlack: { size: 3.2, bump: 0.03, rough: 0.92, make: () => masonry({ seed: 22, cols: 6, rows: 12, mortarPx: 1.6, mortar: "#8c8580", pores: true, rough: 0.32,
      palette: ["#4e4440", "#5a4d47", "#463d3a", "#62544d", "#3f3633"] }) },
    basalt: { size: 3.6, bump: 0.05, rough: 0.95, make: () => masonry({ seed: 23, cols: 6, rows: 12, mortarPx: 3, mortar: "#2c2e31", offset: 0.37, rough: 0.4,
      palette: ["#55595e", "#4b4f54", "#5f6368", "#45494e", "#595c60"] }) },
    travertine: { size: 2.4, bump: 0.012, rough: 0.7, make: () => {
      const c = masonry({ seed: 24, cols: 4, rows: 8, mortarPx: 1.4, mortar: "#d9ccb4", rough: 0.08, palette: ["#e8dcc5", "#e2d4ba", "#ecdfc9", "#ddcfb4"] });
      // Horizontal veins and small cavities typical for travertine.
      const ctx = c.getContext("2d"), vein = fbm(31, [2, 4, 8, 16]), r = rng(33);
      const img = ctx.getImageData(0, 0, SIZE, SIZE), d = img.data;
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
        const v = vein(x / SIZE * 0.3, y / SIZE * 3);
        const k = (y * SIZE + x) * 4, m = Math.abs(v - 0.5) < 0.02 ? 0.88 : 1;
        d[k] *= m; d[k + 1] *= m; d[k + 2] *= m * 0.97;
      }
      ctx.putImageData(img, 0, 0);
      ctx.fillStyle = "rgba(150,130,100,0.45)";
      for (let n = 0; n < 380; n++) { ctx.beginPath(); ctx.ellipse(r() * SIZE, r() * SIZE, 1 + r() * 3, 0.6 + r(), 0, 0, 7); ctx.fill(); }
      return c;
    } },
    plaster: { size: 2, bump: 0.006, rough: 0.95, make: () => {
      const n = fbm(41, [4, 16, 64, 256]), base = hex("#efeeea");
      return paint(newCanvas(), (x, y) => { const s = 0.94 + n(x, y) * 0.08; return base.map((v) => v * s); });
    } },
    ventilated: { size: 2.4, bump: 0.02, rough: 0.55, make: () => masonry({ seed: 51, cols: 2, rows: 4, mortarPx: 3, mortar: "#3d4146", offset: 0, rough: 0.04,
      palette: ["#8f969d", "#949ba2", "#8a9198"] }) },
    wood: { size: 2.4, bump: 0.02, rough: 0.8, make: () => planks({ seed: 61, rows: 16, seams: true, palette: ["#a9764c", "#b07f53", "#9d6b44", "#b68658"] }) },
    brick: { size: 2, bump: 0.03, rough: 0.9, make: () => masonry({ seed: 71, cols: 8, rows: 30, mortarPx: 2.2, mortar: "#cfc8bd", rough: 0.25,
      palette: ["#9b4a33", "#a8553b", "#8f432e", "#b05e43", "#94503a"] }) },
    stoneDark: { size: 2.4, bump: 0.04, rough: 0.95, make: () => masonry({ seed: 81, cols: 10, rows: 20, mortarPx: 1.5, mortar: "#26282b", offset: 0.31, rough: 0.45,
      palette: ["#4b4f55", "#43474c", "#55595e", "#3d4045"] }) },

    // Roofing
    roof_metal: { size: 2.1, bump: 0.05, rough: 0.45, metal: 0.35, make: () => {
      const base = hex("#4a5058"), n = makeNoise(91, 128);
      return paint(newCanvas(), (x, y) => {
        const wave = Math.cos(x * 12 * Math.PI * 2) * 0.5 + 0.5;          // vertical waves
        const row = (y * 6) % 1;                                             // tile steps
        const step = row < 0.08 ? 0.55 : 0.85 + row * 0.2;
        const s = (0.75 + wave * 0.35) * step * (0.97 + n(x, y) * 0.06);
        return base.map((v) => v * s);
      });
    } },
    roof_soft: { size: 2, bump: 0.03, rough: 0.95, make: () => masonry({ seed: 92, cols: 6, rows: 12, mortarPx: 2.5, mortar: "#1f2124", rough: 0.6,
      palette: ["#3a3d42", "#41444a", "#35383c", "#44474c"] }) },
    roof_ceramic: { size: 2, bump: 0.06, rough: 0.8, make: () => {
      const r = rng(93), pal = ["#a14d32", "#ad5638", "#97462e", "#b25e3e"].map(hex);
      const cols = 8, rows = 8, tint = Array.from({ length: rows * cols }, () => pal[Math.floor(r() * pal.length)]);
      const n = makeNoise(94, 128);
      return paint(newCanvas(), (x, y) => {
        const j = Math.floor(y * rows), i = Math.floor(x * cols);
        const lx = x * cols - i, ly = y * rows - j;
        const arch = Math.sin(lx * Math.PI);                      // rounded clay tile
        const lap = ly > 0.85 ? 0.55 : 0.75 + ly * 0.3;           // overlap shadow
        const s = (0.62 + arch * 0.45) * lap * (0.95 + n(x, y) * 0.1);
        const c = tint[j * cols + i];
        return [c[0] * s, c[1] * s, c[2] * s];
      });
    } },

    // Interior floors & walls
    parquet: { size: 2.4, bump: 0.01, rough: 0.5, make: () => {
      // Chevron ("fish bone") oak parquet.
      const r = rng(201), cols = 8, W = 1 / 24;
      const pal = ["#b48552", "#a97a49", "#be8f5c", "#9f7243"].map(hex);
      const tint = {};
      const grain = fbm(202, [8, 32]), fine = makeNoise(203, 256);
      return paint(newCanvas(), (x, y) => {
        const i = Math.floor(x * cols), lx = x * cols - i, dir = i % 2 ? 1 : -1;
        const yy = (y + dir * lx / cols + 1) % 1;
        const b = Math.floor(yy / W), ly = (yy - b * W) / W;
        const key = i + ":" + b;
        if (!tint[key]) tint[key] = pal[Math.floor(r() * pal.length)].map((v) => v * (0.9 + r() * 0.15));
        const edge = lx < 0.03 || lx > 0.97 || ly < 0.06 || ly > 0.94;
        const s = edge ? 0.62 : 0.9 + grain(x * 4, yy * 0.5) * 0.12 + (fine(x, y) - 0.5) * 0.05;
        return tint[key].map((v) => v * s);
      });
    } },
    laminate: { size: 2.4, bump: 0.008, rough: 0.55, make: () => planks({ seed: 211, rows: 12, seams: true, palette: ["#cdae84", "#c4a478", "#d3b68d", "#bf9f74"] }) },
    porcelain: { size: 1.2, bump: 0.004, rough: 0.3, make: () => masonry({ seed: 221, cols: 2, rows: 2, mortarPx: 1.5, mortar: "#b9b4ab", offset: 0, rough: 0.05, palette: ["#d9d5ce", "#d4d0c8", "#dcd8d1"] }) },
    marble: { size: 1.6, bump: 0.003, rough: 0.2, make: () => {
      const warp = fbm(231, [2, 4, 8, 16]), fine = fbm(232, [16, 64]), base = hex("#f1efea"), vein = hex("#8d8a86");
      return paint(newCanvas(), (x, y) => {
        const v = Math.abs(Math.sin((x * 3 + y * 2 + warp(x, y) * 6) * Math.PI));
        const t = Math.max(0, 1 - v / 0.06) * 0.75 + Math.max(0, 1 - v / 0.25) * 0.12;
        const n = 0.97 + fine(x, y) * 0.05;
        return base.map((b, k) => (b * (1 - t) + vein[k] * t) * n);
      });
    } },
    woodPanel: { size: 2.4, bump: 0.02, rough: 0.7, make: () => {
      const src = planks({ seed: 241, rows: 16, seams: false, palette: ["#9c6b44", "#a6764d", "#93633e"] });
      const c = newCanvas(), ctx = c.getContext("2d");
      ctx.translate(SIZE / 2, SIZE / 2); ctx.rotate(Math.PI / 2); ctx.drawImage(src, -SIZE / 2, -SIZE / 2);
      return c;
    } },
    microcement: { size: 2.4, bump: 0.004, rough: 0.8, make: () => {
      const n = fbm(251, [2, 4, 16, 64]), base = hex("#cfc8bd");
      return paint(newCanvas(), (x, y) => { const s = 0.9 + n(x, y) * 0.16; return base.map((v) => v * s); });
    } },
    slate: { size: 1.6, bump: 0.02, rough: 0.6, make: () => masonry({ seed: 261, cols: 3, rows: 6, mortarPx: 1.5, mortar: "#1f2124", offset: 0, rough: 0.2, palette: ["#3e4247", "#45494e", "#383b40"] }) },

    // Fences, kids area, gravel
    profileSheet: { size: 1.2, bump: 0.05, rough: 0.45, metal: 0.4, make: () => {
      const base = hex("#41464c");
      return paint(newCanvas(), (x) => { const rib = (x * 10) % 1; const s = rib < 0.18 ? 1.25 : rib < 0.24 ? 0.7 : 0.95; return base.map((v) => v * s); });
    } },
    gravel: { size: 1.5, bump: 0.05, rough: 1, make: () => {
      const f = makeNoise(271, 256), g = makeNoise(272, 128), pal = ["#d8d3c8", "#c9c3b6", "#b9b3a6", "#e3ded4"].map(hex);
      return paint(newCanvas(), (x, y) => { const c = pal[Math.floor(g(x, y) * 3.99)]; const s = 0.75 + f(x, y) * 0.4; return c.map((v) => v * s); });
    } },
    sand: { size: 1.5, bump: 0.02, rough: 1, make: () => {
      const f = fbm(281, [32, 128, 256]), base = hex("#e3cf9b");
      return paint(newCanvas(), (x, y) => { const s = 0.85 + f(x, y) * 0.25; return base.map((v) => v * s); });
    } },
    rubber: { size: 2, bump: 0.01, rough: 0.95, make: () => {
      const f = makeNoise(291, 256), base = hex("#4f8f62"), speck = [hex("#d9c35a"), hex("#4a7fbf"), hex("#e7e3d8")];
      return paint(newCanvas(), (x, y) => { const v = f(x, y); if (v > 0.93) return speck[Math.floor(v * 1000) % 3]; return base.map((c) => c * (0.9 + v * 0.15)); });
    } },

    // Ground & plot
    grass: { size: 4, bump: 0.02, rough: 1, make: () => {
      const n = fbm(101, [4, 8, 32, 128, 256]), f = makeNoise(102, 256), base = hex("#6f9a4f");
      return paint(newCanvas(), (x, y) => {
        const s = 0.75 + n(x, y) * 0.45, b = f(x, y) > 0.8 ? 1.12 : 1;
        return [base[0] * s * b * 0.95, base[1] * s * b, base[2] * s * 0.9];
      });
    } },
    grassDry: { size: 5, bump: 0.02, rough: 1, make: () => {
      const n = fbm(111, [4, 8, 32, 128]), base = hex("#a7ad83");
      return paint(newCanvas(), (x, y) => { const s = 0.82 + n(x, y) * 0.3; return base.map((v) => v * s); });
    } },
    paving: { size: 2.4, bump: 0.025, rough: 0.9, make: () => masonry({ seed: 121, cols: 4, rows: 4, mortarPx: 3, mortar: "#8a8781", offset: 0, rough: 0.12,
      palette: ["#cfccc5", "#c7c3bb", "#d6d2cb"] }) },
    drive: { size: 2, bump: 0.03, rough: 0.95, make: () => masonry({ seed: 131, cols: 10, rows: 20, mortarPx: 1.6, mortar: "#77746f", rough: 0.15,
      palette: ["#a8a6a2", "#9f9d99", "#b0aeaa", "#999792"] }) },
    deck: { size: 2.4, bump: 0.02, rough: 0.8, make: () => planks({ seed: 141, rows: 14, seams: true, palette: ["#b88a5c", "#c09264", "#ad8054"] }) },
    poolTile: { size: 1, bump: 0.01, rough: 0.3, make: () => masonry({ seed: 151, cols: 20, rows: 20, mortarPx: 1.2, mortar: "#e8f3f6", offset: 0, rough: 0.05,
      palette: ["#5fb7d6", "#55aed0", "#69bedb", "#4ca6c9"] }) },
    fenceWood: { size: 2, bump: 0.02, rough: 0.85, make: () => planks({ seed: 161, rows: 12, seams: false, palette: ["#5b4636", "#634c3a", "#523f31"] }) },
    concrete: { size: 2, bump: 0.01, rough: 0.9, make: () => {
      const n = fbm(171, [8, 32, 128]), base = hex("#5a5e63");
      return paint(newCanvas(), (x, y) => { const s = 0.9 + n(x, y) * 0.2; return base.map((v) => v * s); });
    } }
  };

  function canvas(id) {
    if (!recipes[id]) return null;
    if (!cache[id]) cache[id] = recipes[id].make();
    return cache[id];
  }

  // Small preview image for configurator swatches (cropped so blocks look life-size).
  function swatch(id) {
    if (swatchCache[id]) return swatchCache[id];
    const src = canvas(id);
    if (!src) return null;
    const c = newCanvas(160);
    c.getContext("2d").drawImage(src, 0, 0, SIZE * 0.6, SIZE * 0.6, 0, 0, 160, 160);
    swatchCache[id] = c.toDataURL("image/jpeg", 0.85);
    return swatchCache[id];
  }

  // Equirectangular sky (top blue → hazy horizon → muted ground) with soft clouds.
  function sky() {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#6d9cc8");
    g.addColorStop(0.35, "#a9c6df");
    g.addColorStop(0.49, "#e7eef3");
    g.addColorStop(0.52, "#cfd5c6");
    g.addColorStop(1, "#8f9a7c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);
    const r = rng(7);
    ctx.filter = "blur(10px)";
    for (let k = 0; k < 26; k++) {
      const x = r() * 1024, y = 90 + r() * 140, w = 40 + r() * 110;
      ctx.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.35})`;
      ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.28, 0, 0, 7); ctx.fill();
    }
    ctx.filter = "none";
    return c;
  }

  // Tileable normal map of small ripples for water surfaces (scrolled in 3D to look alive).
  let waterCanvas = null;
  function waterNormal() {
    if (waterCanvas) return waterCanvas;
    const N = 256, h = fbm(301, [4, 8, 16, 32]);
    const hm = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) hm[y * N + x] = h(x / N, y / N);
    const c = newCanvas(N), ctx = c.getContext("2d"), img = ctx.createImageData(N, N), d = img.data;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = (hm[y * N + ((x + 1) % N)] - hm[y * N + ((x - 1 + N) % N)]) * 6;
      const dy = (hm[((y + 1) % N) * N + x] - hm[((y - 1 + N) % N) * N + x]) * 6;
      const len = Math.hypot(dx, dy, 1), k = (y * N + x) * 4;
      d[k] = (-dx / len * 0.5 + 0.5) * 255; d[k + 1] = (-dy / len * 0.5 + 0.5) * 255; d[k + 2] = (1 / len * 0.5 + 0.5) * 255; d[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    waterCanvas = c;
    return c;
  }

  // Night sky for the day/night switch.
  function nightSky() {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#070b18"); g.addColorStop(0.42, "#14213b"); g.addColorStop(0.5, "#2b3550"); g.addColorStop(0.53, "#1a1f24"); g.addColorStop(1, "#0d1012");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 512);
    const r = rng(9);
    for (let k = 0; k < 400; k++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; ctx.fillRect(r() * 1024, r() * 230, 1.2, 1.2); }
    return c;
  }

  // ---- Photo (PBR) materials from Poly Haven, CC0 — files in assets/ph/tex/<id>/{diff,nor,rough}.jpg ----
  // size = metres covered by one texture tile; tint multiplies the photo colour (e.g. beige sandstone → pink tuff).
  const PH = {
    tuff: { id: "sandstone_blocks_08", size: 2.0, tint: "#f7cbb8" },
    tuffBlack: { id: "sandstone_blocks_08", size: 2.4, tint: "#6e5c54" },
    tuffYellow: { id: "sandstone_blocks_08", size: 2.0, tint: "#fbe2b0" },
    aerated: { id: "stone_tile_wall", size: 2.4, tint: "#e8e5df" },
    basalt: { id: "stone_tile_wall", size: 2.4, tint: "#8a8d91" },
    stoneDark: { id: "stone_tile_wall", size: 2.4, tint: "#62656a" },
    travertine: { id: "marble_01", size: 2.0 },
    plaster: { id: "white_plaster_02", size: 3 },
    brick: { id: "large_red_bricks", size: 2 },
    ventilated: { id: "rectangular_facade_tiles", size: 2.4 },
    wood: { id: "synthetic_wood", size: 2 },
    woodPanel: { id: "synthetic_wood", size: 2 },
    concrete: { id: "smooth_concrete_floor", size: 3, tint: "#a19f9b" },
    roof_ceramic: { id: "clay_roof_tiles_02", size: 2 },
    roof_soft: { id: "roof_slates_03", size: 2 },
    grass: { id: "leafy_grass", size: 3, tint: "#8fc266" },
    grassDry: { id: "leafy_grass", size: 3, tint: "#a9bd84" },
    gravel: { id: "gravel_floor", size: 2 },
    paving: { id: "rectangular_paving", size: 2.4 },
    drive: { id: "rectangular_paving", size: 2.4, tint: "#c9c6c0" },
    deck: { id: "wood_floor_deck", size: 2.4 },
    fenceWood: { id: "wood_floor_deck", size: 2, tint: "#7a604e" },
    parquet: { id: "herringbone_parquet", size: 1.6 },
    laminate: { id: "laminate_floor_02", size: 2 },
    porcelain: { id: "interior_tiles", size: 1.6 },
    marble: { id: "marble_01", size: 1.6, tint: "#fbf8f2" },
    microcement: { id: "smooth_concrete_floor", size: 2.5 },
    slate: { id: "slate_floor_03", size: 1.6 }
  };
  const phBase = (id) => "assets/ph/tex/" + PH[id].id + "/";

  // CSS for a swatch: the real photo texture, tinted with multiply.
  function swatchCss(id) {
    if (PH[id]) {
      const t = PH[id].tint || "#ffffff";
      return `background:url(${phBase(id)}diff.jpg) center/180% ${t};background-blend-mode:multiply`;
    }
    const u = swatch(id);
    return u ? `background:url(${u}) center/cover` : null;
  }

  // Leaf-card textures (transparent background) for realistic code-built trees.
  const leafCache = {};
  function leaves(kind) {
    if (leafCache[kind]) return leafCache[kind];
    const N = 512, c = newCanvas(N), ctx = c.getContext("2d"), r = rng({ broad: 401, olive: 402, conifer: 403, lavender: 404, fruit: 405 }[kind] || 400);
    const pal = {
      broad: ["#3f6b2c", "#4f7f35", "#5f8f3e", "#365d27", "#6c9a46", "#2f5223"],
      fruit: ["#3f6b2c", "#4f7f35", "#5f8f3e", "#365d27", "#6c9a46"],
      olive: ["#7d8c66", "#8f9c78", "#6b7a57", "#a3ad8c", "#5f6d4e"],
      conifer: ["#22401f", "#2c4f27", "#1c3519", "#35592e"],
      lavender: ["#7d64b8", "#8b72c6", "#6a54a0", "#9a86d0"]
    }[kind];
    const count = kind === "conifer" ? 1400 : kind === "lavender" ? 500 : 380;
    for (let k = 0; k < count; k++) {
      // Leaves cluster towards the centre so the card edge stays soft.
      const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * N * 0.46;
      const x = N / 2 + Math.cos(a) * rad, y = N / 2 + Math.sin(a) * rad;
      const col = pal[Math.floor(r() * pal.length)];
      ctx.save(); ctx.translate(x, y); ctx.rotate(r() * Math.PI * 2);
      if (kind === "conifer") {
        ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.stroke();
      } else if (kind === "lavender") {
        ctx.fillStyle = col; for (let s = 0; s < 5; s++) { ctx.beginPath(); ctx.ellipse(0, -s * 5, 2.6, 3.2, 0, 0, 7); ctx.fill(); }
      } else {
        const L = kind === "olive" ? 22 : 17 + r() * 8, W = kind === "olive" ? 4 : 8 + r() * 3;
        const g = ctx.createLinearGradient(-L, 0, L, 0);
        g.addColorStop(0, col); g.addColorStop(1, shade(col, 1.18));
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, L, W, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = "rgba(20,35,15,0.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-L * 0.9, 0); ctx.lineTo(L * 0.9, 0); ctx.stroke();
      }
      ctx.restore();
    }
    if (kind === "fruit") {
      for (let k = 0; k < 26; k++) {
        const a = r() * Math.PI * 2, rad = Math.sqrt(r()) * N * 0.4;
        ctx.fillStyle = r() > 0.5 ? "#e8892c" : "#c7392f";
        ctx.beginPath(); ctx.arc(N / 2 + Math.cos(a) * rad, N / 2 + Math.sin(a) * rad, 7, 0, 7); ctx.fill();
      }
    }
    leafCache[kind] = c;
    return c;
  }
  function shade(hexStr, k) {
    const [r0, g0, b0] = hex(hexStr).map((v) => clamp(Math.round(v * k)));
    return `rgb(${r0},${g0},${b0})`;
  }

  // Bark: vertical furrows.
  recipes.bark = { size: 1.2, bump: 0.06, rough: 1, make: () => {
    const n = fbm(501, [4, 16, 64]), base = hex("#5d4a3a");
    return paint(newCanvas(256), (x, y) => {
      const fur = Math.abs(Math.sin((x * 14 + n(x, y * 0.2) * 3) * Math.PI));
      const s = 0.55 + fur * 0.45 + (n(x * 2, y * 2) - 0.5) * 0.2;
      return base.map((v) => v * s);
    });
  } };

  SAH.PH = PH;
  SAH.Tex = { canvas, swatch, swatchCss, sky, nightSky, waterNormal, leaves, info: (id) => recipes[id], ph: (id) => PH[id] };
})();
