/**
 * Mapping circuitId (from f1api.dev) to local circuit image assets.
 * Circuits sans image locale retournent null (fallback possible).
 */
const CIRCUIT_ASSETS: Record<string, any> = {
  albert_park: require("../../assets/circuit/australie.png"),
  shanghai: require("../../assets/circuit/chine.png"),
  suzuka: require("../../assets/circuit/japon.png"),
  bahrain: require("../../assets/circuit/bahrein.png"),
  jeddah: require("../../assets/circuit/arabie-sahoudite.png"),
  gilles_villeneuve: require("../../assets/circuit/canada.png"),
  monaco: require("../../assets/circuit/monaco.png"),
  montmelo: require("../../assets/circuit/barcelone.png"),
  red_bull_ring: require("../../assets/circuit/autriche.png"),
  silverstone: require("../../assets/circuit/grande-bretagne.png"),
  spa: require("../../assets/circuit/belgique.png"),
  hungaroring: require("../../assets/circuit/hongrie.png"),
  zandvoort: require("../../assets/circuit/pays-bas.png"),
  monza: require("../../assets/circuit/monza.png"),
  madring: require("../../assets/circuit/madrid.png"),
  baku: require("../../assets/circuit/azerbaijan.png"),
  marina_bay: require("../../assets/circuit/singapour.png"),
  austin: require("../../assets/circuit/austin.png"),
  miami: require("../../assets/circuit/miami.png"),
  hermanos_rodriguez: require("../../assets/circuit/mexique.png"),
  interlagos: require("../../assets/circuit/bresil.png"),
  vegas: require("../../assets/circuit/las-vegas.png"),
  lusail: require("../../assets/circuit/qatar.png"),
  yas_marina: require("../../assets/circuit/abu-dhabi.png"),
};

/** Mapping pays -> circuitId pour fallback quand circuitId manque (ex: données live OpenF1). */
const COUNTRY_TO_CIRCUIT: Record<string, string> = {
  Australia: "albert_park",
  Australie: "albert_park",
  China: "shanghai",
  Chine: "shanghai",
  Japan: "suzuka",
  Japon: "suzuka",
  Bahrain: "bahrain",
  Bahreïn: "bahrain",
  "Saudi Arabia": "jeddah",
  "Arabie Saoudite": "jeddah",
  Canada: "gilles_villeneuve",
  Monaco: "monaco",
  Spain: "montmelo",
  Espagne: "montmelo",
  Austria: "red_bull_ring",
  Autriche: "red_bull_ring",
  "Great Britain": "silverstone",
  "Grande-Bretagne": "silverstone",
  Belgium: "spa",
  Belgique: "spa",
  Hungary: "hungaroring",
  Hongrie: "hungaroring",
  Netherlands: "zandvoort",
  "Pays-Bas": "zandvoort",
  Italy: "monza",
  Italie: "monza",
  Azerbaijan: "baku",
  Azerbaïdjan: "baku",
  Singapore: "marina_bay",
  Singapour: "marina_bay",
  Mexico: "hermanos_rodriguez",
  Mexique: "hermanos_rodriguez",
  Brazil: "interlagos",
  Brésil: "interlagos",
  Qatar: "lusail",
  "United Arab Emirates": "yas_marina",
  "Émirats Arabes Unis": "yas_marina",
};

/** Retourne l'asset local du circuit à partir du circuitId de l'API, ou null. */
export function getCircuitImage(circuitId: string | null | undefined): any {
  if (!circuitId) return null;
  const key = circuitId.toLowerCase().replace(/\s+/g, "_");
  return CIRCUIT_ASSETS[key] ?? null;
}

/** Fallback: retourne l'image du circuit à partir du pays (ex: données live sans circuitId). */
export function getCircuitImageByCountry(country: string | null | undefined): any {
  if (!country) return null;
  const circuitId = COUNTRY_TO_CIRCUIT[country.trim()];
  return circuitId ? getCircuitImage(circuitId) : null;
}
