// Limet i appen: viser riktig side og tar imot trykk og skjema.
import * as R from "./regler.js";
import * as sider from "./sider.js";
import { endre, lesKopi, tomtLager } from "./lager.js";
import { feir, vekkLyd } from "./moro.js";

const $ = (id) => document.getElementById(id);
const visning = { side: "idag", valgt: R.iDag(), fane: "vekt", endrer: null, installer: installeringshjelp() };
let data, vistDag, beskjedTid;

function tegn({ tilTopps = false } = {}) {
  vistDag = R.iDag();
  const { topp, innhold } = sider[visning.side](data, visning);
  $("topp").innerHTML = topp;
  $("innhold").innerHTML = innhold;
  $("meny").innerHTML = sider.meny(visning.side, data);
  if (tilTopps) $("innhold").parentElement.scrollTop = 0;
}

// Lagrer en endring og tegner sida på nytt
async function lagre(endring) {
  data = await endre(endring);
  tegn();
}

const nivaaNaa = () => R.finnNivaa(data.fullfort.reduce((n, f) => n + f.xp, 0));
const feiringsvalg = () => ({ lyd: data.innstillinger.lyd !== false, effekter: data.innstillinger.effekter !== false });

// Lagrer noe som gir XP, og feirer det
async function lagreMedFeiring(endring, sted) {
  const foer = nivaaNaa(), antall = data.fullfort.length, valg = feiringsvalg();
  visning.foer = valg.effekter ? foer : null;
  try { await lagre(endring); } finally { visning.foer = null; }
  if (data.fullfort.length <= antall) return;
  const etter = nivaaNaa();
  feir({ xp: data.fullfort.at(-1).xp, nyttNivaa: etter.nivaa > foer.nivaa ? etter.nivaa : null, sted, valg });
}

function midtPaa(element) {
  const r = element.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top };
}

function beskjed(tekst, angre) {
  clearTimeout(beskjedTid);
  const felt = $("beskjed");
  felt.innerHTML = `<div class="beskjed"><span>${sider.trygg(tekst)}</span></div>`;
  if (angre) {
    const knapp = document.createElement("button");
    knapp.textContent = "Angre";
    knapp.onclick = async () => { felt.innerHTML = ""; await lagre(angre); };
    felt.firstChild.append(knapp);
  }
  beskjedTid = setTimeout(() => { felt.innerHTML = ""; }, angre ? 8000 : 4000);
}

// En endring som kan angres ved å legge tilbake dataene slik de var
async function lagreMedAngre(tekst, endring) {
  const foer = structuredClone(data);
  await lagre(endring);
  beskjed(tekst, () => foer);
}

const finn = (liste, id) => liste.find((x) => x.id === Number(id));
// Målingen som vises på Mål-sida akkurat nå
const maaltype = () => R.aktiveMaalinger(data).find((m) => m.id === visning.fane) ?? R.aktiveMaalinger(data)[0];
const erFullfort = (d, id) => d.fullfort.some((f) => f.oppgaveId === Number(id));

// Den lille kalenderen som åpnes fra «Utsett til dato»
const datoboks = document.createElement("dialog");
datoboks.className = "datovelger";
datoboks.setAttribute("aria-labelledby", "datotittel");
document.body.append(datoboks);
let flytting = null; // oppgaven som flyttes, og dagen som er valgt så langt

function tegnDatovelger(endring) {
  Object.assign(flytting, endring);
  datoboks.innerHTML = sider.datovelger(flytting);
}

// ---------- Knapper ----------

