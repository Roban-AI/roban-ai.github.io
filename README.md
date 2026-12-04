# Roban AI

Official website: https://roban-ai.github.io/

## Develop locally

Use **`main` only** for development and integration. Do not create a `dev` branch.

The site is plain HTML, CSS and JavaScript; no package installation is required.

```sh
python3 scripts/build-site.py
python3 scripts/build-loei.py
python3 scripts/validate-site.py
python3 -m http.server 8767 --bind 127.0.0.1
```

Open http://127.0.0.1:8767/blog/levels-of-embodied-intelligence/ to preview the project page.
You can also open `blog/levels-of-embodied-intelligence/index.html` directly with `file://`.
Assets and static navigation use relative paths; HTTP navigation uses clean
folder URLs. The deployment route is `/blog/levels-of-embodied-intelligence/` (the slashless URL
redirects to the directory index on GitHub Pages).

## One visual language

See [DESIGN.md](DESIGN.md). All pages use:

- `styles.css`: brand tokens, typography, buttons, navigation, footer and language switch.
- `assets/components/header.html` and `footer.html`: shared static markup.
- `assets/site.js`: language persistence, accessibility and common interactions.
- `scripts/build-site.py`: generate checked-in markup between shared markers;
  `--check` detects drift. Always regenerate all pages after changing a component.

The LoEI page adds scoped layouts in `blog/levels-of-embodied-intelligence/survey.css`,
`landscape.css`, and interactions/animations in `survey.js`, `landscape.js`, and
`loei-motion.js`. Content is bilingual in paired `data-lang` spans.

Set each blog's original publication date manually in `assets/blog-posts.json`.
`scripts/build-site.py` renders the same bilingual calendar/date component on
the homepage and article. Content edits, paper versions and build dates never
change that value. Add publication markers to both locations for a new article;
see [DESIGN.md](DESIGN.md#15-blog-publication-dates).

The homepage and LoEI header share optional Three.js trajectories in
`assets/ambient-scene.js` and `.css`. The pinned local browser bundle and license
are documented in [assets/vendor/README.md](assets/vendor/README.md). There is no
runtime CDN or package install. Effects pause offscreen and become static under
reduced motion; article content does not require WebGL.

## Levels of Embodied Intelligence

The maintained project page is `blog/levels-of-embodied-intelligence/`, with
canonical URL https://roban-ai.github.io/blog/levels-of-embodied-intelligence/.
This repository owns the shared design and page generator.

Run `python3 scripts/build-loei.py` after changing the paper or benchmark data,
followed by `python3 scripts/validate-site.py`. The generator keeps the benchmark
and model URLs, embeds the data for offline previews, and provides static tables.
`data/paper.json` supplies the bilingual project guide: arXiv preprint metadata,
news updates, six levels, 4-module / 11-topic technical routes, world-model comparisons,
roadmap loops, and the illustrative workbench case. When updating it, first synchronize
and read the current English manuscript; PDF links point directly to arXiv (`2612.05701`).
The current guide matches **arXiv:2612.05701 (2026-12-04)**.

`data/landscape/` preserves the paper's Figure 6 / Figure 8 data and shared chart
palette. The animated annual trend plot and keyword co-mention view work without
fetching data or loading a chart library. Year/scope selection, replay, pointer
scrubbing, node selection, keyboard access, language and theme changes are handled
in `landscape.js`, while `loei-motion.js` drives reading progress, matched-control
and learning-loop diagrams, and reduced-motion fallbacks. Query definitions,
partial-year status and complete static values remain inspectable.

Paper revision, audit cutoff, literature watermark and result-entry dates are
separate snapshots. The benchmark dataset's `updated` field is historical
collection metadata; it is not a complete revalidation date. Do not promote
entries with different protocols into a normalized ranking or change scores
when updating copy.

Edit `blog/levels-of-embodied-intelligence/data/leaderboard.json`; each result must
retain its source and evaluation protocol. Registry and audit CSVs are snapshots
of the survey's reviewed data, not new assessments. Page styling is scoped in
`survey.css` and `landscape.css`; shared buttons, dropdowns, language and shell
come from the root assets.
