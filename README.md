# Amur Construct website

Catalogue of 18 stone houses, 3D viewer and 3D home designer in Armenian, Russian and English. Served at https://amurconstruct.am

## Run

    npm install
    npm run serve         # preview at http://localhost:4173, closed for search engines
    npm test              # prices, languages, geometry, designer, pages and SEO
    npm run test:browser  # clicks through the running preview in Chrome, nothing is sent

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
| `src/lib/` | Designer state, calculator, floor sketches |
| `public/assets/` | Pictures, models and textures |
| `tools/` | Prepares textures, models and pictures of the houses |
| `legacy/` | The previous site, kept for reference, not published |

The areas of h186, h214 and h242 are not confirmed (`areaPending` in `houses.js`), so the site says so instead of showing a number.
The structure mode is an explanatory picture, not a construction project.

## Publishing

`.github/workflows/deploy.yml` tests, builds and publishes every change of `main`. GitHub Pages must use "GitHub Actions" as the source.
Rollback: tag `before-new-concept` with the source set back to "Deploy from a branch".

3D models, textures and sky: Poly Haven, CC0 (`raw/ph/CREDITS.md`).