const knapper = {
  side: (id) => { Object.assign(visning, { side: id, endrer: null, endrerMaaling: null, visAlle: false, valgt: R.iDag() }); tegn({ tilTopps: true }); },
  dato: (id) => { visning.valgt = id; tegn(); },
  fane: (id) => { Object.assign(visning, { fane: id, endrerMaaling: null, visAlle: false }); tegn(); },

  visSenere: () => { visning.visAlle = !visning.visAlle; tegn(); },
  visAlleMaalinger: () => { visning.visAlle = true; tegn(); },
  rettMaaling: (dato) => { visning.endrerMaaling = dato; tegn(); $("nyverdi").select(); },
  avbrytRett: () => { visning.endrerMaaling = null; tegn(); },
  slettMaaling: (dato) => {
    const type = maaltype();
    return lagreMedAngre(`${type.navn} ${R.kortDato(dato)} er slettet.`, (d) => {
      d.maalinger.find((m) => m.dato === dato)[type.id] = null;
      // Dagen fjernes helt når den er tom. XP-en for å registrere blir stående
      d.maalinger = d.maalinger.filter((m) => R.MAALINGER.some((t) => m[t.id] != null));
    });
  },

  fullfor: async (id, knapp) => {
    let neste = null;
    await lagreMedFeiring((d) => {
      const o = finn(d.oppgaver, id);
      if (!o || erFullfort(d, id)) return;
      d.fullfort.push({ id: d.nesteId++, oppgaveId: o.id, fastId: o.fastId, navn: o.navn, xp: o.xp, dato: R.iDag() });
      // Har oppgaven en oppfølging, legges den inn nå (men aldri to ganger)
      const { oppfolging } = o;
      if (!oppfolging || d.oppgaver.some((x) => x.etterId === o.id)) return;
      neste = { id: d.nesteId++, navn: oppfolging.navn, xp: oppfolging.xp, dato: R.leggTilDager(R.iDag(), oppfolging.dager), fastId: null, skjult: false, oppfolging: null, etterId: o.id };
      d.oppgaver.push(neste);
    }, midtPaa(knapp));
    if (neste) beskjed(neste.dato === R.iDag() ? `Neste: ${neste.navn}.` : `${neste.navn} kommer ${R.langDato(neste.dato)}.`);
  },
  angre: (id) => { $("beskjed").innerHTML = ""; return lagre((d) => {
    d.fullfort = d.fullfort.filter((f) => f.oppgaveId !== Number(id));
    // Oppfølgingen fjernes også, hvis den ikke alt er gjort
    d.oppgaver = d.oppgaver.filter((o) => o.etterId !== Number(id) || erFullfort(d, o.id));
  }); },

  utsett: (id) => {
    const o = finn(data.oppgaver, id);
    if (!o) return;
    return lagreMedAngre(o.fastId ? `${o.navn} er hoppet over i dag.` : `${o.navn} kommer i morgen.`, (d) => {
      const denne = finn(d.oppgaver, id);
      if (denne.fastId) denne.skjult = true;
      else denne.dato = R.leggTilDager(R.iDag(), 1);
    });
  },
  velgDato: (id, knapp) => {
    const o = finn(data.oppgaver, id);
    if (!o) return;
    knapp.closest("details").open = false;
    // En oppgave som alt ligger fram i tid, kan også flyttes til i dag
    const iMorgen = R.leggTilDager(R.iDag(), 1), senere = o.dato > R.iDag(), valgt = senere ? o.dato : iMorgen;
    flytting = { id: o.id, navn: o.navn, tidligst: senere ? R.iDag() : iMorgen };
    tegnDatovelger({ valgt, maaned: valgt.slice(0, 8) + "01" });
    datoboks.showModal();
  },
  datoMaaned: (id) => tegnDatovelger({ maaned: id }),
  datoDag: (id) => tegnDatovelger({ valgt: id }),
  lukkDato: () => datoboks.close(),
  lagreDato: () => {
    const { id, navn, valgt } = flytting;
    datoboks.close();
    return lagreMedAngre(valgt === R.iDag() ? `${navn} er flyttet til i dag.` : `${navn} kommer ${R.langDato(valgt)}.`, (d) => { finn(d.oppgaver, id).dato = valgt; });
  },
  slett: (id) => {
    const o = finn(data.oppgaver, id);
    // XP-en du alt har fått, blir stående
    return o && lagreMedAngre(`${o.navn} er slettet.`, (d) => { d.oppgaver = d.oppgaver.filter((x) => x.id !== o.id); });
  },

  hentTilIDag: (id) => lagre((d) => { finn(d.oppgaver, id).dato = R.iDag(); }),

  endreFast: (id) => { Object.assign(visning, { side: "fastSkjema", endrer: Number(id) }); tegn({ tilTopps: true }); },
  slettFast: (id) => {
    const f = finn(data.faste, id);
    return f && lagreMedAngre(`${f.navn} er slettet for godt.`, (d) => {
      d.faste = d.faste.filter((x) => x.id !== f.id);
      d.oppgaver = d.oppgaver.filter((o) => o.fastId !== f.id);
    });
  },
  velgDager: (id) => document.querySelectorAll("[name=dager]").forEach((k) => { k.checked = id.includes(k.value); }),

  // Viser feiringen for et nytt nivå, med det som er krysset av akkurat nå
  proveFeiring: () => feir({ xp: 0, nyttNivaa: Math.max(2, nivaaNaa().nivaa), valg: {
    lyd: document.querySelector("[name=lyd]").checked,
    effekter: document.querySelector("[name=effekter]").checked,
  } }),
  // Fjerner bare tallene. XP-en for å ha registrert blir stående
  slettMaalinger: () => lagreMedAngre("Alle målinger er slettet.", (d) => { d.maalinger = []; }),
  kopi: () => { $("varsel").close(); return taKopi(); },
  lukkVarsel: () => $("varsel").close(),
  hentKopi: () => $("kopifil").click(),
  slettAlt: async () => {
    if (!confirm("Slette alle oppgaver, XP og målinger? Dette kan ikke angres.")) return;
    visning.side = "idag";
    byttTema("lyst");
    await lagre(() => tomtLager());
    beskjed("Alle dataene dine er slettet.");
  },
};

