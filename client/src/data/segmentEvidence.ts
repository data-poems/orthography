// Each row supports a specific claim. Precision describes the two map anchors.
type Segment = { pair: string; precision: string; note: string; source: string; url: string };
export const segmentEvidence: Record<string, Segment[]> = {
  "phoenician-greek-latin": [
    {
      "pair": "Phoenician and Greek",
      "precision": "site / region",
      "note": "Phoenician letters were adapted to Greek. Several contact locations have been proposed.",
      "source": "Astoreca, chapter 1",
      "url": "https://crewsproject.wordpress.com/wp-content/uploads/2021/09/early-greek-alphabetic-writing_contents_print_1-revised-1.pdf"
    },
    {
      "pair": "Greek and Old Italic",
      "precision": "region / site",
      "note": "The Etruscan case draws on Euboean Greek. Old Italic groups several traditions.",
      "source": "Mnamon, Etruscan",
      "url": "https://mnamon.sns.it/index.php?page=Scrittura&id=10&lang=en"
    },
    {
      "pair": "Old Italic and Latin",
      "precision": "site / site",
      "note": "Etruscan mediation is probable. This line cannot identify the route into Rome.",
      "source": "Mnamon, Latin origins",
      "url": "https://mnamon.sns.it/index.php?id=17&lang=en&page=Scrittura"
    }
  ],
  "phoenician-aramaic-arabic": [
    {
      "pair": "Phoenician and Aramaic",
      "precision": "site / broad",
      "note": "Early forms resemble Phoenician. The relationship between the earliest traditions remains debated.",
      "source": "Mnamon, Aramaic",
      "url": "https://mnamon.sns.it/index.php?id=2&lang=en&page=Scrittura"
    },
    {
      "pair": "Aramaic and Nabataean",
      "precision": "broad / site",
      "note": "The Nabataean script developed from Aramaic writing. The points represent a broad region and one site.",
      "source": "Unicode §10.10.1",
      "url": "https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-10/"
    },
    {
      "pair": "Nabataean and Arabic",
      "precision": "site / broad",
      "note": "Nabataeo-Arabic forms document a transition with a gradual boundary.",
      "source": "Nehmé and Norris, fig. 1",
      "url": "https://shs.hal.science/halshs-04336551v1/file/Nehme_Norris_DiCoNab.pdf"
    }
  ],
  "aramaic-brahmi": [
    {
      "pair": "Aramaic and Brāhmī",
      "precision": "broad / broad",
      "note": "Aramaic influence and possible intermediaries remain disputed. Treat this as one hypothesis.",
      "source": "Schmid, pp. 8–13",
      "url": "https://storage.knaw.nl/2024-11/The-Asokan-Breakthrough-30th-Gonda-Lecture-2023.pdf"
    }
  ],
  "brahmi-tibetan": [
    {
      "pair": "Brāhmī and Tibetan",
      "precision": "broad / site",
      "note": "A Late Gupta model in the Nepal and northern India region is one proposed intermediate stage.",
      "source": "van Schaik, pp. 75–76",
      "url": "https://earlytibet.com/wp-content/uploads/2007/06/vanschaik_2011a.pdf"
    }
  ],
  "pallava-mainland": [
    {
      "pair": "Pallava and Khmer",
      "precision": "region / region",
      "note": "This inscription documents Old Khmer in Śaka 533. It cannot establish a direct journey from a Pallava site.",
      "source": "DHARMA K.600",
      "url": "https://dharmalekha.info/texts/INSCIK00600"
    },
    {
      "pair": "Khmer and Thai",
      "precision": "region / site",
      "note": "Khmer influence is a conventional account. The precise model for the Sukhothai tradition remains uncertain.",
      "source": "Lorrillard, p. 36",
      "url": "https://minpaku.repo.nii.ac.jp/record/2583/files/SES74_003.pdf"
    },
    {
      "pair": "Thai and Lao",
      "precision": "site / region",
      "note": "Compare regional Tai traditions. Direct descent of Lao from modern Thai would overstate the evidence.",
      "source": "Lorrillard, Laos",
      "url": "https://minpaku.repo.nii.ac.jp/record/2583/files/SES74_003.pdf"
    }
  ],
  "pallava-insular": [
    {
      "pair": "Pallava and Kawi",
      "precision": "region / region",
      "note": "Late Pallava and early Kawi forms overlap in time. The transition was gradual.",
      "source": "Kawi proposal, p. 1",
      "url": "https://www.unicode.org/L2/L2020/20284r-kawi.pdf"
    },
    {
      "pair": "Kawi and Javanese",
      "precision": "region / region",
      "note": "Regional forms contributed directly or indirectly to Javanese writing.",
      "source": "Kawi proposal, p. 1",
      "url": "https://www.unicode.org/L2/L2020/20284r-kawi.pdf"
    },
    {
      "pair": "Kawi and Balinese",
      "precision": "region / region",
      "note": "Regional forms also contributed to Balinese. The precise intermediate steps vary.",
      "source": "Kawi proposal, p. 1",
      "url": "https://www.unicode.org/L2/L2020/20284r-kawi.pdf"
    }
  ],
  "han-east-asia": [
    {
      "pair": "Chinese writing and Hanja",
      "precision": "broad / broad",
      "note": "Korean scribes used Chinese characters to record Korean sounds. Idu illustrates one of several practices.",
      "source": "The Creation of Idu, abstract",
      "url": "https://accesson.kr/kj/v.50/2/97/8235"
    },
    {
      "pair": "Chinese writing and Kanji",
      "precision": "broad / broad",
      "note": "The sword documents local use. Its findspot cannot identify a unique route or date of introduction.",
      "source": "Cultural property register, Inariyama sword",
      "url": "https://kunishitei.bunka.go.jp/heritage/detail/201/872"
    },
    {
      "pair": "Chinese writing and Chữ Nôm",
      "precision": "broad / broad",
      "note": "Vietnamese writers also created new characters using principles of Chinese writing.",
      "source": "Unicode, ch. 18",
      "url": "https://www.unicode.org/versions/Unicode17.0.0/core-spec/chapter-18/"
    }
  ],
  "sogdian-uyghur-mongolian": [
    {
      "pair": "Sogdian and Old Uyghur",
      "precision": "region / region",
      "note": "Cursive Sogdian helps explain the form of Old Uyghur writing.",
      "source": "Pandey, introduction",
      "url": "https://www.unicode.org/L2/L2020/20191-old-uyghur.pdf"
    },
    {
      "pair": "Old Uyghur and Mongolian",
      "precision": "region / broad",
      "note": "The graphic relationship leaves room for competing accounts of transmission.",
      "source": "Pandey, introduction",
      "url": "https://www.unicode.org/L2/L2020/20191-old-uyghur.pdf"
    }
  ],
  "greek-coptic": [
    {
      "pair": "Greek and Coptic",
      "precision": "region / broad",
      "note": "Coptic includes additional signs from Demotic for Egyptian sounds.",
      "source": "Boud’Hors, fig. IV.8.1",
      "url": "https://shs.hal.science/halshs-03039992v1/document"
    }
  ],
  "greek-cyrillic": [
    {
      "pair": "Greek and Cyrillic",
      "precision": "region / site",
      "note": "Greek uncials supplied many forms. The additional Slavic letters require a separate account, including Glagolitic influence.",
      "source": "Cubberley, pp. 283–287",
      "url": "https://wsa.ub.lmu.de/wsa-rb/article/download/1483/1171/2120"
    }
  ]
};
