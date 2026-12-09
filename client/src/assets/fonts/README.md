# Specialist specimen fonts

These fonts are self-hosted because Google Fonts has no family for the script.
Each is a subset that keeps only the characters the atlas needs.

## Noto Serif Tangut and Noto Serif Old Uyghur

Subset to the characters shown in the atlas. Both are by The Noto Project
Authors and retain the SIL Open Font License 1.1.

- Tangut: [source](https://github.com/notofonts/tangut), [notice and license](OFL.txt).
- Old Uyghur: [source](https://github.com/notofonts/old-uyghur), [notice and license](OFL-Old-Uyghur.txt).

The subset procedure and exact source revisions for these two have not been
recorded.

## Mallige Unicode (Tulu-Tigalari)

`tigalari.woff2` is a subset of Mallige Unicode by Prahlad Prasad Tantry,
version 1.019, the `Mallige_Unicode_v2.ttf` asset of the
[v1.019 release](https://github.com/TantryTuluFonts/Mallige_unicode/releases/tag/v1.019)
(SHA-256 `73f5ff743fe3eb4bd2fc998841c51ab0764e20006ca0d526ac35c23fd27506fd`).
It is licensed under the SIL Open Font License 1.1 with no Reserved Font Name;
see [OFL-Mallige-Unicode.txt](OFL-Mallige-Unicode.txt). The Noto project has no
Tulu-Tigalari font yet
([notofonts.github.io#77](https://github.com/notofonts/notofonts.github.io/issues/77)).

The subset keeps every Tulu-Tigalari character that Unicode 17.0 assigns and
the font maps, plus the space, with all OpenType layout features, so the
inventory grid and conjuncts render. The font lacks two assigned characters,
U+113D2 TULU-TIGALARI GEMINATION MARK and U+113D3 TULU-TIGALARI SIGN PLUTA,
and maps eight codepoints that Unicode leaves unassigned; those eight are left
out. Made with fontTools 4.69.1:

```
python -m fontTools.subset Mallige_Unicode_v2.ttf --unicodes=<the 78 Tulu-Tigalari codepoints>,0020 \
  --layout-features='*' --flavor=woff2 --no-hinting --desubroutinize \
  --name-IDs=0,1,2,3,4,5,6,13,14 --name-languages='*' --output-file=tigalari.woff2
```

## Jigmo2 (two Han ideographs)

`jigmo-han-ext.woff2` holds two glyphs from Jigmo2, the plane-2 file of the
Jigmo Mincho fonts by Koichi Kamichi, built from GlyphWiki data:
U+21A38 (𡨸, CJK Extension B, in the Chu Nom name) and U+2DA21 (𭨡, CJK
Extension F, in the Sawndip name). No Noto CJK webfont covers either. The source
is `Jigmo-20250912.zip` from the official distribution page,
<https://kamichikoichi.github.io/jigmo/> (the page's published hash
`2fb963ee7bba1d23ccfe81b228422f22da9dc574` matches the archive's SHA-1; SHA-256
`5744c7386d129475d87607ca66d043c8793c65448adeaedc921b6931890e5d0b`). The fonts
are dedicated to the public domain under CC0 1.0; the archive's license text is
in [CC0-Jigmo.txt](CC0-Jigmo.txt). Made with fontTools 4.69.1:

```
python -m fontTools.subset Jigmo2.ttf --unicodes=21A38,2DA21 --layout-features='*' \
  --flavor=woff2 --no-hinting --desubroutinize \
  --name-IDs=0,1,2,3,4,5,6,13,14 --name-languages='*' --output-file=jigmo-han-ext.woff2
```

The Chu Nom and Sawndip font stacks try Noto Serif SC, then Noto Serif TC (which
has U+5031 in the Sawndip name), then Jigmo2.
