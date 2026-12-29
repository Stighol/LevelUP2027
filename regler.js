// Reglene i spillet. Her endrer du XP, nivåer og når dagen skifter.

export const STORRELSER = [
  { id: "liten", navn: "Liten", xp: 5, hint: "Under 5 minutter" },
  { id: "middels", navn: "Middels", xp: 10, hint: "5–20 minutter" },
  { id: "stor", navn: "Stor", xp: 20, hint: "Over 20 minutter" },
  { id: "ekstra", navn: "Ekstra stor", xp: 40, hint: "Det du utsetter" },
];

export const NIVAAER = [
  { navn: "Grunnmur", bestemt: "Grunnmuren", xp: 200, deler: 20, en: "stein", flere: "steiner" },
  { navn: "Planker", bestemt: "Plankene", xp: 800, deler: 20, en: "planke", flere: "planker" },
  { navn: "Vinduer og dører", bestemt: "Vinduene og dørene", xp: 2400, deler: 8, en: "del", flere: "deler" },
  { navn: "Tak", bestemt: "Taket", xp: 4600, deler: 20, en: "takbord", flere: "takbord" },
  { navn: "Pipe", bestemt: "Pipa", xp: 6600, deler: 20, en: "pipestein", flere: "pipesteiner" },
];
export const SISTE_NIVAA = "Røyk fra pipa";

export const NY_DAG_KLOKKA = 4;
export const XP_FOR_MAALING = 10;
export const DAGER_MELLOM_KOPI = 7;

// "maal" er for målinger der du kan sette deg et mål i innstillingene
export const MAALINGER = [
  { id: "vekt", navn: "Vekt", enhet: "kg", lav: 20, hoy: 400, maal: "maalvekt", maalnavn: "Målvekt" },
  { id: "midje", navn: "Midjemål", enhet: "cm", lav: 30, hoy: 300, maal: "maalmidje", maalnavn: "Mål for midje" },
  { id: "fett", navn: "Fett", langtNavn: "Fettprosent", enhet: "%", lav: 1, hoy: 80 },
];
// Målingene brukeren har på. Er lista tom, vises ikke Mål i menyen
export const aktiveMaalinger = (data) => MAALINGER.filter((m) => data.innstillinger[m.id] !== false);

export const UKEDAGER = ["mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag", "søndag"];
export const MAANEDER = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];

// ---------- Datoer. De lagres som tekst: "2026-12-28" ----------

export function tilTekst(d) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
export function tilDato(tekst) {
  const [aar, maaned, dag] = tekst.split("-").map(Number);
  return new Date(aar, maaned - 1, dag, 12); // midt på dagen, så sommertid ikke lager krøll
}
export function iDag() {
  const naa = new Date();
  if (naa.getHours() < NY_DAG_KLOKKA) naa.setDate(naa.getDate() - 1);
  return tilTekst(naa);
}
export function leggTilDager(tekst, antall) {
  const d = tilDato(tekst);
  d.setDate(d.getDate() + antall);
  return tilTekst(d);
}
export const dagerMellom = (fra, til) => Math.round((tilDato(til) - tilDato(fra)) / 86400000);
export const ukedag = (tekst) => (tilDato(tekst).getDay() + 6) % 7; // 0 = mandag
export function langDato(tekst) {
  const d = tilDato(tekst);
  return `${UKEDAGER[ukedag(tekst)]} ${d.getDate()}. ${MAANEDER[d.getMonth()]}`;
}
export function kortDato(tekst) {
  const d = tilDato(tekst);
  return `${d.getDate()}. ${MAANEDER[d.getMonth()].slice(0, 3)}`;
}
export function dagerSomTekst(dager) {
  if (dager === "0123456") return "hver dag";
  if (dager === "01234") return "mandag til fredag";
  if (dager === "56") return "lørdag og søndag";
  if (dager.length === 1) return UKEDAGER[dager] + "er";
  return [...dager].map((d) => UKEDAGER[d].slice(0, 3)).join(", ");
}

// ---------- Tall ----------

export function lesTall(tekst) {
  const renset = String(tekst).trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(renset) ? Number(renset) : null;
}
export const visTall = (tall) => tall.toFixed(1).replace(".", ",");

// ---------- Nivå ----------

export function finnNivaa(totalXp) {
  let xp = totalXp;
  for (let i = 0; i < NIVAAER.length; i++) {
    const n = NIVAAER[i];
    if (xp < n.xp) {
      const bygd = Math.floor((xp * n.deler) / n.xp);
      return { nivaa: i + 1, navn: n.navn, xp, koster: n.xp, bygd, igjen: n.deler - bygd, enhet: n.deler - bygd === 1 ? n.en : n.flere, ferdig: false };
    }
    xp -= n.xp;
  }
  return { nivaa: NIVAAER.length + 1, navn: SISTE_NIVAA, xp, koster: 0, bygd: 0, igjen: 0, enhet: "", ferdig: true };
}
