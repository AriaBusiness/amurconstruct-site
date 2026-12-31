// DEMO prices — invented for the prototype, NOT real company prices.
// Replace with the team's numbers (see prices-template.xlsx) before launch.
// All amounts in AMD. "perM2" = per m² of total house area.
window.SAH_PRICES = {
  demo: true,
  usdRate: 390, // fixed demo rate; production should load the Central Bank of Armenia rate daily

  // DEMO mortgage terms — real bank conditions were NOT checked; replace with partner bank terms.
  mortgage: { rate: 12, downMin: 10, down: 30, terms: [5, 10, 15, 20, 25], term: 15 },

  service: { turnkey: 320000, shell: 180000, renovation: 95000 }, // per m²

  perM2: {
    walls: { tuff: 0, basalt: 14000, block: -12000, brick: 6000 },
    roofShape: { hip: 0, gable: -4000, flat: 7000, flatUsable: 22000 },
    roofMaterial: { metal: 0, soft: 5000, ceramic: 11000 },
    windows: { pvc: 0, alu: 7000, panoramic: 16000 },
    finish: { standard: 0, comfort: 45000, premium: 115000 }
  },

  // per m² of facade (estimated from house area and floors)
  facade: { plaster: 9000, tuff: 24000, tuffBlack: 27000, tuffYellow: 25000, basalt: 32000, travertine: 36000, brick: 19000, ventilated: 29000, wood: 26000, combined: 22000 },

  heating: { gas: 2600000, floor: 19000 /* per m² */, heatpump: 6800000, fireplace: 1900000 },

  fixed: {
    acPerRoom: 480000,
    basementPerM2: 210000, // per m² of footprint
    cellar: 2900000,
    extraBathroom: 1300000,
    pool: { "6x3": 9200000, "8x4": 13800000, "10x5": 19500000 },
    poolHeat: 2300000,
    poolCover: 1700000,
    garage: { none: 0, carport: 2500000, g1: 7800000, g2: 11900000, g3: 16200000, under: 9800000 },
    gazebo: 3300000, sauna: 5600000, terrace: 4300000, irrigation: 1450000,
    solar: 4900000, smart: 2700000, cctv: 980000, alarm: 690000, ev: 790000
  },

  // Plot ("территория"): site preparation per m² of plot, terrain surcharge as a share of the base build,
  // utility connections, and per-metre / per-m² prices that grow with the plot size.
  land: {
    prepPerM2: 2500,
    terrain: { flat: 0, slope: 0.08, steep: 0.18 },
    utilities: { connected: 0, partial: 2500000, none: 6500000 }
  },
  fencePerM: { stoneMetal: 85000, stone: 120000, wood: 55000, picket: 45000, profile: 30000 },
  landscapePerM2: { armenian: 6500, modern: 5500, english: 6000, mediterranean: 6200 },
  irrigationPerM2: 1800,
  ventPerM2: 14000,
  laundry: 1900000,
  poolIndoor: 16000000, // pool hall in the basement: structure, waterproofing, dehumidification

  kitchenType: { open: 4500000, closed: 8900000, tonir: 7400000 },
  kids: { kidsPlayset: 1600000, kidsSandbox: 350000, kidsTrampoline: 650000, kidsHouse: 1200000, surface: 900000 },
  landscapeStyle: { armenian: 5600000, modern: 4200000, english: 4700000, mediterranean: 5100000 },
  fenceType: { stoneMetal: 8400000, stone: 11500000, wood: 6200000, picket: 4800000, profile: 3900000 },
  lights: { lightPath: 950000, lightFacade: 1100000, lightTrees: 700000, lightGarland: 450000 },
  poolShape: { rect: 0, lshape: 3500000, jacuzzi: 4800000 },
  poolLight: 600000,
  waterFeatures: { fountain: 1800000, pond: 3200000, waterfall: 2600000 },

  interior: {
    floorMat: { parquet: 22000, laminate: 9000, porcelain: 16000, marble: 38000 },          // per m²
    wallFinish: { paintWhite: 0, paintGreige: 0, paintSage: 0, microcement: 9000, woodPanel: 21000 }, // per m²
    kitchenStyle: { light: 3900000, dark: 4300000, oak: 5200000 },
    stairs: { straight: 1800000, lshape: 2600000, spiral: 3200000 },
    stairsMat: { wood: 1, concreteWood: 1.25, metalGlass: 1.6 },                             // multiplier
    bathStyle: { marble: 2400000, slate: 2100000, woodConcrete: 1900000 }                      // per bathroom
  }
};

