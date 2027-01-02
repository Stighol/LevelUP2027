// Lager HTML-en til hver side. Ingenting lagres her, det skjer i app.js.
import * as R from "./regler.js";
import { tegnHus } from "./hus.js";

// Gjør tekst fra brukeren trygg å vise. Bruk denne på ALT brukeren har skrevet.
export const trygg = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sum = (liste) => liste.reduce((n, x) => n + x.xp, 0);
const stor = (t) => t[0].toUpperCase() + t.slice(1);
const hvis = (test, html) => (test ? (typeof html === "function" ? html() : html) : "");
const tittel = (t) => `<div class="tittel"><h1>${t}</h1></div>`;

const TEGNINGER = {
  idag: ["I dag", "M3.5 11 L12 4 L20.5 11 M6 9.5 V20 H18 V9.5 M10 20 V14.5 H14 V20"],
  kalender: ["Kalender", "M5 5 H19 A1 1 0 0 1 20 6 V19 A1 1 0 0 1 19 20 H5 A1 1 0 0 1 4 19 V6 A1 1 0 0 1 5 5 Z M4 10 H20 M8 3 V7 M16 3 V7"],
  maal: ["Mål", "M4 4 V20 H20 M7.5 15 L11 11 L14 13.5 L19 7.5"],
  faste: ["Faste", "M4 11 V9.5 A3.5 3.5 0 0 1 7.5 6 H19 M16 3 L19 6 L16 9 M20 13 V14.5 A3.5 3.5 0 0 1 16.5 18 H5 M8 15 L5 18 L8 21"],
  innstillinger: ["Innstillinger", "M4 7 H11 M17 7 H20 M4 17 H7 M13 17 H20 M14 4.5 V9.5 M10 14.5 V19.5"],
};
const UNDERSIDER = { statistikk: "kalender", nyOppgave: "idag", fastSkjema: "faste" }; // hvilket menyvalg som lyser
export const meny = (side, data) => Object.entries(TEGNINGER).filter(([id]) => id !== "maal" || R.aktiveMaalinger(data).length).map(([id, [navn, d]]) =>
  `<button data-gjor="side" data-id="${id}" ${hvis(id === (UNDERSIDER[side] ?? side), 'aria-current="page"')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${navn}</button>`).join("");

const prikker = (navn, valg) => `<details class="mer" name="mer">
  <summary aria-label="Flere valg for ${trygg(navn)}">…</summary>
  <div class="valg">${valg.map(([gjor, id, tekst, fare]) => `<button data-gjor="${gjor}" data-id="${id}" ${hvis(fare, 'class="slett"')}>${tekst}</button>`).join("")}</div>
</details>`;

const storrelser = (valgt) => `<fieldset><legend>Hvor mye krever det?</legend>${R.STORRELSER.map((s) =>
  `<label class="str"><input type="radio" name="storrelse" value="${s.id}" ${hvis(s.id === valgt, "checked")}><span><b>${s.navn}</b>${s.xp} XP<br>${s.hint}</span></label>`).join("")}</fieldset>`;

const omDager = (n) => (n === 0 ? "samme dag" : n === 1 ? "dagen etter" : `${n} dager etter`);
const etterpaa = (o) => hvis(o.oppfolging, () => `<small>Etterpå: ${trygg(o.oppfolging.navn)}, ${omDager(o.oppfolging.dager)}</small>`);

