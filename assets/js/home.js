// Landing page: renders projects (with demo "from" prices), why-us, services, extras,
// contacts and the "request a call" dialog from catalog.js / prices.js.
(function () {
  const C = window.SAH_CATALOG;
  const cfg = window.SAH_CONFIG;
  const { t, L, icon } = SAH;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (id) => document.getElementById(id);

  function floorsLabel(f) { return t("floors." + f); }

  function render() {
    document.querySelectorAll(".logo-mark").forEach((el) => (el.innerHTML = icon("house")));

    // Social network icons (menu + footer); links come from config.js → social.
    const SOC = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", facebook: "Facebook" };
    const socHtml = Object.keys(SOC).filter((k) => cfg.social && cfg.social[k]).map((k) =>
      `<a href="${esc(cfg.social[k])}" target="_blank" rel="noopener" aria-label="${SOC[k]}" title="${SOC[k]}">${icon(k)}</a>`).join("");
    document.querySelectorAll("[data-socials]").forEach((el) => (el.innerHTML = socHtml));
    const mb = $("menu-btn");
    if (mb) { mb.innerHTML = icon(document.body.classList.contains("menu-open") ? "close" : "menu"); mb.setAttribute("aria-label", t("nav.menu")); }

    $("hero-feats").innerHTML = [
      ["cube", "hero.f1"], ["check", "hero.f2"], ["shield", "hero.f3"]
    ].map(([i, k]) => `<span>${icon(i)}${esc(t(k))}</span>`).join("");

    document.querySelectorAll("[data-demo-badge]").forEach((b) => (b.hidden = !cfg.demoMode));

    const demoPrices = window.SAH_PRICES && SAH_PRICES.demo;
    $("projects-grid").innerHTML = C.projects
      .filter((p) => p.photos > 0)
      .map((p) => {
        const from = SAH.projectFrom ? SAH.projectFrom(p, C) : 0;
        return `
        <article class="card project-card">
          <div class="media">
            ${cfg.demoMode ? `<span class="badge">${esc(t("projects.demo"))}</span>` : ""}
            <img src="${SAH.projectImg(p.id)}" alt="${esc(L(p.label))}" loading="lazy" onerror="this.style.display='none'">
          </div>
          <div class="body">
            <h3>${esc(L(p.label))}</h3>
            <div class="meta"><span>${p.area} ${esc(t("unit.m2"))}</span><span>${esc(floorsLabel(p.floors))}</span></div>
            <p class="desc">${esc(L(p.desc))}</p>
            ${from ? `<div class="card-price"><span>${esc(t("price.from"))}</span> <strong>${esc(SAH.money(from, "AMD"))}</strong>${demoPrices ? `<span class="pb-demo">${esc(t("price.demo"))}</span>` : ""}</div>` : ""}
            <a class="btn btn-outline" href="configurator.html?project=${p.id}">${esc(t("projects.choose"))}</a>
          </div>
        </article>`;
      }).join("");

    $("why-grid").innerHTML = [["house", "w1"], ["brush", "w2"], ["check", "w3"], ["cube", "w4"], ["shield", "w5"]].map(([i, k]) => `
      <div class="card service-card">
        <div class="ico-wrap">${icon(i)}</div>
        <h3>${esc(t("why." + k))}</h3>
        <p>${esc(t("why." + k + "t"))}</p>
      </div>`).join("");

    $("services-grid").innerHTML = C.services.map((s) => `
      <div class="card service-card">
        <div class="ico-wrap">${icon(s.icon)}</div>
        <h3>${esc(L(s.label))}</h3>
        <p>${esc(L(s.desc))}</p>
      </div>`).join("");

    // Showcase the plot & tech options so visitors see what the configurator offers.
    const showcase = [];
    C.steps.filter((st) => st.id === "plot" || st.id === "tech").forEach((st) =>
      st.fields.forEach((f) => { if (f.icon) showcase.push(f); }));
    $("extras-grid").innerHTML = showcase.slice(0, 12).map((f) => `
      <div class="extra"><div class="ico-wrap">${icon(f.icon)}</div>${esc(L(f.label))}</div>`).join("");

    $("contacts-list").innerHTML = `
      <a class="contact-item" href="tel:${esc(cfg.phone.replace(/\s/g, ""))}">${icon("phone")}<span><small>${esc(L({ hy: "Հեռախոս", ru: "Телефон", en: "Phone" }))}</small><strong>${esc(cfg.phone)}</strong></span></a>
      <a class="contact-item" href="mailto:${esc(cfg.email)}">${icon("mail")}<span><small>Email</small><strong>${esc(cfg.email)}</strong></span></a>
      <div class="contact-item">${icon("pin")}<span><small>${esc(L({ hy: "Հասցե", ru: "Адрес", en: "Address" }))}</small><strong>${esc(L(cfg.address))}</strong></span></div>`;
    $("footer-addr").textContent = L(cfg.address);
  }

  // ---------------- "Request a call" dialog (demo: shows what the company would receive) ----------------
  const nameL = { hy: "Անուն", ru: "Имя", en: "Name" };
  const phoneL = { hy: "Հեռախոս", ru: "Телефон", en: "Phone" };

  function openCall() {
    $("call-x").innerHTML = icon("close");
    $("call-body").innerHTML = `
      <p>${esc(t("call.text"))}</p>
      <div class="field"><label for="call-name">${esc(L(nameL))}</label><input id="call-name" type="text" autocomplete="name"></div>
      <div class="field"><label for="call-phone">${esc(L(phoneL))} <span style="color:var(--accent)">*</span></label><input id="call-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+374 __ ___ ___"><div class="field-error" id="call-err" hidden></div></div>`;
    $("call-foot").innerHTML = `<button type="button" class="btn btn-primary" id="call-send" style="flex:1">${esc(t("call.send"))}</button>`;
    $("call-send").onclick = () => {
      const phone = $("call-phone").value.trim();
      if (phone.replace(/\D/g, "").length < 8) {
        $("call-err").textContent = t("cfg.phoneInvalid");
        $("call-err").hidden = false;
        $("call-phone").classList.add("is-invalid");
        return;
      }
      const name = $("call-name").value.trim() || "—";
      const text = `${t("call.btn", cfg.emailLang)} — ${cfg.companyName}\n${L(nameL, cfg.emailLang)}: ${name}\n${L(phoneL, cfg.emailLang)}: ${phone}`;
      const done = (title, body) => {
        $("call-body").innerHTML = body;
        $("call-foot").innerHTML = `<button type="button" class="btn btn-primary" data-close-call>${esc(t("modal.close"))}</button>`;
        document.querySelector("#call-modal h3").textContent = title;
      };
      if (cfg.sendMode === "demo") return done(t("modal.title"), `<p>${esc(t("modal.text"))}</p><pre class="email-preview">${esc(text)}</pre>`);
      $("call-send").disabled = true;
      $("call-send").textContent = t("send.sending");
      SAH.sendRequest(text.split("\n")[0], text, name).then((ok) =>
        done(t(ok ? "send.okTitle" : "send.errTitle"), `<p>${esc(t(ok ? "send.okText" : "send.errText"))}</p>`));
    };
    document.querySelector("#call-modal h3").textContent = t("call.title");
    $("call-modal").hidden = false;
    setTimeout(() => { const n = $("call-name"); if (n) n.focus(); }, 30);
  }

  // ---------------- Mobile menu ----------------
  function setMenu(open) {
    const m = $("mobile-menu"), b = $("menu-btn");
    if (!m || !b) return;
    m.hidden = !open;
    document.body.classList.toggle("menu-open", open);
    b.setAttribute("aria-expanded", open ? "true" : "false");
    b.innerHTML = icon(open ? "close" : "menu");
  }

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-callback]")) openCall();
    if (e.target.closest("[data-close-call]")) $("call-modal").hidden = true;
    if (e.target.closest("#menu-btn")) setMenu($("mobile-menu").hidden);
    else if (e.target.closest("#mobile-menu a")) setMenu(false);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { $("call-modal").hidden = true; setMenu(false); } });
  window.addEventListener("resize", () => { if (window.innerWidth > 1240) setMenu(false); });

  document.addEventListener("DOMContentLoaded", render);
  SAH.onLang(render);
})();
