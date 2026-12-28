# Corrections of 27 December 2026

An outside fact check of the corpus proposed 34 corrections. I opened the source
cited for each one and applied only the plain errors the source confirms:
a specimen that did not match its caption, a code for the wrong block, a
direction the record's own text contradicts. Descent, typology and dating were
left alone wherever the literature holds more than one view; those are listed at
the end.

Sources, all read on 27 December 2026:

- **UCD**: Unicode 17.0.0 Character Database, `UnicodeData.txt` and `Scripts.txt`,
  <https://www.unicode.org/Public/17.0.0/ucd/>
- **ISO 15924**: the code registry, <https://www.unicode.org/iso15924/iso15924.txt>
- **TUS**: The Unicode Standard 17.0, Core Specification, by chapter,
  <https://www.unicode.org/versions/Unicode17.0.0/core-spec/>

## Applied

| Script | Field | Was | Now | Source |
|---|---|---|---|---|
| Adlam | endonym | `𞤄𞤵𞤪𞤨`: BA, U, RA, PE | `𞤀𞤣𞤤𞤢𞤥`: ALIF, DAALI, LAAM, ALIF, MIIM | UCD character names; TUS 19 on the name |
| Multani | sample | U+112A0–112A7, ma to rra, the end of the block | U+11280–11286 and U+11288, a to gha | UCD (U+11287 is unassigned) |
| Multani | sampleNote | "A, I, U, E, Ka, Kha, Ga, Jha" | "a, i, u, e, ka, kha, ga, gha" | UCD: U+11288 is GHA |
| Nabataean | sample | FINAL ALEPH, ALEPH, FINAL BETH | ALEPH, BETH, GIMEL (U+10881, 10883, 10884), as the caption says | UCD |
| Ranjana | sampleNote | "the first six vowels" | says the script is not encoded and is shown in Devanagari | ISO 15924 lists `Ranj` with no Unicode version; `Scripts.txt` has no Ranjana |
| Meroitic | iso | `Mero` (Meroitic Hieroglyphs) | `Merc` (Meroitic Cursive), the block the specimen is in | ISO 15924; UCD: U+109B3, 109A3, 109AB, 109A1 are MEROITIC CURSIVE letters |
| Javanese | endonym | began with LETTER E + TARUNG | `ꦲꦏ꧀ꦱꦫꦗꦮ`, *aksara Jawa* | UCD for the wrong letters; TUS 17.4 for the name; spelling as in the record's own source |
| Tai Viet | sampleNote | high before low | low before high, matching U+AA80–AA87 | UCD |
| Batak | sample | A, HA, MANDAILING HA, BA, KARO BA, PA | A, HA, BA, PA, NA, WA | UCD |
| Batak | sampleNote | "a, ha, ka, ba, pa, na" | "a, ha, ba, pa, na, wa", regional variants left out | UCD |
| Batak | languages | one parenthetical split on its commas | five entries | TUS 17.6 names the five: Karo, Mandailing, Pakpak, Simalungun, Toba |
| Coptic | sampleNote | "six demotic additions" beside seven letters | "seven letters taken from demotic" | UCD: U+03E3–03EF, seven letters |
| Gurmukhi | sample | began with U+0A13 LETTER OO | begins with U+0A73 URA, the *ūṛā* of the caption | UCD |
| Canadian Aboriginal Syllabics | sample, sampleNote | po, pa, pe, pi under a caption reading "pi, pe, pa, po" | pi, pe, pa, po; caption names the vowels too | UCD |
| Canadian Aboriginal Syllabics | detail | "Unicode calls the result a featural syllabary" | "Unicode lists it among the simple syllabaries" | TUS 6, Table 6-1: only Hangul is under Featural Syllabaries |
| Tai Tham | sampleNote | six names for seven letters | seven names, as U+1A20–1A26 are named | UCD |
| Hanunoo, Tagbanwa | direction | `ttb-ltr` | `btt` | TUS 17.1: carved "in vertical lines running from bottom to top", columns left to right; read left to right in horizontal lines |
| Plate III | note under the census | "Roughly 300 scripts have been encoded in Unicode" | "Unicode 17.0 encodes 172 scripts" | `Scripts.txt`: 174 values, less Common and Inherited |

