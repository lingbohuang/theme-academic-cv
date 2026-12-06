# Lingbo Huang — Personal Academic Website

Personal academic website for **Lingbo Huang** (Professor of Economics, Center for Economic Research, Shandong University), deployed on Netlify at [lingbohuang.com](https://lingbohuang.com).

## Architecture

- **Single data source**: [`data/site.yaml`](data/site.yaml) holds profile details, navigation links, working papers, peer-reviewed publications, BibTeX records, and CV entries.
- **Static generator**: [`scripts/build.mjs`](scripts/build.mjs) renders [`src/template.html`](src/template.html) into `public/index.html`, generates `.bib` endpoints under `public/bib/` and `public/publication/<slug>/cite.bib`, writes Netlify `_redirects`, `sitemap.xml`, and `robots.txt`, and copies `static/` (including all files in `static/uploads/`).
- **Styling & interactivity**: [`static/css/styles.css`](static/css/styles.css) and [`static/js/app.js`](static/js/app.js) provide the Swiss Editorial Index layout, automatic light/dark mode (`prefers-color-scheme` with manual `Auto / Light / Dark` cycle), topic filtering, `Status` vs. `Topic` grouping, live search, and inline abstract/BibTeX drawers.

## Local Development

```bash
npm install
npm run build
npm run preview
```

Then open [http://localhost:8080](http://localhost:8080).

## Updating Content

1. **Add a paper PDF, appendix, or dataset**: Place the file in `static/uploads/`.
2. **Add or edit a working paper or publication**: Edit [`data/site.yaml`](data/site.yaml) under `workingPapers` or `publications`. Local `/uploads/...` paths are verified at build time; missing files fail `npm run build`.
3. **Update CV**: Replace `static/uploads/cv.pdf` and, if needed, update `cvSections` or `ledgerRows` in [`data/site.yaml`](data/site.yaml).

## Deployment

Netlify automatically runs `npm run build` and publishes `public/` (configured in [`netlify.toml`](netlify.toml)). Pushing to a non-`main` branch creates a Netlify Deploy Preview URL; merging to `main` updates [lingbohuang.com](https://lingbohuang.com).
