# Sources and third-party materials

The MIT license covers original application code. It does not replace the terms
of the materials below.

## Unicode character data

`client/src/data/inventories.ts` derives from the Unicode Character Database's
`Scripts.txt`, `UnicodeData.txt`, and `PropertyValueAliases.txt`. The source file
does not record its Unicode version or input checksums, and the repository does
not include those inputs or the inventory generator. Exact regeneration requires
recovering the generator and identifying those inputs. The Unicode copyright and
permission notice is in [licenses/UNICODE.txt](licenses/UNICODE.txt), retrieved from
[Unicode](https://www.unicode.org/license.txt) on September 15, 2026.

I compared the file with the Unicode 18.0 database on December 8, 2026. It
contains characters first assigned in Unicode 17.0 and none from 18.0, and
its Latin and Cuneiform inventories match 17.0 exactly, so it was most likely
built from 17.0 data. It leaves out format (Cf) and space (Zs) characters. It
also misses ideographs that `UnicodeData.txt` lists only as First/Last ranges:
6,171 of 7,059 Tangut characters, and 4,932 Han ideographs, chiefly CJK Extensions I
and J. The Tangut inventory therefore reports 888 assigned characters where
Unicode 17.0 assigns 7,059. A regenerated inventory needs a generator that
expands those ranges.

## Fonts

The bundled Tangut and Old Uyghur fonts are subsets of Noto Serif families by
The Noto Project Authors. The Tulu-Tigalari font is a subset of Mallige Unicode
1.019 by Prahlad Prasad Tantry, because no Noto font covers that script yet. All
three retain the SIL Open Font License 1.1. Two rare Han ideographs in the Chu Nom
and Sawndip names come from a subset of Jigmo2 by Koichi Kamichi, which is
dedicated to the public domain under CC0 1.0. Copyright notices, license texts
and sources are in [`client/src/assets/fonts/`](client/src/assets/fonts/README.md).

The interface also requests fonts from Google Fonts. Those requests need a
network connection; the application is not a fully offline font bundle.

## Map and historical records

The map uses `world-atlas`, whose Natural Earth source data is public domain;
its package and dependency notices remain applicable. Historical script records
link their references. Those links document the research basis; they do not
claim that every historical relationship is settled or that cited publications
are MIT licensed.

## Original interface artwork

`client/public/media/writing-mark.svg` is an original geometric branch mark.
The essay's opening uses ordinary text characters rather than
photographs of historical inscriptions. Neither is evidence of an ancient
artifact or a reconstruction of one.

`radial-card.jpg` and `radial-card-midnight.jpg` are captures of this atlas.
