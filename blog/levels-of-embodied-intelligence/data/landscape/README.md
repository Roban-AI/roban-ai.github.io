# Interactive literature-landscape figures

These are the frozen Figure 6 and Figure 8 data shipped with the published English paper **arXiv:2612.05701 / v1.151 (2026-12-03)**. The website release date does not refresh the underlying counts. The metadata watermark is **1 December 2026**; the latest returned first-version date is 27 November 2026. **2026 is incomplete**, and no full-year extrapolation is made.

## Source fidelity

`annual_counts.csv`, `annual_union.csv`, `chart_tokens.json`, `counts.json`, `queries.json` and `topics.json` are byte-identical copies of the paper's `supplement/arxiv_landscape/` files. `SOURCE_README.md` preserves that directory's original README unchanged. `source-hashes.json` records each file's SHA-256. The query expressions and topic matching rules are retained rather than inferred from the figures.

The annual view counts unique arXiv IDs by **first-version year**. Broad scope is the union of six searches: physical robots, embodied agents, robot-related world models, and selected general-agent memory, tool-use and self-improvement work. Narrow scope is its physical-robot-query subset, including simulation. Broad scope therefore includes methods developed outside robotics that may support future embodied AGI. The queries are limited samples of these scopes; their coverage is not an exhaustive classification of all research. The six groups overlap and must not be summed. Their deduplicated union has **16,898** records across 2010–2026 (including **11,945** narrow records).

The co-mention view uses the same candidate set and **13 keyword groups**. A node counts distinct records whose title or abstract matches that group's frozen rule. A link counts records matching both groups; keywords can be mentioned as background or evaluation, and co-mention does not show a combined method, citation or causal relationship. Node area is proportional to the count; link width uses a square-root mapping. Positions serve legibility, without assigning categories.

The graph uses the original `display` flags: it retains the union of each node's two largest eligible raw overlaps, with lexical tie-breaking. The dexterity–manipulation pair is omitted because its matching expressions overlap by definition. This gives **22 displayed links**. All other raw pair counts remain in `counts.json`; a hidden link does not mean no co-mention.

## Embedding and behavior

`scripts/build-loei.py` embeds two `application/json` elements, allowing the interactions to work under both HTTP and `file://` without a fetch or CDN:

- `loei-annual-data`: `{rows, palette}`, where `rows` contains the numeric `annual_union.csv` records and `palette` is `chart_tokens.json`.
- `loei-topics-data`: `{counts, topics, palette}`, preserving the corresponding JSON objects and arrays.

`landscape.js` mounts into the direct `.landscape-chart` placeholder inside `#annual-landscape` and `#topic-landscape`. The page retains its static data tables and methodological explanations. The annual chart animates on scroll entry with a 2010–2026 playhead sweep followed by a surge-era expansion highlighting 2023–2026, supports a Replay button, scope toggles, year slider, pointer scrubbing and touch inspection. The co-mention graph animates curves/nodes on entry, draws active flow lines when selecting a topic, and supports keyboard Tab/Arrow/Enter/Escape navigation. Language follows `roban:languagechange`; palettes follow the shared theme; `prefers-reduced-motion` renders the final interactive state immediately.

`landscape.css` adds only scoped figure layouts and chart variables. Shared brand tokens, page shell, buttons, language and theme controls remain owned by the site. The light/dark chart colors come from the paper's `chart_tokens.json`.

## Checks

The source-copy check verifies all seven frozen files byte for byte, the 17 annual rows, 16,898 union records, 13 keyword groups and 22 displayed pairs. Independent browser checks cover scope filtering, animated sweep/replay and scrub, year values, co-mention selection, keyboard reset, language/theme changes, responsive geometry at 1280/390/320px, circle/link alignment, label overlap and JavaScript errors.
