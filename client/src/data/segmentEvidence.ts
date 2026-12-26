// Each comparison has its own source and endpoint precision. A null evidence
// value keeps the comparison in the reading list without drawing a curve.
export type RouteEvidence = "attested" | "probable" | "adaptation";

export interface Segment {
  start: string;
  end: string;
  evidence: RouteEvidence | null;
  pair: string;
  precision: string;
  note: string;
  source: string;
  url: string;
}

export const segmentEvidence = {
  "phoenician-greek-latin": [
    {
      "start": "phoenician",
      "end": "greek",
      "evidence": "attested",
      "pair": "Phoenician and Greek",
      "precision": "site / region",
      "note": "Phoenician letters were adapted to Greek. Several contact locations have been proposed.",
      "source": "Astoreca, chapter 1",
      "url": "https://crewsproject.wordpress.com/wp-content/uploads/2021/09/early-greek-alphabetic-writing_contents_print_1-revised-1.pdf"
    },
    {
      "start": "greek",
      "end": "old-italic",
      "evidence": "attested",
      "pair": "Greek and Old Italic",
      "precision": "region / site",
      "note": "The Etruscan case draws on Euboean Greek. Old Italic groups several traditions.",
      "source": "Mnamon, Etruscan",
      "url": "https://mnamon.sns.it/index.php?page=Scrittura&id=10&lang=en"
    },
    {
      "start": "old-italic",
      "end": "latin",
      "evidence": "probable",
      "pair": "Old Italic and Latin",
      "precision": "site / site",
      "note": "Etruscan mediation is probable. This line cannot identify the route into Rome.",
      "source": "Mnamon, Latin origins",
      "url": "https://mnamon.sns.it/index.php?id=17&lang=en&page=Scrittura"
    }
  ],
  "phoenician-aramaic-arabic": [
    {
      "start": "phoenician",
      "end": "aramaic",
      "evidence": "probable",
      "pair": "Phoenician and Aramaic",
      "precision": "site / broad",
      "note": "Early forms resemble Phoenician. The relationship between the earliest traditions remains debated.",
      "source": "Mnamon, Aramaic",
      "url": "https://mnamon.sns.it/index.php?id=2&lang=en&page=Scrittura"
    },
    {
      "start": "aramaic",
      "end": "nabataean",
      "evidence": "attested",
      "pair": "Aramaic and Nabataean",
      "precision": "broad / site",
      "note": "The Nabataean script developed from Aramaic writing. The points represent a broad region and one site.",
      "source": "Unicode §10.10.1",
      "url": "https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-10/"
    },
    {
      "start": "nabataean",
      "end": "arabic",
      "evidence": "attested",
      "pair": "Nabataean and Arabic",
      "precision": "site / broad",
      "note": "Nabataeo-Arabic forms document a transition with a gradual boundary.",
      "source": "Nehmé and Norris, fig. 1",
      "url": "https://shs.hal.science/halshs-04336551v1/file/Nehme_Norris_DiCoNab.pdf"
    }
  ],
  "aramaic-brahmi": [
    {
      "start": "aramaic",
      "end": "brahmi",
      "evidence": "probable",
      "pair": "Aramaic and Brāhmī",
      "precision": "broad / broad",
      "note": "Aramaic influence and possible intermediaries remain disputed. Treat this as one hypothesis.",
      "source": "Schmid, pp. 8–13",
      "url": "https://storage.knaw.nl/2024-11/The-Asokan-Breakthrough-30th-Gonda-Lecture-2023.pdf"
    }
  ],
  "brahmi-tibetan": [
    {
      "start": "brahmi",
      "end": "tibetan",
      "evidence": "attested",
      "pair": "Brāhmī and Tibetan",
      "precision": "broad / site",
      "note": "Most Tibetan letter forms have Late Gupta parallels. Nepal and northern India are among the proposed places of contact.",
      "source": "van Schaik, pp. 59–60, 75–76",
      "url": "https://earlytibet.com/wp-content/uploads/2007/06/vanschaik_2011a.pdf"
    }
  ],
  "pallava-mainland": [
    {
      "start": "pallava",
      "end": "khmer",
      "evidence": null,
      "pair": "Pallava and Khmer",
      "precision": "region / region",
      "note": "K.600 documents Old Khmer in Śaka 533 (AD 611). The inscription leaves the route from southern India open.",
      "source": "DHARMA K.600",
      "url": "https://dharmalekha.info/texts/INSCIK00600"
    },
    {
      "start": "khmer",
      "end": "thai",
      "evidence": "probable",
      "pair": "Khmer and Thai",
      "precision": "region / site",
      "note": "One proposal traces Sukhothai writing to a Khmer model. The proposed intermediate script has yet to be found.",
      "source": "Lorrillard, p. 36",
      "url": "https://minpaku.repo.nii.ac.jp/record/2583/files/SES74_003.pdf"
    },
    {
      "start": "thai",
      "end": "lao",
      "evidence": null,
      "pair": "Thai and Lao",
      "precision": "site / region",
      "note": "Lao and Thai share a connection to Sukhothai. Lorrillard identifies the Fak Kham script of Lan Na as a model for Lao secular writing. A direct line from modern Thai would obscure that history.",
      "source": "Lorrillard, pp. 40–41",
      "url": "https://minpaku.repo.nii.ac.jp/record/2583/files/SES74_003.pdf"
    }
  ],
  "pallava-insular": [
    {
      "start": "pallava",
      "end": "kawi",
      "evidence": "adaptation",
      "pair": "Pallava and Kawi",
      "precision": "region / region",
      "note": "Late Pallava and early Kawi forms overlap in time. The transition was gradual.",
      "source": "Kawi proposal, §2",
      "url": "https://www.unicode.org/L2/L2020/20284r-kawi.pdf"
    },
    {
      "start": "kawi",
      "end": "javanese",
      "evidence": "adaptation",
      "pair": "Kawi and Javanese",
      "precision": "region / region",
      "note": "Regional forms contributed directly or indirectly to Javanese writing.",
      "source": "Kawi proposal, p. 1",
      "url": "https://www.unicode.org/L2/L2020/20284r-kawi.pdf"
    },
    {
      "start": "kawi",
      "end": "balinese",
      "evidence": "adaptation",
      "pair": "Kawi and Balinese",
      "precision": "region / region",
      "note": "Regional forms also contributed to Balinese. The precise intermediate steps vary.",
      "source": "Kawi proposal, p. 1",
      "url": "https://www.unicode.org/L2/L2020/20284r-kawi.pdf"
    }
  ],
  "han-east-asia": [
    {
      "start": "chinese-traditional",
      "end": "hanja",
      "evidence": "attested",
      "pair": "Chinese writing and Hanja",
      "precision": "broad / broad",
      "note": "Korean scribes used Chinese characters to record Korean sounds. Idu illustrates one of several practices.",
      "source": "The Creation of Idu, abstract",
      "url": "https://www.accesson.kr/kj/v.50/2/97/8235"
    },
    {
      "start": "chinese-traditional",
      "end": "kanji",
      "evidence": "attested",
      "pair": "Chinese writing and Kanji",
      "precision": "broad / broad",
      "note": "The inscribed Inariyama sword is evidence of writing in Japan. Its findspot leaves open when and how Chinese characters arrived.",
      "source": "Cultural property register, Inariyama sword",
      "url": "https://kunishitei.bunka.go.jp/heritage/detail/201/872"
    },
    {
      "start": "chinese-traditional",
      "end": "chu-nom",
      "evidence": "attested",
      "pair": "Chinese writing and Chữ Nôm",
      "precision": "broad / broad",
      "note": "Vietnamese writers also created new characters using principles of Chinese writing.",
      "source": "Unicode, ch. 18",
      "url": "https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-18/"
    }
  ],
  "sogdian-uyghur-mongolian": [
    {
      "start": "sogdian",
      "end": "old-uyghur",
      "evidence": "attested",
      "pair": "Sogdian and Old Uyghur",
      "precision": "region / region",
      "note": "Cursive Sogdian helps explain the form of Old Uyghur writing.",
      "source": "Pandey, introduction",
      "url": "https://www.unicode.org/L2/L2020/20191-old-uyghur.pdf"
    },
    {
      "start": "old-uyghur",
      "end": "mongolian",
      "evidence": "attested",
      "pair": "Old Uyghur and Mongolian",
      "precision": "region / broad",
      "note": "The graphic relationship leaves room for competing accounts of transmission.",
      "source": "Pandey, introduction",
      "url": "https://www.unicode.org/L2/L2020/20191-old-uyghur.pdf"
    }
  ],
  "greek-coptic": [
    {
      "start": "greek",
      "end": "coptic",
      "evidence": "attested",
      "pair": "Greek and Coptic",
      "precision": "region / broad",
      "note": "Coptic includes additional signs from Demotic for Egyptian sounds.",
      "source": "Boud’Hors, fig. IV.8.1",
      "url": "https://shs.hal.science/halshs-03039992v1/document"
    }
  ],
  "greek-cyrillic": [
    {
      "start": "greek",
      "end": "cyrillic",
      "evidence": "attested",
      "pair": "Greek and Cyrillic",
      "precision": "region / site",
      "note": "Greek uncials supplied many forms. The additional Slavic letters require a separate account, including Glagolitic influence.",
      "source": "Cubberley, pp. 283–287",
      "url": "https://wsa.ub.lmu.de/wsa-rb/article/download/1483/1171/2120"
    }
  ]
} satisfies Record<string, Segment[]>;
