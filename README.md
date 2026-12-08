# beardmoredevelopment.com

Small static site. Astro, plain CSS and one client script, served by GitHub Pages.

The home page is laid out as a drawing set: five sheets (intro, services, work, about, contact), each with a figure. One three.js model moves between the figures and rebuilds itself into each one.

## Pages

| URL | Source |
| --- | --- |
| `/` | `src/pages/index.astro`: every section, with the ids `intro`, `services`, `websites`, `work`, `about` and `contact` |
| 404 | `src/pages/404.astro` |
| `/services/`, `/services/<slug>/`, `/work/`, `/about/`, `/contact/` | The addresses of the old multi-page site. Each is a small page (`src/layouts/Redirect.astro`) that sends the reader to the matching section of the home page. |

`src/layouts/Base.astro` holds the `<head>`, the header and the title-block footer. All styling is in `src/styles/global.css`; the colours are the custom properties at the top, with a light and a dark set. The page follows the device setting until the visitor uses the switch in the header, which saves the choice in the browser as `bd-theme`.

## The drawings

`src/scripts/drawing.js` runs the page behaviour (the services slider, the sheet number, the copy-address buttons) and draws the model. It loads three.js on demand through `src/scripts/three.js`, which lists the parts it uses. Each figure names a model state: the captions are in `src/data/figures.ts` and the states are the `STATES` in `drawing.js`. Without WebGL the intro shows a static SVG diagram and the other figures are hidden. On screens narrower than 960px the canvas sits inside the current figure; on wider screens it is fixed behind the page and follows the figure.

## Copy

All wording lives in `src/data/`:

- `site.ts`: site-wide text (nav, email, footer), the intro, the websites band, about, contact and the 404 page.
- `services.ts`: the four services. Each is a slide in the Services section. A fifth would also need an entry in `serviceFigures` and a model state.
- `work.ts`: the work history by employer. The staircase drawing has one step per role.
- `figures.ts`: the figure captions.

The websites band links to an example site, set as `websites.example` in `site.ts`. If its `href` is empty the name is shown without a link.

## Commands

- **Dev:** `npm install`, then `npm run dev`.
- **Build:** `npm run build` builds to `dist/` and then runs `scripts/check-dist.mjs`, which fails if the output contains a banned string or a broken internal link.
- **Type check:** `npm run check`.
- **Deploy:** `./deploy.sh` builds and force-pushes `dist/` to the `gh-pages` branch of `origin`. `public/CNAME` holds the domain.