// Brukes både for vanlige og faste oppgaver. o = oppfølgingen som finnes fra før, hvis noen
const oppfolgingsfelt = (o) => `<details class="oppfolging" ${hvis(o, "open")}><summary>${o ? "Oppfølging" : "Legg til oppfølging"}</summary>
  <p>Kommer av seg selv når du har fullført oppgaven over.${hvis(o, " Tøm feltet for å fjerne den.")}</p>
  <label class="felt" for="oppfnavn">Hva skal gjøres etterpå?</label>
  <input type="text" id="oppfnavn" name="oppfnavn" maxlength="200" autocomplete="off" value="${trygg(o?.navn)}" placeholder="For eksempel legge klærne på plass">
  <div class="felter">
    <label class="felt">Dager etterpå<input type="text" name="oppfdager" inputmode="numeric" autocomplete="off" value="${o?.dager ?? 1}"></label>
    <label class="felt">Størrelse<select name="oppfstorrelse">${R.STORRELSER.map((s) => `<option value="${s.id}" ${hvis(o ? s.xp === o.xp : s.id === "liten", "selected")}>${s.navn}, ${s.xp} XP</option>`).join("")}</select></label>
  </div>
</details>`;

// ---------- I dag ----------

export function idag(data, { installer, foer, visAlle }) {
  const dag = R.iDag(), total = sum(data.fullfort), n = R.finnNivaa(total);
  const gjort = new Set(data.fullfort.map((f) => f.oppgaveId));
  // Det som gjenstår står øverst. Fullførte ligger nederst, med den siste du fullførte øverst av dem
  const synlige = data.oppgaver.filter((o) => !o.skjult && o.dato <= dag);
  const maanedlige = new Set(data.faste.filter((f) => f.maaned).map((f) => f.id));
  const naarFullfort = (o) => data.fullfort.findIndex((f) => f.oppgaveId === o.id);
  const oppgaver = [
    ...synlige.filter((o) => !gjort.has(o.id)),
    ...synlige.filter((o) => gjort.has(o.id)).sort((a, b) => naarFullfort(b) - naarFullfort(a)),
  ];
  const grense = R.leggTilDager(dag, R.DAGER_FORVARSEL), iMorgen = R.leggTilDager(dag, 1);
  const egne = data.oppgaver.filter((o) => !o.skjult && o.dato > dag), lengerFram = egne.filter((o) => o.dato > grense).length;
  // Forvarsel om månedlige gjøremål. De lages først på selve dagen, så disse radene er bare til å lese
  const varsler = data.faste.filter((f) => f.maaned && !data.oppgaver.some((o) => o.fastId === f.id && !gjort.has(o.id)))
    .map((f) => ({ ...f, dato: R.nesteGang(f, iMorgen), varsel: true })).filter((f) => f.dato <= grense);
  const senere = [...egne.filter((o) => visAlle || o.dato <= grense), ...varsler].sort((a, b) => (a.dato < b.dato ? -1 : a.dato > b.dato ? 1 : 0));
  const kopiForfalt = R.dagerMellom(data.sisteKopi ?? data.startet, dag) >= R.DAGER_MELLOM_KOPI;
  return {
    topp: `<div class="hus">${tegnHus(n, foer ?? n)}<header><h1>Nivå ${n.nivaa}</h1><p>${n.navn}</p></header></div>`,
    innhold: `
    ${hvis(installer, `<div class="boks"><b>Legg appen på Hjem-skjermen først</b>${installer}</div>`)}
    ${hvis(kopiForfalt && !installer, `<div class="boks"><b>På tide med sikkerhetskopi</b><p>Alt ligger bare på denne telefonen.</p><button class="lys" data-gjor="kopi">Ta kopi nå</button></div>`)}
    <p class="igjen">${n.ferdig ? "Huset er ferdig" : `${n.igjen} ${n.enhet} til nivå ${n.nivaa + 1}`}</p>
    <p class="dempet">${n.ferdig ? `${total} XP totalt` : `${n.xp} av ${n.koster} XP på dette nivået`}</p>
    <h2>I dag, ${R.langDato(dag)}</h2>
    ${oppgaver.map((o) => {
      const ferdig = gjort.has(o.id);
      return `<div class="oppgave ${hvis(ferdig, "ferdig")}">
        ${hvis(ferdig, '<span class="hake" aria-label="Fullført">✓</span>')}
        <div class="navn">${trygg(o.navn)}<small>${ferdig ? "Du fikk " : "+"}${o.xp} XP</small>${hvis(!ferdig, () => etterpaa(o))}</div>
        ${hvis(!ferdig, `<button data-gjor="fullfor" data-id="${o.id}" aria-label="Fullført: ${trygg(o.navn)}">Fullført</button>`)}
        ${prikker(o.navn, [
          ferdig ? ["angre", o.id, "Angre"] : ["utsett", o.id, o.fastId ? (maanedlige.has(o.fastId) ? "Hopp over denne gangen" : "Hopp over i dag") : "Utsett til i morgen"],
          ...(ferdig || o.fastId ? [] : [["velgDato", o.id, "Utsett til dato"]]),
          o.fastId ? ["slettFast", o.fastId, "Slett for godt", true] : ["slett", o.id, "Slett", true],
        ])}</div>`;
    }).join("") || '<p class="dempet">Ingen oppgaver i dag. Legg til en under.</p>'}
    <button class="lys" style="margin-top: 22px" data-gjor="side" data-id="nyOppgave">Ny oppgave</button>
    ${hvis(senere.length || lengerFram, () => `<h2>Kommer senere</h2>${senere.map((o) => `<div class="oppgave">
      <div class="navn">${trygg(o.navn)}<small>${stor(R.langDatoAar(o.dato))}, +${o.xp} XP</small>${etterpaa(o)}</div>
      ${hvis(!o.varsel, () => prikker(o.navn, [["hentTilIDag", o.id, "Flytt til i dag"], ["velgDato", o.id, "Endre dato"], ["slett", o.id, "Slett", true]]))}</div>`).join("") || `<p class="dempet">Ingenting de neste ${R.DAGER_FORVARSEL} dagene.</p>`}
    ${hvis(lengerFram, `<button class="lys" style="margin-top: 16px" data-gjor="visSenere">${visAlle ? `Vis bare de neste ${R.DAGER_FORVARSEL} dagene` : `Vis ${lengerFram} til lenger fram`}</button>`)}`)}`,
  };
}