// ---------- Skjema ----------

// Når et fast gjøremål skal komme: på faste ukedager, eller månedlig
function lesNaar(f) {
  if (f.get("type") !== "maaned") return { dager: f.getAll("dager").sort().join(""), maaned: null };
  return { dager: f.get("maanedsdag"), maaned: { uke: Number(f.get("uke")), hver: Number(f.get("hver")), fra: f.get("fra") } };
}

// Viser riktig del av skjemaet, og datoene det gir
function oppdaterNaar(form) {
  const naar = lesNaar(new FormData(form));
  for (const del of form.querySelectorAll("[data-del]")) del.hidden = (del.dataset.del === "maaned") !== !!naar.maaned;
  if (naar.maaned) $("gangene").textContent = sider.gangene(naar);
}

// Leser oppfølgingen i skjemaet. null = ingen, false = noe er feil utfylt
function lesOppfolging(f) {
  const navn = f.get("oppfnavn").trim(), dager = f.get("oppfdager").trim();
  if (!navn) return null;
  if (!/^\d{1,3}$/.test(dager) || Number(dager) > 365) {
    beskjed("Dager etterpå må være et helt tall fra 0 til 365.");
    return false;
  }
  return { navn, xp: R.STORRELSER.find((s) => s.id === f.get("oppfstorrelse")).xp, dager: Number(dager) };
}

