# The Tree of Writing

An interactive atlas of **164 documented writing systems**. The project traces proposed genealogies from the earliest independent inventions through later alphabets, abugidas, syllabaries, logographies, and modern community-led scripts. It is a static React application built as four linked manuscript plates.

| Plate | Purpose |
|---|---|
| **Plate I: Radial Genealogy** | A zoomable radial tree; lineage certainty, date filtering, search, and node-level detail. |
| **Plate II: Specimen Sheet** | A poster-like gallery of 148 Unicode-renderable examples, arrangeable by descent, date, or typology. |
| **Plate III: Essay** | A companion account of independent invention, descent, orthographic structure, material history, and undeciphered systems. |
| **Plate IV: Geographic Origins** | A searchable historical atlas that marks 160 scripts with their own first letter at a documented site, regional centroid, or broad cultural zone, and lists four as unpinned because a single point would overstate the evidence. *Origins by year* runs from 3400 BCE to today: a script appears at its recorded start and turns hollow once it has fallen out of use. Crowded marks collapse into clusters that zoom to their region. Ancestry is listed with dates and certainty, and drawn on the map only on request. A ten-route register separates documented transmission, qualified proposals, and cultural adaptation. |

## Explore and cite

Every script can be linked directly from either Plate I or Plate II:

```text
/writing/?script=devanagari
/writing/specimens?script=georgian
/writing/origins?script=cuneiform
/writing/?script=devanagari&inventory=1
```

