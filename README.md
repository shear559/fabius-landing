<p>
  <img src=".github/assets/readme-banner.webp" alt="Fabius Website — A working method for AI agents" width="100%" />
</p>

# Fabius Website

<p>
  <img src=".github/assets/tech-javascript.svg" alt="JavaScript" height="30" />
  <img src=".github/assets/tech-html5.svg" alt="HTML5" height="30" />
  <img src=".github/assets/tech-css.svg" alt="CSS" height="30" />
</p>


The public website for [Fabius](https://github.com/shear559/fabius), a coordinated working method for AI agents.

[Website](https://fabius-landing.vercel.app)

The site explains the method, shows the skill hierarchy and directs visitors to installation, research and support. The routing animation illustrates three tasks. The prompts and skill assignments are local examples. The demo sends no requests to AI models.

## Implementation

The website uses authored HTML, CSS and JavaScript with an original beetle-based visual identity, local assets and motion modules. It has no application build step, account system or AI inference backend.

Provider and model marks describe compatibility context; they do not establish partnership or restrict Fabius to a fixed model list.

## Run locally

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080`.

## Source guide

| Area | Purpose |
| --- | --- |
| `index.html` | Main product page |
| `styles.css`, `skills.css` | Shared typography and layout, then reference page styles |
| `assets/landing/v3/layout.css`, `showcase.css` | Landing page layout, typography, motion and responsive components |
| `assets/landing/v3/app.js` | Navigation, disclosures, routing animation and installation tabs |
| `assets/landing/v3/network.js` | Interactive beetle network, task diagrams and closing illustration |
| `assets/landing/v3/showcase.js` | Scrollable model carousel |
| `skills.html` | Searchable guide to the router, core and specialists |
| `assets/` | Original artwork and supporting media |
| `privacy.html`, `terms.html`, `support.html` | Supporting public pages |
| `vercel.json` | Hosting and response configuration |

[DESIGN.md](DESIGN.md) records the visual direction. Keep product claims and paper references aligned with the source Fabius repository.

## Verification

```sh
node --test _checks/*.test.mjs
PROTECTION_BASE_URL=https://fabius-landing.vercel.app node --test _checks/protection.test.mjs
```

The first command runs offline. The second checks the deployed site, including search and retrieval access. Verify both Vercel project routes and `vercel.json` when changing crawler rules. An older project route can override the allow rules advertised by `robots.txt`.

Keep CSS and script cache keys in sync across pages. The preload for `network.js` must exactly match its deferred script URL. Refresh the content keys in `index.html` when editing files under `assets/landing/v3/` because the asset directory uses immutable caching. Rubik uses a Latin subset for the English pages and the original family for other scripts. Both files use the license in `assets/fonts/rubik/OFL.txt`.

Also inspect navigation, responsive layouts, keyboard access, reduced-motion behavior and public links in a browser. The automated protection checks do not verify that the website's demonstrations execute real agent tasks.

Original artwork and third-party materials retain their respective rights.
