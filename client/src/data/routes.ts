import { segmentEvidence, type RouteEvidence, type Segment } from "./segmentEvidence";

export type { RouteEvidence };

interface Corridor {
  id: keyof typeof segmentEvidence;
  label: string;
  period: string;
  note: string;
}

const corridors: Corridor[] = [
  {
    id: "phoenician-greek-latin",
    label: "Mediterranean alphabet corridor",
    period: "c. 900–600 BC",
    note: "Greek writers adapted Phoenician letters. Western Greek forms reached Italy and helped shape Latin.",
  },
  {
    id: "phoenician-aramaic-arabic",
    label: "Near Eastern alphabet corridor",
    period: "c. 800 BC–AD 400",
    note: "Aramaic spread widely as a written language. Nabataean inscriptions preserve evidence for the emergence of Arabic script.",
  },
  {
    id: "aramaic-brahmi",
    label: "Aramaic–Brahmi proposal",
    period: "before the 3rd century BC",
    note: "Scholars disagree on how Aramaic may have influenced Brahmi and which scripts could have intervened.",
  },
  {
    id: "brahmi-tibetan",
    label: "Indic–Tibetan literary corridor",
    period: "7th century AD",
    note: "Tibetan writing was developed from Indian models in the early Tibetan imperial context.",
  },
  {
    id: "pallava-mainland",
    label: "Mainland Southeast Asian writing",
    period: "c. AD 500–1300",
    note: "The dashed curve marks a proposed link between Khmer and Sukhothai. The notes place that proposal alongside evidence from Cambodia and Lan Na.",
  },
  {
    id: "pallava-insular",
    label: "Pallava to island Southeast Asia",
    period: "c. AD 700–1400",
    note: "Indic-derived forms were adapted in the Kawi tradition and its Javanese and Balinese successors.",
  },
  {
    id: "han-east-asia",
    label: "Chinese-character textual sphere",
    period: "from the 2nd century BC",
    note: "Chinese characters spread across East Asia and were adapted to Korean, Japanese, and Vietnamese written practices.",
  },
  {
    id: "sogdian-uyghur-mongolian",
    label: "Central Asian vertical-script corridor",
    period: "c. AD 800–1300",
    note: "Old Uyghur drew on cursive Sogdian. Mongolian shares letter forms with Old Uyghur.",
  },
  {
    id: "greek-coptic",
    label: "Greek to Coptic",
    period: "2nd–4th centuries AD",
    note: "Coptic was formed from Greek letter forms supplemented by signs from Demotic for Egyptian sounds.",
  },
  {
    id: "greek-cyrillic",
    label: "Greek to Cyrillic",
    period: "late 9th–10th centuries AD",
    note: "Early Cyrillic is based primarily on Greek letter forms in a Slavic Christian literary context.",
  },
];

export const transmissionRoutes = corridors.map((route) => {
  const segments: Segment[] = segmentEvidence[route.id];
  const evidence = new Set<RouteEvidence>();
  for (const segment of segments) {
    if (segment.evidence) evidence.add(segment.evidence);
  }
  return { ...route, segments, evidence: Array.from(evidence) };
});
