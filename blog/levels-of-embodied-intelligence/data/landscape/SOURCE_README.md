# arXiv literature-landscape figure data

The figures count a keyword-selected candidate set, not a census. The source is an arXiv metadata snapshot with an OAI watermark of 2026-12-01, searched by title and abstract for first-version dates from 2010-01-01 through 2026-12-01; the latest returned first-version date is 2026-11-27. A watermark does not establish completeness. The year 2026 is incomplete.

- `queries.json`: exact six SQLite FTS5 searches and date bounds. A single record may match several searches; the five non-physical queries include virtual embodied agents and selected general-agent capabilities.
- `annual_counts.csv`: unique IDs by search and year; groups overlap, so do not sum them.
- `annual_union.csv`: distinct IDs in the six-query union and physical-robot query subset.
- `topics.json`: term groups used for the co-mention figure, applied to titles and abstracts in the six-query union.
- `counts.json`: term-group counts, all pairwise co-mentions and the pairs omitted from the figure.

Keywords can occur in background or evaluation rather than the paper's contribution. The snapshot is limited to records found by these expressions in the local arXiv database; different terminology, papers not on arXiv and missing database records are not captured. The snapshot, per-record metadata, extraction and figure scripts are maintained in the project research workspace for future release.

Figure legends use “broad scope” for the six-query union and “narrow scope” for the physical-robot query subset. These labels name keyword-selected samples, not exhaustive classifications of either scope. `chart_tokens.json` records the shared light and dark chart palettes for future website integration; the paper uses the light palette.