`inventories.ts` was regenerated for the Meroitic change. The Meroitic record now
opens the 90 Meroitic Cursive characters in place of the 32 Meroitic Hieroglyphs.

The fact check proposed `ꦄꦏ꧀ꦱꦫꦗꦮ` for Javanese, with the independent vowel A.
The usual Javanese spelling writes the initial vowel with HA, so the record uses that.

## Confirmed, held for a decision

- **Kanji, iso `Jpan`.** ISO 15924 defines `Jpan` as "Japanese (alias for Han +
  Hiragana + Katakana)" and `Hani` as "Han (Hanzi, Kanji, Hanja)". Changing the
  code would also give Kanji a third copy of the 103,351-character Han inventory.
- **Pallava, iso `Gran`.** ISO 15924 has no code for Pallava, and the record
  shares `Gran` and `liturgical` with the separate Grantha record. The record is
  titled "Pallava (Grantha)", so whether to split the two is an editorial choice.
- **Tai Le, period.** `yearStart` is 1407, the dated scroll; `period` reads
  "c. 1200 CE – present". The two disagree, and choosing one is a dating decision.
- **Coptic, tagline and detail.** Both still say six letters while listing seven.
  Six is the Sahidic count; Bohairic has one more.

## Not changed: more than one view in the literature

- **Thaana, typology `abugida`.** TUS 13.1: "Thaana is properly considered an
  alphabet, rather than an abjad, because writing the vowels is obligatory."
  Table 6-1 lists it under Alphabets. The record follows the reading that treats
  obligatory vowel marks with a null marker as abugida-like.
- **Samaritan, from c. 600 BC.** The encoding proposal (L2/08-024) has the
  Samaritans keeping the Palaeo-Hebrew tradition without a break, and "uniquely
  Samaritan script features … discernable by the third century CE". The date
  depends on whether the record marks continuity or divergence.
- **Tirhuta, from c. AD 600.** The encoding proposal (L2/11-175R) derives Tirhuta
  from Gauḍī, "by the 10th century", with the earliest Tirhuta records in the 13th.
  The record's 7th-century date rests on the Mandar Hill inscriptions.
- **Marchen, descent from Tibetan marked attested.** The encoding proposal
  (WG2 N4491): "no early texts in the Marchen script are known, and the script is
  likely to be a much more recent innovation." TUS 14.5 gives the Zhang-zhung
  origin as what "is said".
- **Tifinagh, descent from Phoenician marked probable.** L2/26-020 sorts opinion
  into a Semitic origin, a local origin, a middle position and an unknown origin.
- **Baybayin, descent from Kawi marked attested.** TUS 17 calls Kawi "the common
  ancestor of several or perhaps all" of the scripts of Indonesia and the
  Philippines, which is short of attested for any one of them.

## Not verified

The cited source could not be opened, so nothing was changed.

- **Egyptian hieroglyphs, endonym.** Proposed `𓊹𓌃𓂧𓅱` (R8 S43 D46 G43) for
  *mdw-nṯr*, citing Gardiner's sign list. The present string does carry three
  signs that reading does not need (D21, Y1, O4).
- **Shorthand, typology.** Proposed `featural`, citing Daniels and Bright (1996), p. 811.
- **Sinhala, parent.** Proposed Brahmi with Pallava as an influence, citing
  Daniels and Bright (1996), section 38.
- **Glagolitic, descent from Greek marked attested.** Proposed `disputed`, citing
  Cubberley in Daniels and Bright (1996).
- **IPA, endonym and sample.** Proposed a transcription of the full name, citing
  the IPA Handbook (1999).
- **Hangul in Plate III.** Proposed "created in 1443 and promulgated in 1446",
  citing UNESCO's Memory of the World page and Daniels and Bright. The Hangul
  record and the essay say promulgated in 1443; `origins.ts` says 1446.