(function () {
  window.SAH = window.SAH || {};
  const P = window.SAH_PRICES;
  const FLOOR_FACTOR = { "1": 1, mansard: 1.55, "2": 1.9 };
  const FACADE_K = { "1": 1.0, mansard: 0.9, "2": 0.8 };

  // Estimate for a configurator state. Only fields visible for the chosen service count.
  // Returns { total, lines: [{ key, amount }] } — keys are field ids, labels are added by the UI.
  SAH.estimate = function (s, catalog) {
    const visible = new Set();
    catalog.steps.forEach((st) => {
      if (st.showIf && !st.showIf(s)) return;
      st.fields.forEach((f) => { if (!f.showIf || f.showIf(s)) visible.add(f.id); });
    });
    const area = Math.max(30, +s.area || 0);
    const floors = s.floors || "1";
    const lines = [];
    const add = (key, amount) => { if (amount) lines.push({ key, amount: Math.round(amount) }); };
    const plot = Math.max(150, +s.plotArea || 800);
    const footprint = area / (FLOOR_FACTOR[floors] || 1);
    const garden = Math.max(0, plot - footprint - 80);
    const perimeter = 4 * Math.sqrt(plot);

    const base = area * (P.service[s.service || "turnkey"] || 0);
    add("base", base);
    if (visible.has("plotArea")) {
      add("land:prep", plot * P.land.prepPerM2);
      add("land:terrain", base * (P.land.terrain[s.terrain] || 0));
      add("land:utilities", P.land.utilities[s.utilities] || 0);
    }
    ["walls", "roofShape", "roofMaterial", "windows", "finish"].forEach((k) => {
      if (visible.has(k)) add(k, area * (P.perM2[k][s[k]] || 0));
    });
    if (visible.has("facade")) add("facade", area * (FACADE_K[floors] || 1) * (P.facade[s.facade] || 0));
    if (visible.has("heating")) (s.heating || []).forEach((h) => add("heating:" + h, h === "floor" ? area * P.heating.floor : P.heating[h]));
    if (s.ac) add("ac", ((+s.bedrooms || 1) + 1) * P.fixed.acPerRoom);
    if (visible.has("basement") && s.basement) add("basement", (area / (FLOOR_FACTOR[floors] || 1)) * P.fixed.basementPerM2);
    if (s.cellar) add("cellar", P.fixed.cellar);
    if ((+s.bathrooms || 1) > 1) add("bathrooms", ((+s.bathrooms || 1) - 1) * P.fixed.extraBathroom);
    // Interior (not for a shell build)
    if (visible.has("floorMat")) {
      const I = P.interior;
      add("floorMat", area * (I.floorMat[s.floorMat] || 0));
      add("wallFinish", area * (I.wallFinish[s.wallFinish] || 0));
      add("kitchenStyle", I.kitchenStyle[s.kitchenStyle] || 0);
      add("bathStyle", (+s.bathrooms || 1) * (I.bathStyle[s.bathStyle] || 0));
      if (visible.has("stairs")) add("stairs", (I.stairs[s.stairs] || 0) * (I.stairsMat[s.stairsMat] || 1));
    }
    if (s.garage && s.garage !== "none") add("garage", P.fixed.garage[s.garage]);
    if (s.kitchen) add("kitchen", P.kitchenType[s.kitchenType] || 0);
    if (s.kids) add("kids", P.kids.surface + ["kidsPlayset", "kidsSandbox", "kidsTrampoline", "kidsHouse"].reduce((a, k) => a + (s[k] ? P.kids[k] : 0), 0));
    if (s.landscape) add("landscape", garden * (P.landscapePerM2[s.landscapeStyle] || 0));
    if (s.pool) {
      const indoor = s.poolPlace === "indoor";
      add("pool", P.fixed.pool[s.poolSize] * (indoor ? 1.15 : 1) + (P.poolShape[s.poolShape] || 0) + (s.poolLight ? P.poolLight : 0) + (s.poolHeat ? P.fixed.poolHeat : 0) + (s.poolCover ? P.fixed.poolCover : 0));
      if (indoor) add("poolIndoor", P.poolIndoor);
    }
    if (s.laundry) add("laundry", P.laundry);
    if (s.vent) add("vent", area * P.ventPerM2);
    if (s.water) add("water", ["fountain", "pond", "waterfall"].reduce((a, k) => a + (s[k] ? P.waterFeatures[k] : 0), 0));
    if (s.fence) add("fence", perimeter * (P.fencePerM[s.fenceType] || 0));
    if (s.lighting) add("lighting", ["lightPath", "lightFacade", "lightTrees", "lightGarland"].reduce((a, k) => a + (s[k] ? P.lights[k] : 0), 0));
    if (s.irrigation) add("irrigation", garden * P.irrigationPerM2);
    ["gazebo", "sauna", "terrace", "solar", "smart", "cctv", "alarm", "ev"]
      .forEach((k) => { if (s[k]) add(k, P.fixed[k]); });

    const total = lines.reduce((sum, l) => sum + l.amount, 0);
    return { total: Math.round(total / 10000) * 10000, lines };
  };

  // Annuity mortgage: monthly payment for price, down payment %, years and yearly rate %.
  SAH.mortgage = function (price, downPct, years, ratePct) {
    const loan = Math.max(0, price * (1 - downPct / 100));
    const n = years * 12, r = ratePct / 100 / 12;
    const monthly = r > 0 ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n;
    return { loan, monthly, total: monthly * n, over: monthly * n - loan, down: price - loan };
  };

  // Starting price of a ready project (turnkey, default choices).
  SAH.projectFrom = function (project, catalog) {
    const s = Object.assign({}, catalog.defaults, {
      service: "turnkey", project: project.id, area: project.area, floors: project.floors, roofShape: project.roof,
      facade: "plaster", finish: "standard", heating: ["gas"], bathrooms: 1
    });
    return SAH.estimate(s, catalog).total;
  };

  // 41400000 → "41 400 000 AMD"; currency "USD" → "$106 150".
  SAH.money = function (amd, currency) {
    const nb = " ";
    const group = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, nb);
    if (currency === "USD") return "$" + group(Math.round(amd / P.usdRate / 50) * 50);
    return group(amd) + nb + "AMD";
  };
})();