const skjema = {
  rettMaaling: async (f) => {
    const type = maaltype(), tall = R.lesTall(f.get("verdi")), dato = visning.endrerMaaling;
    if (tall === null || tall < type.lav || tall > type.hoy) return beskjed(`${type.navn} må være et tall mellom ${type.lav} og ${type.hoy}.`);
    visning.endrerMaaling = null;
    await lagreMedAngre("Målingen er rettet.", (d) => { d.maalinger.find((m) => m.dato === dato)[type.id] = tall; });
  },

  oppgave: async (f) => {
    const navn = f.get("navn").trim(), s = R.STORRELSER.find((x) => x.id === f.get("storrelse"));
    if (!navn) return beskjed("Skriv inn hva du skal gjøre først.");
    // Datoen kan være fram i tid. Er feltet tomt eller datoen passert, gjelder i dag
    const valgt = f.get("dato"), dato = valgt > R.iDag() ? valgt : R.iDag();
    const oppfolging = lesOppfolging(f);
    if (oppfolging === false) return;
    visning.side = "idag"; // tilbake til lista
    await lagre((d) => { d.oppgaver.push({ id: d.nesteId++, navn, xp: s.xp, dato, fastId: null, skjult: false, oppfolging, etterId: null }); });
    $("innhold").parentElement.scrollTop = 0;
    beskjed(dato > R.iDag() ? `${navn} kommer ${R.langDato(dato)}.` : `${navn} er lagt til.`);
  },

  fast: async (f) => {
    const navn = f.get("navn").trim(), s = R.STORRELSER.find((x) => x.id === f.get("storrelse"));
    const { dager, maaned } = lesNaar(f);
    if (!navn || !dager) return beskjed("Skriv inn et navn og velg minst én dag.");
    const oppfolging = lesOppfolging(f);
    if (oppfolging === false) return;
    const id = visning.endrer;
    Object.assign(visning, { side: "faste", endrer: null }); // tilbake til lista
    await lagre((d) => {
      const nytt = { navn, xp: s.xp, dager, oppfolging, maaned };
      if (maaned) nytt.sistLagt = R.leggTilDager(R.iDag(), -1); // kan komme fra og med i dag
      const fast = finn(d.faste, id);
      if (!fast) { d.faste.push({ id: d.nesteId++, ...nytt }); return; }
      const sammeNaar = maaned && fast.maaned && fast.dager === dager && JSON.stringify({ ...fast.maaned, fra: R.startMaaned(fast.maaned) }) === JSON.stringify(maaned);
      if (sammeNaar) {
        // Bare navn, størrelse eller oppfølging er endret. En som venter på å bli gjort, blir stående
        Object.assign(fast, { navn, xp: s.xp, oppfolging });
        for (const o of d.oppgaver) if (o.fastId === id && !erFullfort(d, o.id)) Object.assign(o, { navn, xp: s.xp, oppfolging });
        return;
      }
      Object.assign(fast, nytt);
      // Dagens utgave lages på nytt, hvis den ikke er fullført eller hoppet over
      d.oppgaver = d.oppgaver.filter((o) => o.fastId !== id || o.skjult || erFullfort(d, o.id));
    });
    $("innhold").parentElement.scrollTop = 0;
    beskjed("Lagret.");
  },

  maaling: async (f) => {
    const verdier = {};
    for (const m of R.MAALINGER) {
      const tekst = (f.get(m.id) ?? "").trim();
      if (!tekst) continue;
      const tall = R.lesTall(tekst);
      if (tall === null || tall < m.lav || tall > m.hoy) return beskjed(`${m.navn} må være et tall mellom ${m.lav} og ${m.hoy}.`);
      verdier[m.id] = tall;
    }
    const typer = Object.keys(verdier);
    if (!typer.length) return beskjed("Skriv inn minst ett tall, for eksempel 86,9.");
    visning.fane = typer[0];
    let fikkXp = false;
    await lagreMedFeiring((d) => {
      const dato = R.iDag();
      let m = d.maalinger.find((x) => x.dato === dato);
      if (!m) d.maalinger.push((m = { dato, vekt: null, midje: null, fett: null }));
      Object.assign(m, verdier);
      // XP bare én gang per dag, uansett tall
      if (!d.fullfort.some((x) => x.navn === "Målinger" && x.oppgaveId === null && x.dato === dato)) {
        d.fullfort.push({ id: d.nesteId++, oppgaveId: null, fastId: null, navn: "Målinger", xp: R.XP_FOR_MAALING, dato });
        fikkXp = true;
      }
    }, { x: innerWidth / 2, y: innerHeight / 2 });
    beskjed(fikkXp ? `Lagret. Du fikk ${R.XP_FOR_MAALING} XP for å registrere.` : "Dagens måling er oppdatert.");
  },

  innstillinger: async (f) => {
    const maal = {};
    for (const m of R.MAALINGER.filter((x) => x.maal && f.has(x.maal))) { // feltet vises bare når målingen er på
      const tekst = f.get(m.maal).trim(), tall = tekst ? R.lesTall(tekst) : null;
      if (tekst && (tall === null || tall < m.lav || tall > m.hoy)) return beskjed(`${m.maalnavn} må være et tall mellom ${m.lav} og ${m.hoy}.`);
      maal[m.maal] = tall;
    }
    await lagre((d) => { Object.assign(d.innstillinger, maal, { lyd: f.has("lyd"), effekter: f.has("effekter") }, Object.fromEntries(R.MAALINGER.map((m) => [m.id, f.has(m.id)]))); });
    beskjed("Innstillingene er lagret.");
  },
};

// ---------- Sikkerhetskopi ----------

async function taKopi() {
  const navn = `levelup-${R.iDag()}.json`;
  const fil = new File([JSON.stringify({ ...data, sisteKopi: R.iDag() })], navn, { type: "application/json" });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [fil] })) {
    try { await navigator.share({ files: [fil] }); } // iPhone: velg «Arkiver i Filer»
    catch (e) { if (e.name === "AbortError") return; lastNed(fil); } // avbrutt: ikke regn det som en kopi
  } else lastNed(fil);
  await lagre((d) => { d.sisteKopi = R.iDag(); });
  beskjed("Kopien er laget. Ta vare på fila et annet sted enn på telefonen.");
}

function lastNed(fil) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(fil);
  a.download = fil.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

