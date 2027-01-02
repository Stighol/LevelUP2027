// Databasen på telefonen (IndexedDB). Alt ligger samlet i ett objekt,
// og sikkerhetskopien er det samme objektet lagret som en fil.
import { iDag, ukedag, UKEDAGER, forrigeGang } from "./regler.js";

export function tomtLager() {
  return {
    app: "levelup",
    versjon: 1,
    startet: iDag(),
    sisteKopi: null,
    nesteId: 4,
    faste: [ // { id, navn, xp, dager, oppfolging, maaned: { uke, hver, fra }, sistLagt }. maaned er bare på de månedlige
      { id: 1, navn: "Gå tur", xp: 20, dager: "0123456" },
      { id: 2, navn: "Drikke vann", xp: 5, dager: "0123456" },
      { id: 3, navn: "Rydde kjøkkenet", xp: 10, dager: "0123456" },
    ],
    oppgaver: [], // { id, navn, xp, dato, fastId, skjult, oppfolging: { navn, xp, dager }, etterId }
    fullfort: [], // { id, oppgaveId, navn, xp, dato }
    maalinger: [], // { dato, vekt, midje, fett }
    innstillinger: { maalvekt: null, maalmidje: null, vekt: true, midje: true, fett: true, lyd: true, effekter: true },
  };
}

let aapning = null;
function aapne() {
  aapning ??= new Promise((ferdig, feil) => {
    const f = indexedDB.open("levelup", 1);
    f.onupgradeneeded = () => f.result.createObjectStore("lager");
    f.onsuccess = () => ferdig(f.result);
    f.onerror = () => { aapning = null; feil(f.error); };
  });
  return aapning;
}

// Leser dataene, lar deg endre dem i "endring", og lagrer alt samlet.
// Går noe galt underveis, blir ingenting lagret.
export async function endre(endring = () => {}) {
  const db = await aapne();
  return new Promise((ferdig, feil) => {
    const t = db.transaction("lager", "readwrite");
    const lager = t.objectStore("lager");
    const les = lager.get("alt");
    let data, feilen;
    les.onsuccess = () => {
      try {
        data = les.result ?? tomtLager();
        data = endring(data) ?? data;
        nyDag(data);
        lager.put(data, "alt");
      } catch (e) { feilen = e; t.abort(); }
    };
    t.oncomplete = () => ferdig(data);
    t.onabort = t.onerror = () => feil(feilen ?? t.error);
  });
}

// Rydder bort gårsdagen og legger inn dagens faste gjøremål
function nyDag(data) {
  const dag = iDag();
  const erGjort = new Set(data.fullfort.map((f) => f.oppgaveId));
  const gjortFor = new Set(data.fullfort.filter((f) => f.dato < dag).map((f) => f.oppgaveId));
  const maanedlige = new Set(data.faste.filter((f) => f.maaned).map((f) => f.id)); // disse blir stående til de er gjort
  data.oppgaver = data.oppgaver.filter((o) => {
    if (gjortFor.has(o.id)) return false;               // fullført en tidligere dag
    if (o.fastId && !maanedlige.has(o.fastId) && o.dato < dag && !erGjort.has(o.id)) return false; // fast, men ikke rukket
    return !(o.skjult && o.dato < dag);
  });
  for (const f of data.faste) {
    const finnes = data.oppgaver.some((o) => o.fastId === f.id && o.dato === dag)
      || data.fullfort.some((x) => x.fastId === f.id && x.dato === dag);
    let kommer = f.dager.includes(String(ukedag(dag)));
    if (f.maaned) {
      // Kommer også hvis appen ikke var åpnet på selve dagen. sistLagt hindrer at samme gang kommer to ganger
      const gang = forrigeGang(f, dag);
      kommer = gang !== null && gang > f.sistLagt && !data.oppgaver.some((o) => o.fastId === f.id && !erGjort.has(o.id));
      if (gang !== null && gang > f.sistLagt) f.sistLagt = gang;
    }
    if (!finnes && kommer) {
      data.oppgaver.push({ id: data.nesteId++, navn: f.navn, xp: f.xp, dato: dag, fastId: f.id, skjult: false, oppfolging: f.oppfolging ?? null, etterId: null });
    }
  }
}

