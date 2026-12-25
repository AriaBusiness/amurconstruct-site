// Step-by-step house configurator. Everything it shows comes from catalog.js.
(function () {
  const C = window.SAH_CATALOG;
  const cfg = window.SAH_CONFIG;
  const { t, L, icon } = SAH;
  const KEY = "sah.cfg.v1";

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const $ = (id) => document.getElementById(id);

  // ---------------- State ----------------
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const saved = JSON.parse(raw);
      return Object.assign(clone(C.defaults), saved.state || {});
    } catch (e) { return null; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ state, cur, furthest })); } catch (e) { /* storage blocked: fine */ }
  }
  function loadNav() {
    try { const s = JSON.parse(localStorage.getItem(KEY) || "{}"); return s; } catch (e) { return {}; }
  }

  let state = load() || clone(C.defaults);
  const nav = loadNav();
  let cur = nav.cur || "service";        // current step id
  let furthest = nav.furthest || 0;      // furthest step index reached (for progress dots)
  let errors = {};
  let viewMode = "3d";
  let photoIdx = 0;

  const projectById = (id) => C.projects.find((p) => p.id === id) || C.projects[0];

  // Three house classes → a coherent set of materials (applied when the class is picked).
  const CLASS_PRESETS = {
    econom: { walls: "block", facade: "plaster", roofMaterial: "metal", windows: "pvc", finish: "standard",
      floorMat: "laminate", wallFinish: "paintWhite", kitchenStyle: "light", stairsMat: "concreteWood", bathStyle: "woodConcrete" },
    standard: { walls: "tuff", facade: "tuff", roofMaterial: "soft", windows: "alu", finish: "comfort",
      floorMat: "parquet", wallFinish: "paintGreige", kitchenStyle: "oak", stairsMat: "wood", bathStyle: "slate" },
    premium: { walls: "basalt", facade: "travertine", roofMaterial: "ceramic", windows: "panoramic", finish: "premium",
      floorMat: "marble", wallFinish: "microcement", kitchenStyle: "dark", stairsMat: "metalGlass", bathStyle: "marble" }
  };
  // Wall stone → matching facade look (an aerated-block house gets plaster).
  const WALL_TO_FACADE = { tuff: "tuff", basalt: "basalt", brick: "brick", block: "plaster" };
  function applyProject(id) {
    const p = projectById(id);
    state.project = p.id;
    state.area = p.area;
    state.floors = p.floors;
    state.roofShape = p.roof;
    photoIdx = 0;
  }

  // ?project=h142 from the landing page preselects a project.
  (function fromUrl() {
    const p = new URLSearchParams(location.search).get("project");
    if (p && C.projects.some((x) => x.id === p)) {
      applyProject(p);
      if (!state.service) state.service = "turnkey";
      cur = "project";
    }
  })();

  const visibleSteps = () => C.steps.filter((s) => !s.showIf || s.showIf(state));
  const visibleFields = (step) => step.fields.filter((f) => !f.showIf || f.showIf(state));
  function curIndex() {
    const vs = visibleSteps();
    let i = vs.findIndex((s) => s.id === cur);
    if (i < 0) { // current step became hidden → move to the nearest visible one
      const all = C.steps.findIndex((s) => s.id === cur);
      i = vs.findIndex((s) => C.steps.indexOf(s) > all);
      if (i < 0) i = vs.length - 1;
      cur = vs[i].id;
    }
    return i;
  }

  function fieldById(id) {
    for (const s of C.steps) {
      for (const f of s.fields) {
        if (f.id === id) return f;
        for (const sf of f.sub || []) if (sf.id === id) return sf;
      }
    }
    return null;
  }
  const optionsOf = (f) => f.options || C[f.source] || [];
  const optLabel = (f, v, lang) => { const o = optionsOf(f).find((x) => x.id === v); return o ? L(o.label, lang) : ""; };

  // ---------------- Field renderers ----------------
  function errHtml(id) { return errors[id] ? `<div class="field-error">${esc(errors[id])}</div>` : ""; }
  function labelHtml(f) {
    if (!f.label) return "";
    return `<div class="field-label">${esc(L(f.label))}${f.required ? ' <span class="req">*</span>' : ""}</div>`;
  }

  function rCards(f) {
    const v = state[f.id];
    return `<div class="field">${labelHtml(f)}<div class="opts">${optionsOf(f).map((o) => `
      <button type="button" class="opt ${v === o.id ? "is-selected" : ""}" data-set="${f.id}" data-val="${o.id}" aria-pressed="${v === o.id}">
        ${o.icon ? `<span class="ico-box">${icon(o.icon)}</span>` : ""}
        <span class="txt"><strong>${esc(L(o.label))}</strong>${o.desc ? `<small>${esc(L(o.desc))}</small>` : ""}</span>
        <span class="mark">${v === o.id ? icon("check") : ""}</span>
      </button>`).join("")}</div>${errHtml(f.id)}</div>`;
  }

  function rProject(f) {
    const v = state[f.id];
    return `<div class="field"><div class="projects-pick">${C.projects.map((p) => `
      <button type="button" class="proj ${v === p.id ? "is-selected" : ""}" data-set="project" data-val="${p.id}" aria-pressed="${v === p.id}">
        <div class="ph">${p.photos
          ? `${cfg.demoMode ? `<span class="badge">${esc(t("projects.demo"))}</span>` : ""}<img src="${SAH.projectImg(p.id)}" alt="" loading="lazy" onerror="this.style.display='none'">`
          : icon("cube", 36)}</div>
        <div class="pt"><strong>${esc(L(p.label))}</strong><small>${p.photos ? `${p.area} ${esc(t("unit.m2"))} · ${esc(t("floors." + p.floors))}` : esc(L(p.desc))}</small>
          ${SAH.projectFrom && p.photos ? `<span class="proj-price">${esc(t("price.from"))} ${esc(money(SAH.projectFrom(p, C)))}</span>` : ""}</div>
      </button>`).join("")}</div>${errHtml(f.id)}</div>`;
  }

  function chipsHtml(f) {
    const v = state[f.id];
    return `<div class="chips">${optionsOf(f).map((o) => `
      <button type="button" class="chip ${v === o.id ? "is-selected" : ""}" data-set="${f.id}" data-val="${o.id}" aria-pressed="${v === o.id}">${esc(L(o.label))}</button>`).join("")}</div>`;
  }

  function rChoice(f) {
    if (f.icon) {
      return `<div class="choice-card"><div class="head"><span class="ico-box" style="width:40px;height:40px;border-radius:8px;background:var(--bg-soft);display:grid;place-items:center">${icon(f.icon)}</span><strong>${esc(L(f.label))}</strong></div>${chipsHtml(f)}</div>`;
    }
    return `<div class="field">${labelHtml(f)}${chipsHtml(f)}${errHtml(f.id)}</div>`;
  }

  function rMulti(f) {
    const v = state[f.id] || [];
    return `<div class="field">${labelHtml(f)}<div class="chips">${optionsOf(f).map((o) => {
      const on = v.includes(o.id);
      return `<button type="button" class="chip ${on ? "is-selected" : ""}" data-multi="${f.id}" data-val="${o.id}" aria-pressed="${on}">${on ? icon("check") : ""}${esc(L(o.label))}</button>`;
    }).join("")}</div></div>`;
  }

  function rSub(sf) {
    if (sf.type === "choice") return `<div class="field">${labelHtml(sf)}${chipsHtml(sf)}</div>`;
    if (sf.type === "cards") return rCards(sf);
    if (sf.type === "swatches") return rSwatches(sf);
    if (sf.type === "check") {
      return `<label class="check"><input type="checkbox" data-check="${sf.id}" ${state[sf.id] ? "checked" : ""}>${esc(L(sf.label))}</label>`;
    }
    return "";
  }

  function rToggle(f) {
    const on = !!state[f.id];
    return `<div class="toggle-card ${on ? "is-on" : ""}">
      <button type="button" class="opt" data-toggle="${f.id}" role="switch" aria-checked="${on}">
        <span class="ico-box">${icon(f.icon)}</span>
        <span class="txt"><strong>${esc(L(f.label))}</strong>${f.desc ? `<small>${esc(L(f.desc))}</small>` : ""}</span>
        <span class="switch"></span>
      </button>
      ${on && f.sub ? `<div class="sub">${f.sub.map(rSub).join("")}</div>` : ""}
    </div>`;
  }

  // Swatch preview: the same procedural texture as in 3D (falls back to a flat colour).
  function swatchStyle(o) {
    const T = SAH.Tex;
    if (T && T.swatchCss && o.tex) { const css = T.swatchCss(o.tex); if (css) return css; }
    if (T && T.swatchCss && o.texMix && o.texMix.length === 2 && SAH.PH && SAH.PH[o.texMix[0]] && SAH.PH[o.texMix[1]]) {
      const P = (id) => "assets/ph/tex/" + SAH.PH[id].id + "/diff.jpg";
      return `background:url(${P(o.texMix[0])}) left/50% 100% no-repeat, url(${P(o.texMix[1])}) right/50% 100% no-repeat`;
    }
    return "background:" + swatchBg(o);
  }
  function swatchBg(o) {
    const T = SAH.Tex;
    if (T && o.tex) { const u = T.swatch(o.tex); if (u) return `url(${u}) center/cover`; }
    if (T && o.texMix) {
      const [a, b, c] = o.texMix.map((id) => T.swatch(id));
      if (a && b && c) return `url(${a}) left/50% 100% no-repeat, url(${b}) right top/50% 60% no-repeat, url(${c}) right bottom/50% 40% no-repeat`;
      if (a && b) return `url(${a}) left/50% 100% no-repeat, url(${b}) right/50% 100% no-repeat`;
    }
    return o.color;
  }

  function rSwatches(f) {
    const v = state[f.id];
    return `<div class="field">${labelHtml(f)}<div class="swatches">${optionsOf(f).map((o) => `
      <button type="button" class="swatch ${v === o.id ? "is-selected" : ""}" data-set="${f.id}" data-val="${o.id}" aria-pressed="${v === o.id}">
        <div class="sw" style="${swatchStyle(o)}"></div>${esc(L(o.label))}
      </button>`).join("")}</div>${errHtml(f.id)}</div>`;
  }

  function rNumber(f) {
    return `<div class="field"><label for="f-${f.id}">${esc(L(f.label))}</label>
      <div class="num"><input id="f-${f.id}" type="number" inputmode="numeric" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${esc(state[f.id])}" data-num="${f.id}">
      <span class="unit">${esc(t("unit." + f.unit))}</span></div>${errHtml(f.id)}</div>`;
  }

  function rStepper(f) {
    const v = state[f.id];
    return `<div class="field"><div class="field-label">${esc(L(f.label))}</div>
      <div class="stepper">
        <button type="button" data-stepper="${f.id}" data-delta="-1" ${v <= f.min ? "disabled" : ""} aria-label="−">−</button>
        <output>${v}</output>
        <button type="button" data-stepper="${f.id}" data-delta="1" ${v >= f.max ? "disabled" : ""} aria-label="+">+</button>
      </div></div>`;
  }

  function rInput(f) {
    const common = `id="f-${f.id}" data-input="${f.id}" ${f.autocomplete ? `autocomplete="${f.autocomplete}"` : ""} ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ""} class="${errors[f.id] ? "is-invalid" : ""}"`;
    const control = f.type === "textarea"
      ? `<textarea ${common}>${esc(state[f.id])}</textarea>`
      : `<input type="${f.type}" ${f.type === "tel" ? 'inputmode="tel"' : ""} ${common} value="${esc(state[f.id])}">`;
    return `<div class="field"><label for="f-${f.id}">${esc(L(f.label))}${f.required ? ' <span class="req" style="color:var(--accent)">*</span>' : ""}</label>${control}${errHtml(f.id)}</div>`;
  }

  const R = { cards: rCards, project: rProject, choice: rChoice, multi: rMulti, toggle: rToggle,
    swatches: rSwatches, number: rNumber, stepper: rStepper, text: rInput, tel: rInput, email: rInput, textarea: rInput };

  function renderFields(step) {
    const fs = visibleFields(step);
    // Put the two steppers side by side.
    let html = "";
    for (let i = 0; i < fs.length; i++) {
      const f = fs[i];
      if (f.type === "stepper" && fs[i + 1] && fs[i + 1].type === "stepper") {
        html += `<div class="row-2">${R.stepper(f)}${R.stepper(fs[i + 1])}</div>`;
        i++;
        continue;
      }
      html += (R[f.type] || (() => ""))(f);
    }
    return html;
  }

  // ---------------- Summary ----------------
  function valueText(f, lang) {
    const v = state[f.id];
    switch (f.type) {
      case "cards": case "choice": case "swatches": return optLabel(f, v, lang) || "—";
      case "project": return L(projectById(v).label, lang);
      case "multi": return (v || []).map((x) => optLabel(f, x, lang)).filter(Boolean).join(", ") || "—";
      case "number": return v ? `${v} ${t("unit." + f.unit, lang)}` : "—";
      case "stepper": return String(v);
      case "toggle": {
        if (!v) return null;
        const parts = (f.sub || []).map((sf) => {
          if (sf.type === "choice" || sf.type === "cards" || sf.type === "swatches") return optLabel(sf, state[sf.id], lang);
          if (sf.type === "check") return state[sf.id] ? L(sf.label, lang) : "";
          return "";
        }).filter(Boolean);
        return parts.length ? parts.join(", ") : t("cfg.yes", lang);
      }
      default: return v ? String(v) : "—";
    }
  }

  // Lines for one step: [label, value]; switched-off toggles are skipped.
  function stepLines(step, lang) {
    return visibleFields(step)
      .map((f) => {
        const val = valueText(f, lang);
        if (val == null) return null;
        if (f.id === "garage" && state.garage === "none") return null;
        if (step.fields.length === 1 && f.type !== "toggle") return [null, val]; // the step title already says what it is
        return [L(f.label || step.title, lang), val];
      })
      .filter(Boolean);
  }

  // ---------------- Price ----------------
  let currency = (() => { try { return localStorage.getItem("sah.cur") || "AMD"; } catch (e) { return "AMD"; } })();
  let shownTotal = null, animId = 0;
  const money = (amd, cur) => (SAH.money ? SAH.money(amd, cur || currency) : String(amd));
  const estimate = () => (SAH.estimate ? SAH.estimate(state, C) : { total: 0, lines: [] });

  function fieldTitle(f, lang) {
    if (f.label) return L(f.label, lang);
    const st = C.steps.find((s) => s.fields.includes(f));
    return st ? L(st.short || st.title, lang) : "";
  }
  function priceLineLabel(key, lang) {
    if (key === "base") return `${optLabel(C.steps[0].fields[0], state.service || "turnkey", lang)}, ${state.area} ${t("unit.m2", lang)}`;
    if (key === "land:prep") return `${t("price.landPrep", lang)}, ${state.plotArea} ${t("unit.m2", lang)}`;
    if (key === "land:terrain") return `${fieldTitle(fieldById("terrain"), lang)}: ${optLabel(fieldById("terrain"), state.terrain, lang)}`;
    if (key === "land:utilities") return `${fieldTitle(fieldById("utilities"), lang)}: ${optLabel(fieldById("utilities"), state.utilities, lang)}`;
    if (key === "poolIndoor") return t("price.poolIndoor", lang);
    if (key.startsWith("heating:")) return optLabel(fieldById("heating"), key.slice(8), lang);
    if (key === "bathrooms") return `${fieldTitle(fieldById("bathrooms"), lang)} +${(+state.bathrooms || 1) - 1}`;
    const f = fieldById(key);
    if (!f) return key;
    const opt = f.options || f.source ? optLabel(f, state[key], lang) : (f.sub ? valueText(f, lang) : "");
    return opt && opt !== t("cfg.yes", lang) ? `${fieldTitle(f, lang)}: ${opt}` : fieldTitle(f, lang);
  }

  function renderPriceBreakdown() {
    const e = estimate();
    return `<div class="summary-group price-breakdown">
      <div class="sg-head"><strong>${esc(t("price.breakdown"))}</strong>${SAH_PRICES && SAH_PRICES.demo ? `<span class="pb-demo">${esc(t("price.demo"))}</span>` : ""}</div>
      <dl>${e.lines.map((l) => `<dt>${esc(priceLineLabel(l.key))}</dt><dd class="money ${l.amount < 0 ? "neg" : ""}">${l.amount < 0 ? "−" : ""}${esc(money(Math.abs(l.amount)))}</dd>`).join("")}</dl>
      <div class="pb-sum"><span>${esc(t("price.total"))}</span><strong>${esc(money(e.total))}</strong></div>
    </div>`;
  }

  function animateTotal() {
    const el = $("pb-total");
    if (!el) return;
    const target = estimate().total;
    const from = shownTotal == null ? target : shownTotal;
    shownTotal = target;
    if (from === target) { el.textContent = money(target); return; }
    el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
    const id = ++animId, t0 = performance.now(), dur = 450;
    (function step(now) {
      if (id !== animId) return;
      const k = Math.min(1, (now - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
      el.textContent = money(Math.round((from + (target - from) * ease) / 10000) * 10000);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
    // Background tabs pause animation frames — make sure the final number is always shown.
    setTimeout(() => { if (id === animId && $("pb-total")) $("pb-total").textContent = money(target); }, dur + 80);
  }

  // ---------------- Mortgage ----------------
  const MG = () => (window.SAH_PRICES && SAH_PRICES.mortgage) || null;
  function mgParams() {
    const m = MG();
    return { down: state.mDown != null ? +state.mDown : m.down, term: state.mTerm != null ? +state.mTerm : m.term, rate: state.mRate != null ? +state.mRate : m.rate };
  }
  function mgCalc() {
    const p = mgParams(), r = SAH.mortgage(estimate().total, p.down, p.term, p.rate);
    ["loan", "monthly", "over"].forEach((k) => (r[k] = Math.round(r[k] / 1000) * 1000)); // tidy round numbers
    return Object.assign({}, r, p); // p.down (percent) must win over r.down (amount)
  }
  function renderMortgage() {
    if (!MG() || !SAH.mortgage) return "";
    const m = MG(), r = mgCalc();
    return `<div class="summary-group mortgage">
      <div class="sg-head"><strong>${esc(t("mg.title"))}</strong><span class="pb-demo">${esc(t("mg.demo"))}</span></div>
      <div class="mg-row"><div class="mg-lbl"><span>${esc(t("mg.down"))}</span><b id="mg-down">${r.down}% · ${esc(money(r.down / 100 * estimate().total))}</b></div>
        <input type="range" min="${m.downMin}" max="90" step="5" value="${r.down}" data-mg="mDown" aria-label="${esc(t("mg.down"))}"></div>
      <div class="mg-row"><div class="mg-lbl"><span>${esc(t("mg.term"))}</span></div>
        <div class="chips">${m.terms.map((y) => `<button type="button" class="chip ${y === r.term ? "is-selected" : ""}" data-mgterm="${y}">${y} ${esc(t("mg.years"))}</button>`).join("")}</div></div>
      <div class="mg-row"><label class="mg-lbl" for="mg-rate"><span>${esc(t("mg.rate"))}</span></label>
        <input id="mg-rate" type="number" min="0" max="40" step="0.1" value="${r.rate}" data-mg="mRate" style="max-width:140px"></div>
      <div class="mg-result">
        <div><small>${esc(t("mg.monthly"))}</small><strong id="mg-monthly">${esc(money(r.monthly))}</strong></div>
        <div><small>${esc(t("mg.loan"))}</small><span id="mg-loan">${esc(money(r.loan))}</span></div>
        <div><small>${esc(t("mg.over"))}</small><span id="mg-over">${esc(money(r.over))}</span></div>
      </div>
      <p class="mg-note">${esc(t("mg.note"))}</p>
    </div>`;
  }
  function updateMortgageNumbers() {
    if (!$("mg-monthly")) return;
    const r = mgCalc();
    $("mg-down").textContent = `${r.down}% · ${money(r.down / 100 * estimate().total)}`;
    $("mg-monthly").textContent = money(r.monthly);
    $("mg-loan").textContent = money(r.loan);
    $("mg-over").textContent = money(r.over);
    const pm = $("pb-month"); if (pm) pm.textContent = `≈ ${money(r.monthly)} ${t("mg.perMonth")}`;
  }

  function renderSummary() {
    const vs = visibleSteps().filter((s) => s.id !== "summary");
    return `<p style="color:var(--muted);margin-bottom:16px">${esc(t("cfg.summaryText"))}</p>` +
      vs.map((s) => {
        const lines = stepLines(s);
        return `<div class="summary-group">
          <div class="sg-head"><strong>${esc(L(s.short || s.title))}</strong><button type="button" data-goto="${s.id}">${esc(t("cfg.edit"))}</button></div>
          ${lines.length ? `<dl>${lines.map(([k, v]) => k == null
            ? `<dd style="grid-column:1/-1">${esc(v)}</dd>`
            : `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`
            : `<div style="color:var(--muted);font-size:14px">${esc(t("cfg.none"))}</div>`}
        </div>`;
      }).join("") +
      renderPriceBreakdown() +
      renderMortgage() +
      `<div class="note">${esc(t("cfg.priceNote"))}</div>`;
  }

  // ---------------- Email (what the company will receive) ----------------
  function pad(n) { return String(n).padStart(2, "0"); }
  function buildEmail() {
    const lang = cfg.emailLang || "ru";
    const contact = C.steps.find((s) => s.id === "contact");
    const now = new Date();
    const date = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    const service = optLabel(C.steps[0].fields[0], state.service, lang);
    const subject = { ru: "Новая заявка с сайта", hy: "Նոր հայտ կայքից", en: "New website request" }[lang];
    const clientT = { ru: "КЛИЕНТ", hy: "ՀԱՃԱԽՈՐԴ", en: "CLIENT" }[lang];
    const choiceT = { ru: "ВЫБОР КЛИЕНТА", hy: "ՀԱՃԱԽՈՐԴԻ ԸՆՏՐՈՒԹՅՈՒՆԸ", en: "CLIENT'S CHOICES" }[lang];
    const sentT = { ru: "Отправлено", hy: "Ուղարկված է", en: "Sent" }[lang];
    const langT = { ru: "язык сайта", hy: "կայքի լեզու", en: "site language" }[lang];

    const lines = [];
    lines.push(`${subject} ${cfg.companyName}: ${state.name || "—"} · ${service}`);
    lines.push("");
    lines.push(clientT);
    contact.fields.forEach((f) => {
      const v = valueText(f, lang);
      if (v && v !== "—") lines.push(`  ${L(f.label, lang).replace(/\?\s*$/, "")}: ${v}`);
    });
    lines.push("");
    lines.push(choiceT);
    visibleSteps().filter((s) => s.id !== "contact" && s.id !== "summary").forEach((s) => {
      const sl = stepLines(s, lang);
      if (!sl.length) return;
      if (sl.length === 1 && sl[0][0] == null) return lines.push(`  ${L(s.short || s.title, lang)}: ${sl[0][1]}`);
      lines.push(`  ${L(s.short || s.title, lang)}`);
      sl.forEach(([k, v]) => lines.push(`    • ${k}: ${v}`));
    });
    const est = estimate();
    const priceT = { ru: "ПРЕДВАРИТЕЛЬНАЯ СТОИМОСТЬ", hy: "ՆԱԽՆԱԿԱՆ ԱՐԺԵՔ", en: "ESTIMATED PRICE" }[lang];
    const demoT = SAH_PRICES && SAH_PRICES.demo ? { ru: " (демо-цены)", hy: " (դեմո գներ)", en: " (demo prices)" }[lang] : "";
    lines.push("");
    lines.push(`${priceT}${demoT}: ${money(est.total, "AMD")} ≈ ${money(est.total, "USD")}`);
    est.lines.forEach((l) => lines.push(`    • ${priceLineLabel(l.key, lang)}: ${money(l.amount, "AMD")}`));
    if (MG() && SAH.mortgage) {
      const r = mgCalc();
      const mgT = { ru: "ИПОТЕКА (пример)", hy: "ՀԻՓՈԹԵԿ (օրինակ)", en: "MORTGAGE (example)" }[lang];
      const yT = { ru: "лет", hy: "տարի", en: "years" }[lang];
      lines.push("");
      lines.push(`${mgT}: ${r.down}% (${money(r.down / 100 * est.total, "AMD")}), ${r.term} ${yT}, ${r.rate}% → ${money(r.monthly, "AMD")} / ${{ ru: "мес", hy: "ամիս", en: "month" }[lang]}`);
    }
    lines.push("");
    lines.push(`${sentT}: ${date} · ${langT}: ${SAH.lang().toUpperCase()}`);
    return lines.join("\n");
  }

  // ---------------- Validation ----------------
  function validate(step) {
    errors = {};
    visibleFields(step).forEach((f) => {
      const v = state[f.id];
      if (f.required && (v == null || v === "" || (Array.isArray(v) && !v.length))) {
        errors[f.id] = ["cards", "project", "swatches", "choice"].includes(f.type) ? t("cfg.chooseOne") : t("cfg.required");
      }
      if (f.type === "tel" && v && (String(v).replace(/\D/g, "").length < 8)) errors[f.id] = t("cfg.phoneInvalid");
      if (f.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.id] = t("cfg.emailInvalid");
    });
    return !Object.keys(errors).length;
  }

  // ---------------- Render ----------------
  function renderProgress(vs, i) {
    const pct = Math.round(((i + 1) / vs.length) * 100);
    $("progress").innerHTML = `
      <div class="progress-top">
        <span>${esc(t("cfg.step"))} ${i + 1} ${esc(t("cfg.of"))} ${vs.length}</span>
        <button type="button" class="btn-ghost" data-reset style="border:0;background:none;cursor:pointer;font-size:13px;font-weight:600;color:var(--muted)">${esc(t("cfg.reset"))}</button>
      </div>
      <div class="progress-bar"><span style="width:${pct}%"></span></div>
      <div class="progress-dots">${vs.map((s, k) => `
        <button type="button" title="${esc(L(s.title))}" aria-label="${esc(L(s.title))}" class="${k === i ? "is-current" : k <= furthest ? "is-done" : ""}" ${k <= furthest ? `data-goto="${s.id}"` : "disabled"}>${k + 1}</button>`).join("")}</div>`;
  }

  function renderNav(vs, i) {
    const isLast = vs[i].id === "summary";
    const nextLabel = isLast ? t("cfg.send") : vs[i + 1] && vs[i + 1].id === "summary" ? t("cfg.toSummary") : t("cfg.next");
    const showPrice = !!SAH.estimate && !!state.service;
    $("panel-nav").innerHTML = `
      ${showPrice ? `<div class="price-bar">
        <div class="pb-main">
          <span class="pb-label">${esc(t("price.estimate"))}${SAH_PRICES.demo ? ` <span class="pb-demo">${esc(t("price.demo"))}</span>` : ""}</span>
          <strong id="pb-total">${esc(money(shownTotal == null ? estimate().total : shownTotal))}</strong>
          ${MG() && SAH.mortgage ? `<span class="pb-month" id="pb-month">≈ ${esc(money(mgCalc().monthly))} ${esc(t("mg.perMonth"))}</span>` : ""}
        </div>
        <div class="cur-toggle" role="group" aria-label="Currency">
          ${["AMD", "USD"].map((c) => `<button type="button" data-cur="${c}" class="${c === currency ? "is-active" : ""}" aria-pressed="${c === currency}">${c}</button>`).join("")}
        </div>
      </div>` : ""}
      <div class="nav-btns">
        <button type="button" class="btn btn-outline" data-back ${i === 0 ? "disabled" : ""}>${icon("arrowL", 18)}${esc(t("cfg.back"))}</button>
        <button type="button" class="btn btn-primary" data-next>${esc(nextLabel)}${isLast ? "" : icon("arrowR", 18)}</button>
      </div>`;
  }

  function render() {
    const vs = visibleSteps();
    const i = curIndex();
    const step = vs[i];
    furthest = Math.max(furthest, i);
    renderProgress(vs, i);
    $("step").innerHTML = `<h2>${esc(step.id === "summary" ? t("cfg.summaryTitle") : L(step.title))}</h2>` +
      (step.hint ? `<p class="step-hint">${esc(L(step.hint))}</p>` : "") +
      (step.id === "summary" ? renderSummary() : renderFields(step));
    renderNav(vs, i);
    animateTotal();
    renderViewer();
    save();
  }

  function goTo(id, scroll) {
    // Interior step shows the inside of the house; leaving it returns to the outside view.
    if (id === "interior" && canInside()) { if (viewMode !== "inside") autoInside = true; viewMode = "inside"; }
    else if (autoInside && cur === "interior") { viewMode = "3d"; autoInside = false; }
    cur = id;
    errors = {};
    render();
    if (scroll !== false) {
      $("step").scrollTop = 0;
      if (window.matchMedia("(max-width: 1000px)").matches) window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  // ---------------- Viewer (outside 3D + inside 3D + photos) ----------------
  let has3d = false, hasInside = null, autoInside = false, room = "living", planFloor = "ground";
  const canInside = () => has3d && ensureInside(); // a shell build is shown inside too, unfinished
  function ensureInside() {
    if (hasInside === null) hasInside = !!(SAH.Interior3D && SAH.Interior3D.init($("viewer-inside")));
    return hasInside;
  }

  function renderViewer() {
    const p = projectById(state.project);
    const showPhotos = state.service !== "renovation" && p.photos > 0 && !!cfg.projectPhotos;
    const inside = has3d;
    if (!showPhotos && viewMode === "photos") viewMode = has3d ? "3d" : "photos";
    if (!inside && viewMode === "inside") viewMode = "3d";
    if (viewMode === "inside" && !ensureInside()) viewMode = "3d";
    const showPlan = !!SAH.Plan && state.service !== "renovation";
    if (!showPlan && viewMode === "plan") viewMode = has3d ? "3d" : "photos";
    const tab = (id, ic, label) => `<button type="button" data-view="${id}" class="${viewMode === id ? "is-active" : ""}" aria-label="${esc(label)}" title="${esc(label)}">${icon(ic)}<span class="lbl">${esc(label)}</span></button>`;
    $("viewer-tabs").innerHTML = (has3d ? tab("3d", "house", t("view.outside")) : "") +
      (inside ? tab("inside", "door", t("view.inside")) : "") +
      (showPlan ? tab("plan", "plan", t("view.plan")) : "") +
      (showPhotos ? tab("photos", "image", t("cfg.photos")) : "");
    $("viewer-tabs").hidden = !has3d;

    const photosEl = $("viewer-photos");
    photosEl.hidden = viewMode !== "photos" || !showPhotos;
    $("viewer-canvas").style.visibility = viewMode === "3d" ? "visible" : "hidden";
    $("viewer-inside").hidden = viewMode !== "inside";
    $("viewer-plan").hidden = viewMode !== "plan";
    document.querySelector(".viewer").classList.toggle("is-plan", viewMode === "plan");
    if (has3d) SAH.House3D.setActive(viewMode === "3d");
    if (hasInside) SAH.Interior3D.setActive(viewMode === "inside");
    $("viewer-note").hidden = viewMode === "photos" || !has3d;
    $("viewer-note").textContent = t(viewMode === "inside" ? (state.service === "shell" ? "view.noteShell" : "view.noteInside") : viewMode === "plan" ? "view.notePlan" : "cfg.note3d");
    $("viewer-hint").hidden = viewMode !== "3d" || !has3d || hintDone;

    // Floating actions: day/night + enter on the outside; rooms + exit on the inside.
    const night = has3d && SAH.House3D.isNight();
    let actions = "";
    if (viewMode === "3d" && has3d) {
      actions = `<button type="button" class="va-btn" data-night aria-pressed="${night}">${icon(night ? "sun" : "moon", 18)}${esc(t(night ? "view.day" : "view.night"))}</button>` +
        (inside ? `<button type="button" class="va-btn va-primary" data-view="inside">${icon("door", 18)}${esc(t("view.enter"))}</button>` : "");
    } else if (viewMode === "plan") {
      const fl = SAH.Plan.floorsOf(state, C);
      if (!fl.includes(planFloor)) planFloor = "ground";
      actions = fl.length > 1 ? fl.map((f) => `<button type="button" class="va-btn ${planFloor === f ? "is-active" : ""}" data-floor="${f}">${esc(SAH.Plan.floorName(f, SAH.lang()))}</button>`).join("") : "";
      const p = SAH.Plan.svg(state, C, planFloor, SAH.lang());
      $("viewer-plan").innerHTML = `<div class="plan-title">${esc(SAH.Plan.floorName(planFloor, SAH.lang()))} · ${p.total.toFixed(0)} ${esc(t("unit.m2"))}${planFloor === "mansard" ? ` (≈${Math.round(p.total * 0.55)} ${esc(t("unit.m2"))} ${esc(t("plan.fullHeight"))})` : ""}</div><div class="plan-svg">${p.svg}</div>`;
    } else if (viewMode === "inside") {
      if (room === "pool" && !(state.pool && state.poolPlace === "indoor")) room = "living";
      const iv = SAH.Interior3D.getView ? SAH.Interior3D.getView() : "eye";
      actions = `<span class="va-group">${["eye", "top"].map((v) => `<button type="button" class="va-btn ${iv === v ? "is-active" : ""}" data-iview="${v}">${esc(t("view." + v))}</button>`).join("")}</span>` +
        ["living", "bedroom", "bathroom"].concat(state.pool && state.poolPlace === "indoor" ? ["pool"] : [])
          .map((r) => `<button type="button" class="va-btn ${room === r ? "is-active" : ""}" data-room="${r}">${esc(t("room." + r))}</button>`).join("") +
        `<button type="button" class="va-btn va-primary" data-view="3d">${icon("house", 18)}${esc(t("view.exit"))}</button>`;
    }
    $("viewer-actions").innerHTML = actions;
    $("viewer-actions").hidden = !actions;
    if (viewMode === "inside" && hasInside) SAH.Interior3D.update(state, C, room);

    if (!photosEl.hidden) {
      const n = p.photos;
      photoIdx = Math.min(photoIdx, n - 1);
      photosEl.innerHTML = `
        <div class="main">${cfg.demoMode ? `<span class="badge">${esc(t("projects.demo"))}</span>` : ""}
          <img src="demo-photos/${p.id}-${photoIdx + 1}.jpg" alt="${esc(L(p.label))}"></div>
        <div class="thumbs">${Array.from({ length: n }, (_, k) => `
          <button type="button" data-photo="${k}" class="${k === photoIdx ? "is-active" : ""}" aria-label="${k + 1}"><img src="demo-photos/${p.id}-${k + 1}.jpg" alt="" loading="lazy"></button>`).join("")}</div>`;
    }
    if (has3d) SAH.House3D.update(state, C);
  }

  let hintDone = false;
  function initViewer() {
    has3d = !!(window.SAH.House3D && SAH.House3D.init($("viewer-canvas"), () => {
      hintDone = true;
      $("viewer-hint").style.opacity = "0";
    }));
    if (!has3d) {
      viewMode = "photos";
      $("viewer-canvas").innerHTML = `<div class="viewer-fallback">${esc(t("cfg.no3d"))}</div>`;
    }
    $("viewer-hint").innerHTML = `${icon("rotate")}<span data-i18n="cfg.hint3d">${esc(t("cfg.hint3d"))}</span>`;
  }

  // ---------------- Modal ----------------
  function openModal() {
    const text = buildEmail();
    $("modal-title").textContent = t("modal.title");
    $("modal-x").innerHTML = icon("close");
    $("modal-body").innerHTML = `<p>${esc(t("modal.text"))}</p><pre class="email-preview">${esc(text)}</pre>`;
    $("modal-foot").innerHTML = `
      <button type="button" class="btn btn-outline" id="copy-btn">${icon("copy", 18)}${esc(t("modal.copy"))}</button>
      <button type="button" class="btn btn-primary" data-close>${esc(t("modal.close"))}</button>`;
    $("copy-btn").onclick = async () => {
      try { await navigator.clipboard.writeText(text); $("copy-btn").textContent = t("modal.copied"); } catch (e) { /* clipboard blocked */ }
    };
    $("modal").hidden = false;
    $("copy-btn").focus();
  }
  function closeModal() { $("modal").hidden = true; }

  function notice(titleKey, textKey) {
    $("modal-title").textContent = t(titleKey);
    $("modal-x").innerHTML = icon("close");
    $("modal-body").innerHTML = `<p>${esc(t(textKey))}</p>`;
    $("modal-foot").innerHTML = `<button type="button" class="btn btn-primary" data-close>${esc(t("modal.close"))}</button>`;
    $("modal").hidden = false;
  }

  let sending = false;
  async function send() {
    if (cfg.sendMode === "demo") return openModal();
    if (!SAH.canSend()) return notice("send.soonTitle", "send.soonText");
    if (sending) return;
    sending = true;
    notice("send.sending", "send.sending");
    $("modal-foot").innerHTML = "";
    const text = buildEmail();
    const ok = await SAH.sendRequest(text.split("\n")[0], text, state.name || cfg.companyName);
    sending = false;
    if (ok) notice("send.okTitle", "send.okText");
    else notice("send.errTitle", "send.errText");
  }

  // ---------------- Events ----------------
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-set],[data-toggle],[data-multi],[data-stepper],[data-goto],[data-next],[data-back],[data-view],[data-photo],[data-close],[data-reset],[data-cur],[data-room],[data-night],[data-floor],[data-mgterm],[data-iview]");
    if (!el || el.disabled) return;

    if (el.hasAttribute("data-close")) return closeModal();
    if (el.hasAttribute("data-cur")) {
      currency = el.getAttribute("data-cur");
      try { localStorage.setItem("sah.cur", currency); } catch (err) { /* ignore */ }
      shownTotal = null;
      return render();
    }
    if (el.hasAttribute("data-view")) { viewMode = el.getAttribute("data-view"); autoInside = false; return renderViewer(); }
    if (el.hasAttribute("data-room")) { room = el.getAttribute("data-room"); return renderViewer(); }
    if (el.hasAttribute("data-iview")) { SAH.Interior3D.setView(el.getAttribute("data-iview")); return renderViewer(); }
    if (el.hasAttribute("data-floor")) { planFloor = el.getAttribute("data-floor"); return renderViewer(); }
    if (el.hasAttribute("data-mgterm")) { state.mTerm = +el.getAttribute("data-mgterm"); return render(); }
    if (el.hasAttribute("data-night")) { SAH.House3D.setNight(!SAH.House3D.isNight()); return renderViewer(); }
    if (el.hasAttribute("data-photo")) { photoIdx = +el.getAttribute("data-photo"); return renderViewer(); }
    if (el.hasAttribute("data-goto")) return goTo(el.getAttribute("data-goto"));
    if (el.hasAttribute("data-reset")) {
      state = clone(C.defaults); furthest = 0; errors = {};
      try { localStorage.removeItem(KEY); } catch (err) { /* ignore */ }
      return goTo("service");
    }

    const vs = visibleSteps();
    const i = curIndex();
    if (el.hasAttribute("data-back")) return goTo(vs[Math.max(0, i - 1)].id);
    if (el.hasAttribute("data-next")) {
      if (vs[i].id === "summary") {
        const contact = C.steps.find((s) => s.id === "contact");
        if (!validate(contact)) return goTo("contact");
        return send();
      }
      if (!validate(vs[i])) {
        render();
        const first = document.querySelector(".field-error");
        if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      const nvs = visibleSteps();
      return goTo(nvs[Math.min(nvs.length - 1, curIndex() + 1)].id);
    }

    if (el.hasAttribute("data-set")) {
      const id = el.getAttribute("data-set"), val = el.getAttribute("data-val");
      if (id === "project") applyProject(val);
      else state[id] = val;
      // House class fills in a coherent set of materials (each can still be changed later).
      if (id === "quality" && CLASS_PRESETS[val]) Object.assign(state, CLASS_PRESETS[val], { facadeTouched: false });
      // The facade follows the wall stone until the client picks a facade on purpose.
      if (id === "walls" && !state.facadeTouched) state.facade = WALL_TO_FACADE[val] || state.facade;
      if (id === "facade") state.facadeTouched = true;
      if (id === "poolPlace" && val === "indoor") room = "pool";
      // Show the room where the change is visible.
      if (id === "bathStyle") room = "bathroom";
      if (["kitchenStyle", "stairs", "stairsMat"].includes(id)) room = "living";
      if (id === "roofShape" && !(val === "hip" || val === "gable")) state.roofMaterial = state.roofMaterial || "metal";
      delete errors[id];
    } else if (el.hasAttribute("data-toggle")) {
      const id = el.getAttribute("data-toggle");
      state[id] = !state[id];
    } else if (el.hasAttribute("data-multi")) {
      const id = el.getAttribute("data-multi"), val = el.getAttribute("data-val");
      const arr = new Set(state[id] || []);
      arr.has(val) ? arr.delete(val) : arr.add(val);
      state[id] = [...arr];
    } else if (el.hasAttribute("data-stepper")) {
      const id = el.getAttribute("data-stepper"), f = fieldById(id);
      state[id] = Math.min(f.max, Math.max(f.min, (+state[id] || 0) + +el.getAttribute("data-delta")));
    }
    render();
  });

  document.addEventListener("change", (e) => {
    const el = e.target;
    if (el.matches("[data-check]")) { state[el.getAttribute("data-check")] = el.checked; render(); }
    if (el.matches("[data-num]")) {
      const f = fieldById(el.getAttribute("data-num"));
      const n = Math.round(+el.value || f.min);
      state[f.id] = Math.min(f.max, Math.max(f.min, n));
      render();
    }
  });

  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.matches("[data-mg]")) {
      const v = parseFloat(el.value);
      if (!isNaN(v)) { state[el.getAttribute("data-mg")] = el.type === "range" ? v : Math.min(40, Math.max(0, v)); save(); updateMortgageNumbers(); }
      return;
    }
    if (el.matches("[data-input]")) {
      const id = el.getAttribute("data-input");
      state[id] = el.value;
      if (errors[id]) { delete errors[id]; el.classList.remove("is-invalid"); const er = el.parentElement.querySelector(".field-error"); if (er) er.remove(); }
      save();
    }
    if (el.matches("[data-num]")) {
      const v = +el.value;
      const f = fieldById(el.getAttribute("data-num"));
      if (v >= f.min && v <= f.max) { state[f.id] = Math.round(v); save(); animateTotal(); if (has3d) SAH.House3D.update(state, C); }
    }
  });

  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("modal").hidden) closeModal(); });

  function setBannerHeight() {
    const b = $("demo-banner");
    document.documentElement.style.setProperty("--banner-h", b && !b.hidden ? b.offsetHeight + "px" : "0px");
  }

  document.addEventListener("DOMContentLoaded", () => {
    initViewer();
    render();
    setBannerHeight();
    window.addEventListener("resize", setBannerHeight);
  });
  SAH.onLang(() => { render(); setBannerHeight(); });

  // Exposed for testing in the browser console.
  SAH.cfgDebug = { get state() { return state; }, buildEmail };
})();