// ---------- Ny oppgave (åpnes fra I dag) ----------

export function nyOppgave() {
  const dag = R.iDag();
  return {
    topp: tittel("Ny oppgave"),
    innhold: `<button class="tilbake" data-gjor="side" data-id="idag">‹ I dag</button>
    <div class="ny"><form data-skjema="oppgave">
      <label class="felt" for="navn">Hva skal du gjøre?</label>
      <input type="text" id="navn" name="navn" maxlength="200" autocomplete="off" placeholder="For eksempel vaske bilen" required>
      <label class="felt" for="dato">Når?</label>
      <input type="date" id="dato" name="dato" value="${dag}" min="${dag}" required>
      ${storrelser("middels")}
      ${oppfolgingsfelt()}
      <button>Legg til</button>
    </form></div>`,
  };
}

// Den lille kalenderen for å flytte en oppgave. Dager før "tidligst" kan ikke velges
export function datovelger({ navn, valgt, maaned, tidligst }) {
  const d = R.tilDato(maaned), antall = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const dager = Array.from({ length: antall }, (_, i) => maaned.slice(0, 8) + String(i + 1).padStart(2, "0"));
  return `<h2 id="datotittel">${trygg(navn)}</h2>
  <p class="dempet">Flyttes til ${R.langDato(valgt)}${hvis(valgt.slice(0, 4) !== R.iDag().slice(0, 4), ` ${valgt.slice(0, 4)}`)}</p>
  <div class="maaned">
    ${maaned > tidligst ? `<button data-gjor="datoMaaned" data-id="${R.leggTilDager(maaned, -1).slice(0, 8)}01" aria-label="Forrige måned">‹</button>` : "<span></span>"}
    <b>${stor(R.MAANEDER[d.getMonth()])} ${d.getFullYear()}</b>
    <button data-gjor="datoMaaned" data-id="${R.leggTilDager(dager.at(-1), 1)}" aria-label="Neste måned">›</button>
  </div>
  <div class="kalender">
    ${["Ma", "Ti", "On", "To", "Fr", "Lø", "Sø"].map((u) => `<div class="ukedag">${u}</div>`).join("")}
    ${"<div></div>".repeat(R.ukedag(maaned))}
    ${dager.map((x, i) => `<button class="rute ${hvis(x === R.iDag(), "i-dag")}" data-gjor="datoDag" data-id="${x}" aria-label="${R.langDato(x)}" ${hvis(x === valgt, 'aria-current="date"')} ${hvis(x < tidligst, "disabled")}>${i + 1}</button>`).join("")}
  </div>
  <div class="knapperad"><button class="lys" data-gjor="lukkDato">Avbryt</button><button class="bred" data-gjor="lagreDato">Lagre</button></div>`;
}

