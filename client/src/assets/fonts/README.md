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
