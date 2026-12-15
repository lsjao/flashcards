# AI 222 Crackdown Reviewer

A static, one-page, 3-hour exam reviewer for AI 222: Autoencoders, VAE, GAN, and Diffusion and Flow Matching.
All content comes from the course study notes and lives in `data.js`.

## Tabs
- **Plan**: a 3-hour schedule with checkboxes and links to filtered views.
- **Glossary**: searchable term cards (14 to 15 per topic).
- **Formulas**: name on the front; equation, symbols and when to use it on the back (6 per topic).
- **Derivations**: 2 per topic, one step per click, each with a justification. Steps the notes label "derived" carry a badge.
- **Concepts**: 10 how/why questions per topic; "Compare" chips mark cross-topic questions.
- **Formula Sheet**: every formula on one printable page.

## Keys
`Space` flip or reveal next step, `←` `→` move, `H` mark Hard. Hard marks and plan ticks are saved in localStorage.

## Run locally
Open `index.html` in a browser. Content loads via a `<script>` tag, so no server is needed. KaTeX loads from jsDelivr, so math needs an internet connection.

## Deploy on GitHub Pages
1. Create a new public repository on GitHub.
2. Upload all files (`index.html`, `style.css`, `app.js`, `data.js`, `.nojekyll`, `README.md`) to the root of `main`.
3. Settings → Pages → Build and deployment → Deploy from a branch → `main` → `/ (root)` → Save. The site appears at `https://<user>.github.io/<repo>/` within a minute or two.

## Editing content
Edit `data.js`. Write LaTeX inside `` R`...` `` (an alias for `String.raw`) so backslashes survive, and avoid writing a dollar sign directly followed by `{`.