async function leggInnKopi(fil) {
  let ny;
  try { ny = lesKopi(await fil.text()); } catch (e) { return beskjed(e.message); }
  if (!confirm(`Kopien har ${ny.fullfort.reduce((n, f) => n + f.xp, 0)} XP. Den erstatter alt som ligger i appen nå. Fortsette?`)) return;
  const foer = structuredClone(data);
  visning.side = "idag";
  await lagre(() => ny);
  beskjed("Kopien er lagt inn.", () => foer);
}

// ---------- Varsel om oppdatering ----------
// Styres fra varsel.json. Vises én gang om dagen til brukeren har tatt kopi, eller datoen er passert.

async function sjekkVarsel() {
  let varsel;
  try { varsel = await (await fetch("varsel.json", { cache: "no-cache" })).json(); }
  catch (e) { return console.warn("Fikk ikke lest varsel.json", e); } // feil i fila skal aldri stoppe appen
  const { aktiv, dato, melding } = varsel ?? {}, dag = R.iDag();
  if (aktiv !== true || visning.installer || $("varsel").open) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dato)) return console.warn("Datoen i varsel.json må skrives som 2027-01-15");
  if (dato < dag) return;

  const nokkel = `varsel-${dato}`;
  const { forst = dag, sist } = JSON.parse(localStorage.getItem(nokkel) ?? "{}");
  if (sist === dag || (sist && data.sisteKopi >= forst)) return;
  localStorage.setItem(nokkel, JSON.stringify({ forst, sist: dag }));

  $("varseltekst").textContent = melding
    || `Det kommer en oppdatering av LevelUP ${R.langDato(dato)}. Ta en sikkerhetskopi før det, så er du trygg på at ingenting går tapt.`;
  $("varsel").showModal();
}

// ---------- Tema ----------

function byttTema(tema) {
  settTema(tema); // fra tema.js
  try { localStorage.setItem(TEMA_NOKKEL, tema); } catch { beskjed("Klarte ikke å huske valget."); }
}

// ---------- Hjelp til å installere ----------

function installeringshjelp() {
  const erApp = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (erApp || !matchMedia("(pointer: coarse)").matches) return "";
  return /iPhone|iPad/.test(navigator.userAgent)
    ? "<p>Trykk på Del-knappen i Safari og velg «Legg til på Hjem-skjerm». Åpne så appen derfra. Det du skriver inn her i nettleseren, blir ikke med.</p>"
    : "<p>Åpne menyen i nettleseren og velg «Installer app» eller «Legg til på startskjermen».</p>";
}

// ---------- Start ----------

const visFeil = (e) => { console.error(e); beskjed("Noe gikk galt, og endringen ble ikke lagret."); };

document.addEventListener("click", (e) => {
  const knapp = e.target.closest("[data-gjor]");
  if (!knapp) return;
  if (["fullfor", "proveFeiring"].includes(knapp.dataset.gjor)) vekkLyd();
  Promise.resolve(knapper[knapp.dataset.gjor](knapp.dataset.id, knapp)).catch(visFeil);
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  if (e.target.dataset.skjema === "maaling") vekkLyd();
  skjema[e.target.dataset.skjema]?.(new FormData(e.target)).catch(visFeil);
});
document.addEventListener("change", (e) => {
  const fast = e.target.closest("[data-skjema=fast]");
  if (fast) oppdaterNaar(fast);
  if (e.target.id === "tema") byttTema(e.target.checked ? "morkt" : "lyst"); // virker med en gang, uten «Lagre»
  if (e.target.id === "kopifil" && e.target.files[0]) leggInnKopi(e.target.files[0]).catch(visFeil).finally(() => { e.target.value = ""; });
});

// Ny dag klokka 04: da lastes appen på nytt, og henter samtidig nyeste utgave
const nyDag = () => !document.hidden && vistDag && vistDag !== R.iDag();

document.addEventListener("visibilitychange", () => {
  if (nyDag()) location.reload();
  else if (!document.hidden && data) sjekkVarsel().catch(console.warn);
});
setInterval(() => { if (nyDag()) location.reload(); }, 60000);

try {
  data = await endre();
  tegn();
  navigator.storage?.persist?.(); // ber telefonen om ikke å rydde bort dataene
  sjekkVarsel().catch(console.warn);
} catch (e) {
  console.error(e);
  $("innhold").innerHTML = "<p>Appen får ikke lagret på denne enheten. Er nettleseren i privat modus? Åpne den i et vanlig vindu.</p>";
}
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(console.error);