// ---------- Kalender ----------

export function kalender(data, { valgt }) {
  const dag = R.iDag(), d = R.tilDato(valgt), forste = valgt.slice(0, 8) + "01";
  const antall = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const xp = {};
  for (const f of data.fullfort) xp[f.dato] = (xp[f.dato] ?? 0) + f.xp;
  const dager = Array.from({ length: antall }, (_, i) => forste.slice(0, 8) + String(i + 1).padStart(2, "0"));
  const neste = R.leggTilDager(dager.at(-1), 1), denne = data.fullfort.filter((f) => f.dato === valgt);
  return {
    topp: tittel("Kalender"),
    innhold: `<div class="maaned">
      <button data-gjor="dato" data-id="${R.leggTilDager(forste, -1).slice(0, 8)}01" aria-label="Forrige måned">‹</button>
      <b>${stor(R.MAANEDER[d.getMonth()])} ${d.getFullYear()}</b>
      ${neste <= dag ? `<button data-gjor="dato" data-id="${neste}" aria-label="Neste måned">›</button>` : "<span></span>"}
    </div>
    <div class="kalender">
      ${["Ma", "Ti", "On", "To", "Fr", "Lø", "Sø"].map((u) => `<div class="ukedag">${u}</div>`).join("")}
      ${"<div></div>".repeat(R.ukedag(forste))}
      ${dager.map((x, i) => `<button class="rute ${hvis(xp[x], "har-xp")} ${hvis(x === dag, "i-dag")}" data-gjor="dato" data-id="${x}" aria-label="${i + 1}., ${xp[x] ?? 0} XP" ${hvis(x === valgt, 'aria-current="date"')} ${hvis(x > dag, "disabled")}>${i + 1}${hvis(xp[x], `<b>${xp[x]}</b>`)}</button>`).join("")}
    </div>
    <p class="dempet">Det uthevede tallet er XP</p>
    <p class="dempet">Totalt <b>${dager.reduce((n, x) => n + (xp[x] ?? 0), 0)} XP</b> denne måneden</p>
    <h2>${stor(R.langDato(valgt))}${hvis(denne.length, ` = ${sum(denne)} XP`)}</h2>
    ${denne.map((f) => `<div class="linje"><span>${trygg(f.navn)}</span><span>+${f.xp} XP</span></div>`).join("") || '<p class="dempet">Ingen XP denne dagen.</p>'}
    <button class="lys" style="margin-top: 24px" data-gjor="side" data-id="statistikk">Se statistikk</button>`,
  };
}

// ---------- Statistikk (åpnes fra kalenderen) ----------

const ANTALL_DAGER = 7, ANTALL_OPPGAVER = 5; // hvor mye som vises

