// Approximate floor plans (SVG) generated from the configurator state.
// Same footprint as the 3D house; rooms are laid out with a hall/stair "spine" on the left and
// day / night zones filled by a squarified treemap. The architect makes the final plan.
(function () {
  window.SAH = window.SAH || {};
  const T = (hy, ru, en) => ({ hy, ru, en });

  const NAMES = {
    living: T("Հյուրասենյակ-խոհանոց", "Гостиная-кухня", "Living & kitchen"),
    entrance: T("Նախասենյակ", "Прихожая", "Entrance hall"),
    hall: T("Միջանցք", "Холл", "Hall"),
    master: T("Գլխավոր ննջասենյակ", "Главная спальня", "Master bedroom"),
    bedroom: T("Ննջասենյակ", "Спальня", "Bedroom"),
    guest: T("Ննջասենյակ / աշխատասենյակ", "Спальня / кабинет", "Bedroom / study"),
    bath: T("Սանհանգույց", "Санузел", "Bathroom"),
    wc: T("Հյուրերի սանհանգույց", "Гостевой санузел", "Guest WC"),
    tech: T("Կաթսայատուն", "Котельная", "Boiler room"),
    wardrobe: T("Զգեստապահարան", "Гардероб", "Wardrobe"),
    stairs: T("Աստիճաններ", "Лестница", "Stairs"),
    garage: T("Ավտոտնակ", "Гараж", "Garage"),
    cellar: T("Գինու մառան", "Винный погреб", "Wine cellar"),
    storage: T("Պահեստ", "Кладовая", "Storage"),
    flex: T("Բազմաֆունկցիոնալ սենյակ", "Помещение свободного назначения", "Multi-purpose room"),
    laundry: T("Լվացքատուն", "Прачечная", "Laundry"),
    poolHall: T("Լողավազան", "Бассейн", "Pool hall"),
    pump: T("Պոմպակայան", "Насосная", "Pump room"),
    terrace: T("Տեռաս", "Терраса", "Terrace")
  };
  const FLOOR_NAMES = {
    ground: T("1-ին հարկ", "1 этаж", "Ground floor"),
    upper: T("2-րդ հարկ", "2 этаж", "First floor"),
    mansard: T("Ձեղնահարկ", "Мансарда", "Attic floor"),
    basement: T("Կիսանկուղ", "Цоколь", "Basement")
  };
  const FILL = { living: "#f6efe4", entrance: "#f7f7f5", hall: "#f7f7f5", master: "#eaf0f6", bedroom: "#edf2f7", guest: "#edf2f7",
    bath: "#e4f1f4", wc: "#e4f1f4", tech: "#efefed", wardrobe: "#f1eee9", stairs: "#efefed", garage: "#ebebeb", cellar: "#efe9e2", storage: "#efefed", flex: "#f4f1ec",
    laundry: "#e9f0f2", poolHall: "#d6ecf5", pump: "#efefed" };
  const hasBasement = (s) => !!(s.basement || s.garage === "under" || s.cellar || (s.pool && s.poolPlace === "indoor"));

  const L = (o, lang) => o[lang] || o.ru;

  // Same footprint formula as house3d.js.
  function dims(s, catalog) {
    const proj = catalog.projects.find((p) => p.id === s.project) || catalog.projects[0];
    const floors = s.floors || proj.floors;
    const factor = { "1": 1, mansard: 1.55, "2": 1.9 }[floors] || 1;
    const area = Math.min(1500, Math.max(30, +s.area || proj.area));
    const fa = area / factor;
    const w = Math.min(30, Math.max(7, Math.sqrt(fa * proj.aspect)));
    const d = Math.min(26, Math.max(6, fa / w));
    return { w, d, floors };
  }

  function floorsOf(s, catalog) {
    const { floors } = dims(s, catalog);
    const list = ["ground"];
    if (floors === "2") list.push("upper");
    if (floors === "mansard") list.push("mansard");
    if (hasBasement(s)) list.push("basement");
    return list;
  }

  // ---- squarified treemap ----
  function worst(row, side) {
    const sum = row.reduce((a, r) => a + r.a, 0);
    let mx = 0;
    row.forEach((r) => { mx = Math.max(mx, (side * side * r.a) / (sum * sum), (sum * sum) / (side * side * r.a)); });
    return mx;
  }
  function squarify(items, rect) {
    const total = items.reduce((a, r) => a + r.weight, 0);
    let rest = items.map((r) => Object.assign({}, r, { a: (r.weight / total) * rect.w * rect.h }));
    let { x, y, w, h } = rect;
    const out = [];
    while (rest.length) {
      const side = Math.min(w, h);
      let row = [rest[0]], i = 1;
      while (i < rest.length && worst(row.concat(rest[i]), side) <= worst(row, side)) { row.push(rest[i]); i++; }
      const sum = row.reduce((a, r) => a + r.a, 0);
      if (w >= h) {
        const sw = sum / h; let yy = y;
        row.forEach((r) => { const rh = r.a / sw; out.push(Object.assign(r, { x, y: yy, w: sw, h: rh })); yy += rh; });
        x += sw; w -= sw;
      } else {
        const sh = sum / w; let xx = x;
        row.forEach((r) => { const rw = r.a / sh; out.push(Object.assign(r, { x: xx, y, w: rw, h: sh })); xx += rw; });
        y += sh; h -= sh;
      }
      rest = rest.slice(row.length);
    }
    return out;
  }

  // Rooms of one floor in plan metres (x right, y towards the front / entrance at the bottom).
  function rooms(s, catalog, floor) {
    const { w, d, floors } = dims(s, catalog);
    const multi = floors !== "1";
    const beds = Math.max(1, +s.bedrooms || 1), baths = Math.max(1, +s.bathrooms || 1);
    const comfy = s.finish && s.finish !== "standard";
    const stripW = Math.min(2.6, Math.max(1.8, w * 0.2));
    const out = [];
    const strip = (top, bottom) => { // top: back part (stairs), bottom: front part (entrance / hall)
      if (top) { const sh = Math.min(3.4, d * 0.42); out.push({ type: top, x: 0, y: 0, w: stripW, h: sh }); out.push({ type: bottom, x: 0, y: sh, w: stripW, h: d - sh }); }
      else out.push({ type: bottom, x: 0, y: 0, w: stripW, h: d });
    };
    const rest = { x: stripW, y: 0, w: w - stripW, h: d };
    const bedList = (n, from) => Array.from({ length: n }, (_, k) => ({ type: from + k === 0 ? "master" : "bedroom", weight: from + k === 0 ? 17 : 12.5 }));

    if (floor === "basement") {
      strip("stairs", "hall");
      const items = [];
      if (s.garage === "under") items.push({ type: "garage", weight: 32 });
      if (s.pool && s.poolPlace === "indoor") {
        const [pl, pw] = (s.poolSize || "8x4").split("x").map(Number);
        items.push({ type: "poolHall", weight: pl * pw + 28, pool: [pl, pw] }, { type: "pump", weight: 6 });
      }
      if (s.cellar) items.push({ type: "cellar", weight: 10 });
      if (s.techRoom !== false) items.push({ type: "tech", weight: 7 }); // the boiler room goes downstairs when there is a basement
      items.push({ type: "storage", weight: 7 });
      if (s.garage !== "under" && !(s.pool && s.poolPlace === "indoor")) items.push({ type: "flex", weight: 24 });
      squarify(items, rest).forEach((r) => out.push(r));
      return { rooms: out, w, d };
    }
    if (!multi) {
      strip(hasBasement(s) ? "stairs" : null, "entrance"); // a staircase down when there is a basement
      const day = [{ type: "living", weight: Math.max(26, w * d * 0.36) }];
      if (s.techRoom !== false && !hasBasement(s)) day.push({ type: "tech", weight: 5 });
      if (s.laundry) day.push({ type: "laundry", weight: 6 });
      const night = bedList(beds, 0);
      for (let k = 0; k < baths; k++) night.push({ type: "bath", weight: 6 });
      if (comfy) night.push({ type: "wardrobe", weight: 4.5 });
      const dW = day.reduce((a, r) => a + r.weight, 0), nW = night.reduce((a, r) => a + r.weight, 0);
      const dayW = rest.w * (dW / (dW + nW));
      squarify(day, { x: rest.x, y: 0, w: dayW, h: d }).forEach((r) => out.push(r));
      squarify(night, { x: rest.x + dayW, y: 0, w: rest.w - dayW, h: d }).forEach((r) => out.push(r));
      return { rooms: out, w, d };
    }
    const guestBed = beds >= 4 ? 1 : 0;
    const groundBaths = baths >= 2 ? 1 : 0;
    if (floor === "ground") {
      strip("stairs", "entrance");
      const items = [{ type: "living", weight: Math.max(30, w * d * 0.5) }];
      if (s.techRoom !== false && !hasBasement(s)) items.push({ type: "tech", weight: 5 });
      if (s.laundry) items.push({ type: "laundry", weight: 6 });
      if (groundBaths) items.push({ type: "wc", weight: 4 });
      if (guestBed) items.push({ type: "guest", weight: 12 });
      squarify(items, rest).forEach((r) => out.push(r));
    } else {
      strip("stairs", "hall");
      const items = bedList(beds - guestBed, 0);
      for (let k = 0; k < baths - groundBaths; k++) items.push({ type: "bath", weight: 6 });
      if (comfy) items.push({ type: "wardrobe", weight: 4.5 });
      squarify(items, rest).forEach((r) => out.push(r));
    }
    return { rooms: out, w, d };
  }

  // ---- SVG ----
  function glyph(r) {
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, g = [];
    const ln = 'stroke="#9aa0a6" stroke-width="0.04" fill="none"';
    if (r.type === "master" || r.type === "bedroom" || r.type === "guest") {
      const bw = Math.min(r.type === "master" ? 1.8 : 1.4, r.w * 0.6), bh = Math.min(2.0, r.h * 0.6);
      const bx = cx - bw / 2, by = r.y + 0.25;
      g.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="0.08" ${ln}/>`);
      g.push(`<rect x="${bx + 0.1}" y="${by + 0.1}" width="${bw - 0.2}" height="0.4" rx="0.06" ${ln}/>`);
    } else if (r.type === "living") {
      const sw = Math.min(2.6, r.w * 0.5);
      g.push(`<rect x="${cx - sw / 2}" y="${r.y + r.h - 1.25}" width="${sw}" height="0.85" rx="0.12" ${ln}/>`);
      g.push(`<rect x="${cx - 0.5}" y="${r.y + r.h - 2.4}" width="1" height="0.6" rx="0.06" ${ln}/>`);
      g.push(`<rect x="${r.x + 0.15}" y="${r.y + 0.15}" width="${Math.min(3.2, r.w - 0.3)}" height="0.6" ${ln}/>`); // kitchen run
      g.push(`<rect x="${r.x + 0.6}" y="${r.y + 1.4}" width="${Math.min(2.2, r.w * 0.4)}" height="0.9" ${ln}/>`); // island
    } else if (r.type === "bath" || r.type === "wc") {
      g.push(`<circle cx="${r.x + 0.5}" cy="${r.y + 0.45}" r="0.22" ${ln}/>`);
      g.push(`<rect x="${r.x + r.w - 0.75}" y="${r.y + 0.15}" width="0.6" height="0.45" rx="0.06" ${ln}/>`);
      if (r.type === "bath" && r.h > 2.2) g.push(`<rect x="${r.x + 0.15}" y="${r.y + r.h - 0.95}" width="${Math.min(1.7, r.w - 0.3)}" height="0.75" rx="0.25" ${ln}/>`);
    } else if (r.type === "stairs") {
      const n = Math.max(6, Math.floor(r.h / 0.28));
      for (let k = 1; k < n; k++) g.push(`<line x1="${r.x + 0.15}" y1="${r.y + (r.h / n) * k}" x2="${r.x + r.w - 0.15}" y2="${r.y + (r.h / n) * k}" ${ln}/>`);
      g.push(`<line x1="${cx}" y1="${r.y + r.h - 0.2}" x2="${cx}" y2="${r.y + 0.35}" stroke="#5f6670" stroke-width="0.05"/><path d="M${cx - 0.2} ${r.y + 0.6} L${cx} ${r.y + 0.3} L${cx + 0.2} ${r.y + 0.6}" stroke="#5f6670" stroke-width="0.05" fill="none"/>`);
    } else if (r.type === "poolHall") {
      const [pl, pw] = r.pool || [8, 4];
      const k = Math.min(1, (r.w - 1.2) / pl, (r.h - 1.6) / pw);
      g.push(`<rect x="${cx - (pl * k) / 2}" y="${cy - (pw * k) / 2}" width="${pl * k}" height="${pw * k}" rx="0.1" fill="#9fd3ea" stroke="#5fa9c9" stroke-width="0.06"/>`);
    } else if (r.type === "laundry") {
      [0, 0.7].forEach((o) => g.push(`<rect x="${r.x + 0.2 + o}" y="${r.y + 0.2}" width="0.6" height="0.6" rx="0.05" ${ln}/><circle cx="${r.x + 0.5 + o}" cy="${r.y + 0.5}" r="0.2" ${ln}/>`));
    } else if (r.type === "pump" || r.type === "tech") {
      g.push(`<circle cx="${r.x + 0.55}" cy="${r.y + 0.55}" r="0.3" ${ln}/><rect x="${r.x + r.w - 0.75}" y="${r.y + 0.2}" width="0.55" height="0.4" ${ln}/>`);
    } else if (r.type === "garage") {
      g.push(`<rect x="${cx - 1}" y="${cy - 2.1}" width="2" height="4.2" rx="0.4" ${ln}/>`);
    }
    return g.join("");
  }

  function svg(s, catalog, floor, lang) {
    const { rooms: list, w, d } = rooms(s, catalog, floor);
    const pad = 1.6, tb = s.terrace && floor === "ground" ? 3.6 : 0;
    const vw = w + pad * 2, vh = d + pad * 2 + tb;
    const oy = pad + tb; // terrace is drawn behind the house (top of the plan)
    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw.toFixed(2)} ${vh.toFixed(2)}" role="img" aria-label="${L(FLOOR_NAMES[floor], lang)}" style="width:100%;height:100%;font-family:Inter,'Noto Sans Armenian',sans-serif">`);
    parts.push(`<g transform="translate(${pad} ${oy})">`);
    if (tb) {
      parts.push(`<rect x="0" y="${-tb}" width="${Math.min(w * 0.6, 9)}" height="${tb - 0.05}" fill="#efe4d3" stroke="#b9a68c" stroke-width="0.05" stroke-dasharray="0.2 0.12"/>`);
      parts.push(`<text x="${Math.min(w * 0.6, 9) / 2}" y="${-tb / 2 + 0.15}" text-anchor="middle" font-size="0.42" fill="#7a6a55">${L(NAMES.terrace, lang)}</text>`);
    }
    list.forEach((r) => {
      parts.push(`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${FILL[r.type] || "#fff"}" stroke="#3b3f45" stroke-width="0.1"/>`);
    });
    // Windows on outer walls (not for stairs, tech, storage, garage, wardrobe)
    const noWin = new Set(["stairs", "tech", "storage", "garage", "wardrobe", "cellar", "hall", "laundry", "pump"]);
    const eps = 0.01;
    if (floor !== "basement") list.forEach((r) => {
      if (noWin.has(r.type)) return;
      const k = r.type === "bath" || r.type === "wc" ? 0.25 : 0.42;
      const win = (x1, y1, x2, y2) => parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#7fb8d6" stroke-width="0.2"/>`);
      if (r.y < eps) win(r.x + r.w * (0.5 - k / 2), 0, r.x + r.w * (0.5 + k / 2), 0);
      if (Math.abs(r.y + r.h - d) < eps && r.type !== "entrance") win(r.x + r.w * (0.5 - k / 2), d, r.x + r.w * (0.5 + k / 2), d);
      if (r.x < eps && r.type !== "entrance") win(0, r.y + r.h * (0.5 - k / 2), 0, r.y + r.h * (0.5 + k / 2));
      if (Math.abs(r.x + r.w - w) < eps) win(w, r.y + r.h * (0.5 - k / 2), w, r.y + r.h * (0.5 + k / 2));
    });
    parts.push(`<rect x="0" y="0" width="${w}" height="${d}" fill="none" stroke="#15181c" stroke-width="0.28"/>`);
    list.forEach((r) => parts.push(glyph(r)));
    // Labels with areas
    list.forEach((r) => {
      const fs = Math.max(0.24, Math.min(0.44, Math.min(r.w, r.h) / 6));
      const name = L(NAMES[r.type], lang), area = (r.w * r.h).toFixed(1).replace(".", lang === "en" ? "." : ",");
      const cy = r.type === "stairs" ? r.y + r.h - 0.5 : r.y + r.h / 2;
      const words = r.w < 2.6 && name.length > 10 ? name.split(/[\s/-]+/) : [name];
      words.forEach((wd, i) => parts.push(`<text x="${r.x + r.w / 2}" y="${cy + (i - (words.length - 1) / 2) * fs * 1.1}" text-anchor="middle" font-size="${fs}" font-weight="600" fill="#15181c">${wd}</text>`));
      parts.push(`<text x="${r.x + r.w / 2}" y="${cy + (words.length / 2) * fs * 1.1 + fs * 0.6}" text-anchor="middle" font-size="${fs * 0.9}" fill="#5f6670">${area} ${lang === "en" ? "m²" : lang === "hy" ? "մ²" : "м²"}</text>`);
    });
    // Entrance arrow + overall dimensions
    if (floor === "ground") {
      const ex = Math.min(2.6, Math.max(1.8, w * 0.2)) / 2;
      parts.push(`<path d="M${ex} ${d + 1.1} L${ex} ${d + 0.3} M${ex - 0.25} ${d + 0.6} L${ex} ${d + 0.3} L${ex + 0.25} ${d + 0.6}" stroke="#b8532c" stroke-width="0.09" fill="none"/>`);
    }
    const u = lang === "en" ? "m" : lang === "hy" ? "մ" : "м";
    parts.push(`<line x1="0" y1="${d + 1.25}" x2="${w}" y2="${d + 1.25}" stroke="#9aa0a6" stroke-width="0.03"/><text x="${w / 2}" y="${d + 1.15}" text-anchor="middle" font-size="0.36" fill="#5f6670">${w.toFixed(1).replace(".", ",")} ${u}</text>`);
    parts.push(`<line x1="${-1.0}" y1="0" x2="${-1.0}" y2="${d}" stroke="#9aa0a6" stroke-width="0.03"/><text x="${-1.15}" y="${d / 2}" text-anchor="middle" font-size="0.36" fill="#5f6670" transform="rotate(-90 ${-1.15} ${d / 2})">${d.toFixed(1).replace(".", ",")} ${u}</text>`);
    if (floor === "mansard") parts.push(`<rect x="0.9" y="0.9" width="${w - 1.8}" height="${d - 1.8}" fill="none" stroke="#9aa0a6" stroke-width="0.04" stroke-dasharray="0.25 0.15"/>`);
    parts.push(`</g></svg>`);
    const total = list.reduce((a, r) => a + r.w * r.h, 0);
    return { svg: parts.join(""), total };
  }

  SAH.Plan = { svg, floorsOf, floorName: (f, lang) => L(FLOOR_NAMES[f], lang) };
})();