// Kontrollerer en fil før den får erstatte dataene. Kaster feil hvis den ikke er god.
export function lesKopi(tekst) {
  let d;
  try { d = JSON.parse(tekst); } catch { throw new Error("Dette er ikke en LevelUP-kopi."); }
  if (d?.app !== "levelup" || d.versjon !== 1) throw new Error("Dette er ikke en LevelUP-kopi.");
  const odelagt = () => { throw new Error("Kopien er ødelagt, så ingenting er endret."); };
  const heltall = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : odelagt());
  const idEllerTom = (v) => (v == null ? null : heltall(v));
  const navn = (v) => (typeof v === "string" && v.trim() ? v.slice(0, 200) : odelagt());
  const dato = (v) => (typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v) ? v : odelagt());
  const maal = (v) => (v == null ? null : typeof v === "number" && v > 0 && v < 1000 ? v : odelagt());
  const liste = (v) => (Array.isArray(v) ? v : odelagt());
  const dager = (v) => (typeof v === "string" && /^[0-6]{1,7}$/.test(v) ? UKEDAGER.map((_, i) => i).filter((i) => v.includes(i)).join("") : odelagt());

  const oppfolging = (v) => (v == null ? null : { navn: navn(v.navn), xp: heltall(v.xp), dager: heltall(v.dager) });

  const maaned = (v) => (v == null ? null
    : [1, 2, 3, 4, 5].includes(v.uke) && Number.isInteger(v.hver) && v.hver >= 1 && v.hver <= 12 && /^\d{4}-(0[1-9]|1[0-2])$/.test(v.fra)
      ? { uke: v.uke, hver: v.hver, fra: v.fra } : odelagt());
  const fast = (f) => {
    const ut = { id: heltall(f.id), navn: navn(f.navn), xp: heltall(f.xp), dager: dager(f.dager), oppfolging: oppfolging(f.oppfolging), maaned: maaned(f.maaned) };
    if (ut.maaned) { ut.sistLagt = dato(f.sistLagt); if (ut.dager.length !== 1) odelagt(); }
    return ut;
  };

  const ny = {
    app: "levelup",
    versjon: 1,
    startet: dato(d.startet),
    sisteKopi: d.sisteKopi == null ? null : dato(d.sisteKopi),
    faste: liste(d.faste).map(fast),
    oppgaver: liste(d.oppgaver).map((o) => ({ id: heltall(o.id), navn: navn(o.navn), xp: heltall(o.xp), dato: dato(o.dato), fastId: idEllerTom(o.fastId), skjult: !!o.skjult, etterId: idEllerTom(o.etterId),
      oppfolging: oppfolging(o.oppfolging) })),
    fullfort: liste(d.fullfort).map((f) => ({ id: heltall(f.id), oppgaveId: idEllerTom(f.oppgaveId), fastId: idEllerTom(f.fastId), navn: navn(f.navn), xp: heltall(f.xp), dato: dato(f.dato) })),
    maalinger: liste(d.maalinger).map((m) => ({ dato: dato(m.dato), vekt: maal(m.vekt), midje: maal(m.midje), fett: maal(m.fett) })),
    innstillinger: { maalvekt: maal(d.innstillinger?.maalvekt), maalmidje: maal(d.innstillinger?.maalmidje), vekt: d.innstillinger?.vekt !== false, midje: d.innstillinger?.midje !== false, fett: d.innstillinger?.fett !== false, lyd: d.innstillinger?.lyd !== false, effekter: d.innstillinger?.effekter !== false },
  };
  const ider = [...ny.faste, ...ny.oppgaver, ...ny.fullfort].map((x) => x.id);
  ny.nesteId = ider.reduce((a, b) => Math.max(a, b), 0) + 1;
  return ny;
}