export function statistikk(data) {
  const topp = tittel("Statistikk"), tilbake = '<button class="tilbake" data-gjor="side" data-id="kalender">‹ Kalender</button>';
  if (!data.fullfort.length) return { topp, innhold: `${tilbake}<p>Ingenting å vise ennå. Fullfør en oppgave først.</p>` };

  // De siste dagene, også de uten XP. Nyeste øverst
  const dager = Array.from({ length: ANTALL_DAGER }, (_, i) => {
    const dato = R.leggTilDager(R.iDag(), -i), denne = data.fullfort.filter((f) => f.dato === dato);
    return { navn: `${stor(R.UKEDAGER[R.ukedag(dato)])} ${R.kortDato(dato)}`, antall: denne.length, xp: sum(denne) };
  });

  // Alle oppgaver slått sammen på navn, de med mest XP øverst
  const perOppgave = new Map();
  for (const f of data.fullfort) {
    const r = perOppgave.get(f.navn) ?? { navn: f.navn, antall: 0, xp: 0 };
    r.antall++;
    r.xp += f.xp;
    perOppgave.set(f.navn, r);
  }
  const beste = [...perOppgave.values()].filter((r) => r.navn !== "Målinger" || R.aktiveMaalinger(data).length).sort((a, b) => b.xp - a.xp).slice(0, ANTALL_OPPGAVER);

  const tabell = (forste, rader, bunn = "") => `<table class="tabell">
    <thead><tr><th scope="col">${forste}</th><th scope="col">Antall</th><th scope="col">XP</th></tr></thead>
    <tbody>${rader.map((r) => `<tr><td>${trygg(r.navn)}</td><td>${r.antall}</td><td>${r.xp}</td></tr>`).join("")}</tbody>${bunn}</table>`;
  return {
    topp,
    innhold: `${tilbake}
    <h2>Siste ${ANTALL_DAGER} dager</h2>
    ${tabell("Dag", dager, `<tfoot><tr><th scope="row">Totalt</th><td>${dager.reduce((n, d) => n + d.antall, 0)}</td><td>${sum(dager)}</td></tr></tfoot>`)}
    <h2>Topp ${ANTALL_OPPGAVER} oppgaver</h2>
    ${tabell("Oppgave", beste)}
    <p class="dempet" style="margin-top: 12px">Siden start: <b>${sum(data.fullfort)} XP</b> på ${data.fullfort.length} fullførte</p>`,
  };
}

// ---------- Mål ----------

export function maal(data, { fane, endrerMaaling, visAlle }) {
  const typer = R.aktiveMaalinger(data);
  const type = typer.find((m) => m.id === fane) ?? typer[0];
  const punkter = data.maalinger.filter((m) => m[type.id] != null).map((m) => ({ dato: m.dato, v: m[type.id] })).sort((a, b) => (a.dato < b.dato ? -1 : 1));
  return {
    topp: tittel("Mål"),
    innhold: `<form data-skjema="maaling"><div class="felter">
      ${typer.map((m) => `<label class="felt">${m.navn}<input type="text" name="${m.id}" inputmode="decimal" autocomplete="off" placeholder="${m.enhet}"></label>`).join("")}
      </div><button class="bred">Lagre målinger</button></form>
    <p class="dempet">Fyll inn det du har målt. Du får ${R.XP_FOR_MAALING} XP for å registrere, uansett hva tallet er.</p>
    <div class="faner">${typer.map((m) => `<button data-gjor="fane" data-id="${m.id}" ${hvis(m === type, 'aria-current="true"')}>${m.navn}</button>`).join("")}</div>
    ${punkter.length ? graf(punkter, type, data.innstillinger[type.maal]) + maaleliste(punkter, type, endrerMaaling, visAlle) : "<p>Ingen målinger ennå. Lagre den første, så kommer grafen her.</p>"}`,
  };
}