Live: [datapoems.io/writing/](https://datapoems.io/writing/) (canonical), and the same build at `/writing/` on [lukesteuber.com](https://lukesteuber.com/writing/), [world-languages.com](https://world-languages.com/writing/) and [diachronica.com](https://diachronica.com/writing/). Local `pnpm dev` still serves these paths at the site root.

The first two open the appropriate script leaf. The `inventory=1` modifier expands its Unicode character inventory. The link icon at the head of a script leaf copies that URL.

Search on Plate I says how many scripts match ("0 of 164" when none do) and lists the matches as buttons, so a keyboard user can open a result without the mouse. Opening a script moves focus to its leaf, and closing the leaf returns focus to whatever opened it. With reduced motion set, the tree and map jump to a zoom level instead of animating.

The **Download poster PDF** action on Plate II creates a client-side broadside PDF. It rasterizes the already-rendered type specimens rather than trying to substitute text fonts in a PDF layer; this preserves specialist Unicode specimens consistently.

## Data and specimen policy

The corpus is in `client/src/data/`. Each script records its historical relationships, date range, typology, direction, regions, languages, sources, sample, endonym, and display font hint.

Specimens follow a strict order of evidence. First choice is the script writing its own name; where no autonym exists, an attested word or canonical letter series stands in; and a script that cannot be rendered honestly says so on the sheet rather than carrying a fabricated glyph.

`client/src/data/inventories.ts` was generated from Unicode’s `Scripts.txt`, `UnicodeData.txt`, and `PropertyValueAliases.txt`. It includes only assigned codepoints, groups them by character role, and loads the data only when a reader opens a character inventory.

`client/src/data/origins.ts` contains the Plate IV geographic record. A coordinate means **historical development or first secure attestation**, not modern territory or the full geographic extent of use. `site`, `region`, and `broad` make the level of geographical claim explicit; `withheld` is used where an origin cannot responsibly be collapsed into one point. See `research/geographic-origin-policy.md` for the evidence policy and the sources that frame it.

`client/src/data/routes.ts` holds the deliberately small historical corridor register. Lines on Plate IV are **not borders, migration tracks, or universal explanations**. Their solid, dashed, and dotted styles respectively indicate attested transmission, a qualified proposal, and cultural adaptation; each route opens a note and a source link. A route that spread from one source to several places lists its extra legs in `branches`, so the map draws a fork from the source (China to Korea, Japan and Vietnam) instead of a chain that would imply one recipient passed it to the next. See `research/transmission-route-policy.md` for the claims, dating, and source basis.

Plate IV draws precision as form, not only as color: a site is a crisp disc, a region a disc with a soft halo and a second ring, a broad zone a faint wash with a dashed ring and no letter. A mark moves off its recorded point only when it would overlap another, and a hairline then runs back to that point. The map shows coastlines and no modern borders. Ancestry lines are thin curves with small end ticks, labeled *Script ancestry · travel paths unknown*. A leg that touches a broad or unpinned origin is not drawn and stays in the detail panel's list. The plate's family colors are an Okabe–Ito-based set, because the genealogy palette fails a deuteranopia simulation for several neighboring families. The family is always named in the list and the filter. `/writing/origins?bare=1&theme=midnight` renders the map alone on the midnight ground for gallery captures.

## Development

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm check
pnpm build
```

The repository is a plain Vite + React app: `client/` is the Vite root, `client/src/data/` holds the corpus, and `scripts/` holds the generators and tests. Nothing runs on a server. `client/src/components/ui/` contains only the three interface primitives the plates use.

Production `vite` `base` is `/writing/` (`VITE_BASE_PATH`). Override with `VITE_BASE_PATH=/` for a root-hosted build.

## Host a build

`pnpm build` writes a static site to `dist/public/`. Serve that directory at
`/writing/`, with unknown page paths falling back to `index.html` so direct links
work. To host at the domain root, build with `VITE_BASE_PATH=/ pnpm build`.

`pnpm preview` serves the production build locally. It is a preview server,
not a production hosting service.

## Verification notes

- **Corpus type-check:** `pnpm check` (the corpus is TypeScript)
- **Specimen coverage:** `node scripts/specimen-coverage.mjs`
- **Origin-coordinate completeness:** `node --import tsx scripts/validate-origin-research.mjs`
- **Origin data generation:** `node --import tsx scripts/generate-origin-data.mjs`
- **Browser acceptance tests:** `node scripts/test-poster-download.mjs` (Plate II PDF) and `node scripts/test-origin-map.mjs` (Plate IV deep links, list and focus, year slider, ancestry, clusters and corridors). Both take `ATLAS_URL` (origin plus base path, no trailing slash; default `http://localhost:3000` for `pnpm dev`), `CHROMIUM_PATH` (default `/usr/bin/chromium`) and optional `CHROMIUM_ARGS`, extra space-separated browser flags. On macOS with Google Chrome, pass `CHROMIUM_ARGS="--use-mock-keychain --password-store=basic"` so headless runs do not ask for keychain access. Against a production build: `pnpm build && pnpm preview`, then `ATLAS_URL=http://127.0.0.1:4173/writing node scripts/test-poster-download.mjs`.

The poster export builds its broadside in an isolated iframe and copies only the Google Fonts stylesheets into it. The app's own sheet uses OKLCH tokens that html2canvas 1.4 cannot parse; in `vite dev` that sheet is inline, so the failure only ever showed in production builds.

## Sources and limits

Records include source links; the geographic and transmission policies explain how those sources support the map. Some references are secondary summaries. Genealogical edges deliberately distinguish attested descent, probable descent, disputed descent, and stimulus diffusion. Read those edge categories alongside each record's sources; they describe the current interpretation, which may need revision.

Open questions in the current data:

- Chakma is dated from AD 500, but its parent, Burmese, starts around 1000, and no source found so far supports 500.
- Lao's parent is recorded as Khmer, while its own map note and route give Thai.
- N'Ko is placed at Kankan, though Oyler places its creation at Bingerville. Braille is placed at Coupvray, though its own text says it was made in Paris.
- Tulu-Tigalari has no webfont, so most browsers show its specimen as empty boxes.

The default theme pairs a vellum-colored background with dark ink and red accents. Typefaces include Cormorant, EB Garamond, and JetBrains Mono.

## App and preview styling

The interactive atlas uses Vellum, including older `?theme=midnight` links.
Midnight is reserved for `?bare=1&theme=midnight` image captures. The blue
`client/public/media/radial-card-midnight.jpg` is the tile and social preview;
its tone does not select the app's theme. Vellum styling predates `3449072`,
the September 7 commit that introduced Midnight.

## License and attribution

Original application code is [MIT licensed](LICENSE), copyright Luke Steuber.
Unicode data, bundled fonts, and other third-party materials retain their own
terms. See [THIRD_PARTY.md](THIRD_PARTY.md) for sources and asset
provenance. A source citation does not grant permission to redistribute its
text or images.
