# beardmoredevelopment.com

Small static site. Astro, plain CSS and a little TypeScript, served by GitHub Pages. It makes no requests to any other site: the fonts are served from `src/fonts/`.

The home page is laid out as a drawing set: five sheets (intro, services, work, about, contact), each with a figure. One three.js model moves between the figures and rebuilds itself into each one.

## Pages

| URL | Source |
| --- | --- |
| `/` | `src/pages/index.astro`: every section, with the ids `intro`, `services`, `websites`, `work`, `about` and `contact` |
| 404 | `src/pages/404.astro` |
| `/services/`, `/services/<slug>/`, `/work/`, `/about/`, `/contact/` | The addresses of the old multi-page site. Each is a small page (`src/layouts/Redirect.astro`) that sends the reader to the matching section of the home page. |

`src/layouts/Base.astro` holds the `<head>`, the header and the title-block footer. All styling is in `src/styles/global.css`; the colours are the custom properties at the top, with a light and a dark set. The page follows the device setting until the visitor uses the switch in the header, which saves the choice in the browser as `bd-theme`.

## The drawings

`src/scripts/drawing.ts` is the entry point. `page.ts` runs the page behaviour (the services slider, the sheet number, the copy-address buttons) and `model.ts` draws the model. `model.ts` and three.js are only fetched where WebGL works and data saving is off; `three.ts` lists the parts of three.js that are used. Each figure names a model state: the captions and descriptions are in `src/data/figures.ts` and the states are the `STATES` in `model.ts`. A figure moves for a few seconds after it is built and then rests, and nothing is drawn while nothing changes. Until the model has drawn, and without WebGL or JavaScript, the intro shows a static SVG diagram. On screens narrower than 960px the canvas sits inside the current figure; on wider screens it is fixed behind the page and follows the figure.

## Copy

All wording lives in `src/data/`:

- `site.ts`: site-wide text (nav, email, footer), the intro, the websites band, about, contact and the 404 page. `profiles` and `legal` are empty; filling them in shows profile links in About and a line in the footer. Hours, reply time and price can be added to `contact.how`.
- `services.ts`: the four services. Each is a slide in the Services section. A fifth would also need an entry in `serviceFigures` and a model state.
- `work.ts`: the case studies, and the employment history in short. The staircase drawing has one step per role.
- `figures.ts`: the figure captions.

The websites band links to the sites in `websites.examples` in `site.ts`.

## Commands

```sh
npm install
npm run dev      # local dev server
npm run build    # build to dist/, then check it (see below)
npm run preview  # serve the built site
npm run check    # type-check
npm test         # browser tests against dist/, so build first
```

The first time, `npx playwright install chromium` fetches the browser for the tests.

## The check on private strings

`npm run build` ends with `scripts/check-dist.mjs`. It fails on broken links, and on a list of strings that must never be published. This repository is public, so the list is not in it. It comes from one of:

- `.banned-strings`, an untracked file beside `package.json`, with one word or run of digits per line;
- the `BANNED_STRINGS` environment variable, with the same contents.

Without a list the build fails, rather than publishing unchecked. The one exception is a pull request on GitHub, where Dependabot has no access to the secret: only the links are checked there, and nothing is published.

## Publishing

`.github/workflows/deploy.yml` type-checks, builds and tests every pull request, and publishes `main` to GitHub Pages. It needs two settings in the repository, once:

1. Settings > Secrets and variables > Actions: a secret called `BANNED_STRINGS` with the list.
2. Settings > Pages > Source: "GitHub Actions". Check that the custom domain is still beardmoredevelopment.com.

Until the second is done, `./deploy.sh` publishes the latest commit on `main` from this machine to the `gh-pages` branch. Delete it afterwards.

## Sister site

[matthewbeardmore.com](https://github.com/BeardmoreDevelopment/matthewbeardmore.com) is the other half of the pair. That one is the CV and this one sells contract work and websites. The facts about each role live there, in `src/data/roles.ts`; this site retells a few of them. Kept the same on purpose: the `name()` wordmark, the accent colours, `//` labels, the email, copy and address row, British English, and typographic apostrophes. The typefaces, background and concept are different on purpose. `scripts/check-dist.mjs`, `deploy.sh` and the workflow are identical copies: change both.