// Lista under grafen, nyeste først. De fem siste vises til du ber om alle.
function maaleliste(punkter, type, endrer, visAlle) {
  const nyeste = [...punkter].reverse(), vises = visAlle ? nyeste : nyeste.slice(0, 5);
  return `<h2>Målinger</h2>
  ${vises.map((p) => (p.dato === endrer
    ? `<form class="oppgave rett" data-skjema="rettMaaling">
        <label class="navn" for="nyverdi">${R.kortDato(p.dato)}<small>${type.enhet}</small></label>
        <input type="text" id="nyverdi" name="verdi" inputmode="decimal" autocomplete="off" value="${String(p.v).replace(".", ",")}">
        <button>Lagre</button><button type="button" class="avbryt" data-gjor="avbrytRett">Avbryt</button></form>`
    : `<div class="oppgave"><div class="navn">${R.visTall(p.v)} ${type.enhet}<small>${R.kortDato(p.dato)} ${p.dato.slice(0, 4)}</small></div>
        ${prikker(`målingen ${R.kortDato(p.dato)}`, [["rettMaaling", p.dato, "Endre"], ["slettMaaling", p.dato, "Slett", true]])}</div>`)).join("")}
  ${hvis(nyeste.length > vises.length, `<button class="lys" data-gjor="visAlleMaalinger">Vis alle ${nyeste.length}</button>`)}`;
}

