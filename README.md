# Amur Construct website

Two services in Armenian, Russian and English: houses (18 stone houses, 3D viewer, 3D home designer) and apartment renovation (81 residential complexes, 645 flats, three finish styles in 3D). Served at https://amurconstruct.am

## Run

    npm install
    npm run serve         # preview at http://localhost:4173, closed for search engines
    npm test              # prices, languages, geometry, designer, pages and SEO
    npm run test:browser  # clicks through the running preview in Chrome, nothing is sent
    npm run test:flats    # 3D of the apartments: every mode, memory, lost graphics, phone
    node tools/urls.mjs http://localhost:4175 <live build> table.csv   # every address: code, language, search settings
    node tools/speed.mjs /  # page speed on an emulated slow phone

`npm run build` makes a preview in `dist/`, `npm run build:live` the public version with sitemap and CNAME.

## Where things are

| Path | What |
|---|---|
| `src/data/prices.json` | All prices. Edit at `/admin/`. `demo: false` removes the "sample price" labels |
| `src/data/houses.js`, `options.js`, `site.js` | Houses, designer options, contacts and form key |
| `src/i18n/` | Texts, always in the order Armenian, Russian, English |
| `src/pages/`, `src/styles/` | Page templates and styles |
| `src/client/` | Browser scripts |
| `src/3d/`, `src/geometry/` | 3D viewer, materials, plants, furniture and house geometry |
| `src/renovation/` | Apartments: 3D engine, flat model, markup of the viewer |
| `src/data/renovation/` | Apartments: catalogue, layouts, `corrections.json`, `editorial.json` |
| `src/lib/` | Designer state, calculator, floor sketches |
| `public/assets/` | Pictures, models and textures |
| `tools/` | Prepares textures, models and pictures of the houses |
| `legacy/` | The previous site, kept for reference, not published |

The areas of h186, h214 and h242 are not confirmed (`areaPending` in `houses.js`), so the site says so instead of showing a number.
The structure mode is an explanatory picture, not a construction project.

## Apartment renovation

`src/data/renovation/index.json`, `projects/` and `interiors.json` come from the source package and are not edited by hand: `node tools/renovation.mjs <package>` brings them in together with the pictures.

- `corrections.json`: changes made after comparing the layouts with the developers' drawings. `r` rooms, `b` bedrooms, `e` entrance (room, side), `area`, `fit` (real size of the model, not shown), `differs` (the page says that the sketch differs from the drawing, `balcony`: only the balcony does).
- `editorial.json`: one line per complex. `status: "ready"` opens the page for search engines and needs `sourceChecked`, the date when a person compared the numbers with the developer's page. `drawingRights: true` only with the developer's permission.
- The drawings live in `public/assets/renovation/plans/`. The folder is not in git and is left out of the public build: without `drawingRights` the site links to the original. Without the folder everything else works.
- Only NovaVan 62.2 m² and Allur 1.7 have pictures made from their own model. All other pictures are labelled as finish ideas.

## Publishing

`.github/workflows/deploy.yml` tests, builds and publishes every change of `main`. GitHub Pages must use "GitHub Actions" as the source.
Rollback: tag `before-new-concept` with the source set back to "Deploy from a branch".

3D models, textures and sky: Poly Haven, CC0 (`raw/ph/CREDITS.md`).