function graf(punkter, type, maal) {
  const alle = punkter.map((p) => p.v).concat(maal ?? []);
  const lav = Math.floor(Math.min(...alle)) - 1, hoy = Math.floor(Math.max(...alle)) + 2;
  const y = (v) => +(136 - (124 * (v - lav)) / (hoy - lav)).toFixed(1);
  const forste = punkter[0], siste = punkter.at(-1), dager = R.dagerMellom(forste.dato, siste.dato);
  const x = (p) => (dager ? +(46 + (286 * R.dagerMellom(forste.dato, p.dato)) / dager).toFixed(1) : 189);
  const endring = siste.v - forste.v, tegn = endring > 0.04 ? "+" : endring < -0.04 ? "−" : "";
  return `<div class="siste"><b>${R.visTall(siste.v)} ${type.enhet}</b>${hvis(dager, `<span class="dempet">${tegn}${R.visTall(Math.abs(endring))} ${type.enhet} siden ${R.kortDato(forste.dato)}</span>`)}</div>
  <svg class="graf" viewBox="0 0 342 170" role="img" aria-label="${type.navn} over tid, siste måling ${R.visTall(siste.v)} ${type.enhet}">
    ${[lav, (lav + hoy) / 2, hoy].map((v) => `<line x1="40" x2="338" y1="${y(v)}" y2="${y(v)}" stroke="var(--linje)"/><text x="32" y="${y(v) + 4.5}" text-anchor="end">${String(v).replace(".", ",")}</text>`).join("")}
    ${hvis(maal, `<line x1="40" x2="338" y1="${y(maal)}" y2="${y(maal)}" stroke="var(--maallinje)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="338" y="${y(maal) - 6}" text-anchor="end" style="fill: var(--maallinje)">${type.maalnavn}</text>`)}
    <polyline points="${punkter.map((p) => `${x(p)},${y(p.v)}`).join(" ")}" fill="none" stroke="var(--gronn)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${punkter.map((p) => `<circle cx="${x(p)}" cy="${y(p.v)}" r="${p === siste ? 5.5 : 3}" fill="var(--gronn)"/>`).join("")}
    ${hvis(dager, `<text x="40" y="164">${R.kortDato(forste.dato)}</text>`)}<text x="338" y="164" text-anchor="end">${R.kortDato(siste.dato)}</text>
  </svg>`;
}

// ---------- Faste ----------

export function faste(data) {
  return {
    topp: tittel("Faste gjøremål"),
    innhold: `<p style="margin: 0">Disse kommer av seg selv i dagens liste når du har valgt at de skal komme.</p>
    <button class="lys" style="margin-top: 16px" data-gjor="side" data-id="fastSkjema">Nytt fast gjøremål</button>
    <h2>Gjøremål</h2>
    ${data.faste.map((x) => `<div class="oppgave"><div class="navn">${trygg(x.navn)}<small>+${x.xp} XP, ${R.naarSomTekst(x)}</small>${hvis(x.maaned, () => `<small>Neste gang ${R.langDatoAar(R.nesteGang(x, x.sistLagt >= R.iDag() ? R.leggTilDager(x.sistLagt, 1) : R.iDag()))}</small>`)}${etterpaa(x)}</div>
      ${prikker(x.navn, [["endreFast", x.id, "Endre"], ["slettFast", x.id, "Slett for godt", true]])}</div>`).join("") || '<p class="dempet">Ingen faste gjøremål ennå.</p>'}`,
  };
}

const velg = (navn, felt, valg, valgt) => `<label class="felt">${navn}<select name="${felt}">${valg.map(([v, tekst]) =>
  `<option value="${v}" ${hvis(String(v) === String(valgt), "selected")}>${tekst}</option>`).join("")}</select></label>`;

// De tre neste gangene, så du ser at du har valgt riktig
export function gangene(fast) {
  const ganger = [R.nesteGang(fast, R.iDag())];
  while (ganger.length < 3) ganger.push(R.nesteGang(fast, R.leggTilDager(ganger.at(-1), 1)));
  const [a, b, c] = ganger.map(R.langDatoAar);
  return `Kommer ${a}, så ${b} og ${c}. Den blir stående til du har gjort den.`;
}

// Nytt fast gjøremål, eller endre et som finnes (åpnes fra Faste)
export function fastSkjema(data, { endrer }) {
  const f = data.faste.find((x) => x.id === endrer);
  const storrelse = R.STORRELSER.find((s) => s.xp === f?.xp)?.id ?? "middels";
  const m = f?.maaned, maaneder = Array.from({ length: 12 }, (_, i) => R.leggTilMaaneder(R.iDag().slice(0, 7), i));
  return {
    topp: tittel(f ? "Endre gjøremål" : "Nytt gjøremål"),
    innhold: `<button class="tilbake" data-gjor="side" data-id="faste">‹ Faste</button>
    <div class="ny"><form data-skjema="fast">
      <label class="felt" for="navn">Hva skal du gjøre?</label>
      <input type="text" id="navn" name="navn" maxlength="200" autocomplete="off" value="${trygg(f?.navn)}" placeholder="For eksempel ta ut søpla" required>
      <fieldset><legend>Hvor ofte?</legend>
        <label class="str"><input type="radio" name="type" value="uke" ${hvis(!m, "checked")}><span><b>Ukentlig</b></span></label>
        <label class="str"><input type="radio" name="type" value="maaned" ${hvis(m, "checked")}><span><b>Månedlig</b></span></label>
      </fieldset>
      <div data-del="uke" ${hvis(m, "hidden")}>
        <fieldset class="dager"><legend>Hvilke dager?</legend>
          ${R.UKEDAGER.map((u, i) => `<label class="dag"><input type="checkbox" name="dager" value="${i}" aria-label="${u}" ${hvis(!m && f?.dager.includes(i), "checked")}><span>${stor(u.slice(0, 2))}</span></label>`).join("")}
        </fieldset>
        <div class="snarvei"><button type="button" data-gjor="velgDager" data-id="01234">Mandag til fredag</button><button type="button" data-gjor="velgDager" data-id="0123456">Hver dag</button></div>
      </div>
      <div data-del="maaned" ${hvis(!m, "hidden")}>
        <div class="felter">
          ${velg("Hvilken", "uke", R.UKER.map((u, i) => [i + 1, stor(u)]), m?.uke)}
          ${velg("Ukedag", "maanedsdag", R.UKEDAGER.map((u, i) => [i, stor(u)]), m && f.dager)}
        </div>
        <div class="felter">
          ${velg("Kommer", "hver", R.INTERVALLER.map((x) => [x.hver, x.navn]), m?.hver)}
          ${velg("Fra og med", "fra", maaneder.map((x) => [x, `${stor(R.MAANEDER[Number(x.slice(5)) - 1])} ${x.slice(0, 4)}`]), m && R.startMaaned(m))}
        </div>
        <p class="dempet" id="gangene" role="status">${gangene(m ? { ...f, maaned: { ...m, fra: R.startMaaned(m) } } : { dager: "0", maaned: { uke: 1, hver: 1, fra: maaneder[0] } })}</p>
      </div>
      ${storrelser(storrelse)}${oppfolgingsfelt(f?.oppfolging)}<button>${f ? "Lagre endringer" : "Legg til"}</button>
    </form></div>`,
  };
}

// ---------- Innstillinger ----------

export function innstillinger(data) {
  const i = data.innstillinger, medMaal = R.aktiveMaalinger(data).filter((m) => m.maal);
  return {
    topp: tittel("Innstillinger"),
    innhold: `<div class="innstillinger"><label class="bryter"><span>Mørkt tema<small>Lukk appen og åpne den igjen etter et bytte, så får klokka øverst også riktig farge.</small></span><input type="checkbox" role="switch" id="tema" ${hvis(document.documentElement.dataset.tema === "morkt", "checked")}></label></div>
    <form data-skjema="innstillinger" class="innstillinger">
      <label class="bryter"><span>Lyder<small>Når du fullfører noe eller når et nytt nivå.</small></span><input type="checkbox" name="lyd" ${hvis(i.lyd !== false, "checked")}></label>
      <label class="bryter"><span>Effekter<small>Konfetti, XP som svever og deler som faller på plass.</small></span><input type="checkbox" name="effekter" ${hvis(i.effekter !== false, "checked")}></label>
      <h2>Målinger</h2>
      <p class="dempet">Velg hva du vil registrere. Skrur du av alle, forsvinner Mål fra menyen. Det du har registrert, blir spart.</p>
      ${R.MAALINGER.map((m) => `<label class="bryter"><span>${m.langtNavn ?? m.navn}</span><input type="checkbox" name="${m.id}" ${hvis(i[m.id] !== false, "checked")}></label>`).join("")}
      ${hvis(medMaal.length, () => `<div class="felter" style="margin: 0">${medMaal.map((m) =>
        `<label class="felt">${m.maalnavn} (${m.enhet})<input type="text" name="${m.maal}" inputmode="decimal" autocomplete="off" placeholder="Valgfritt" value="${i[m.maal] == null ? "" : String(i[m.maal]).replace(".", ",")}"></label>`).join("")}</div>
      <p class="dempet" style="margin-bottom: 18px">Vises som en stiplet linje i grafen.</p>`)}
      <button class="bred">Lagre innstillinger</button>
      <button type="button" class="lys" data-gjor="proveFeiring">Prøv feiringen</button>
      ${hvis(data.maalinger.length, '<button type="button" class="lys fare" data-gjor="slettMaalinger">Slett alle målinger</button>')}
    </form>
    <h2 style="border: 0; padding: 0; margin-top: 36px">Sikkerhetskopi</h2>
    <p class="dempet">Alt ligger bare på denne telefonen. ${data.sisteKopi ? `Siste kopi: ${R.kortDato(data.sisteKopi)}.` : "Du har ikke tatt kopi ennå."}</p>
    <button class="lys" data-gjor="kopi">Ta kopi</button>
    <button class="lys" data-gjor="hentKopi">Legg inn kopi</button>
    <input type="file" id="kopifil" accept=".json,application/json" hidden>
    <h2 style="border: 0; padding: 0; margin-top: 36px">Slette alt</h2>
    <p class="dempet">Fjerner oppgaver, XP og målinger fra telefonen. Kopier du har lagret andre steder, må du slette selv.</p>
    <button class="lys fare" data-gjor="slettAlt">Slett alle dataene mine</button>`,
  };
}
