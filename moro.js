// Lyder og effekter når du fullfører noe. Lydene lages her i koden, så det er ingen lydfiler.
import { NIVAAER, SISTE_NIVAA } from "./regler.js";

const VOLUM = 0.9; // 0 = stille, 1 = høyest
const FARGER = ["#9d5040", "#3f6350", "#f2d58c", "#b7cdd3", "#8b8f8a"];
const roligSkjerm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Lyd ----------

let lydkort = null;

// Telefonen tillater bare lyd som starter fra et trykk, så dette kalles med en gang du trykker
export function vekkLyd() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = "ambient"; // ikke stopp musikk som spilles
    lydkort ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (lydkort.state !== "running") lydkort.resume().catch(() => {});
  } catch { lydkort = null; }
}

function tone(kort, ut, frekvens, start, varighet, styrke, form = "triangle") {
  const o = kort.createOscillator(), v = kort.createGain();
  o.type = form;
  o.frequency.value = frekvens;
  v.gain.setValueAtTime(0.0001, start);
  v.gain.exponentialRampToValueAtTime(styrke, start + 0.012);
  v.gain.exponentialRampToValueAtTime(0.0001, start + varighet);
  o.connect(v).connect(ut);
  o.start(start);
  o.stop(start + varighet + 0.02);
}

// Et dumpt klask, som når en stein legges på plass
function klask(kort, ut, start) {
  const o = kort.createOscillator(), v = kort.createGain();
  o.frequency.setValueAtTime(210, start);
  o.frequency.exponentialRampToValueAtTime(70, start + 0.09);
  v.gain.setValueAtTime(0.5, start);
  v.gain.exponentialRampToValueAtTime(0.0001, start + 0.13);
  o.connect(v).connect(ut);
  o.start(start);
  o.stop(start + 0.15);
}

function utgang(kort) {
  const v = kort.createGain();
  v.gain.value = VOLUM;
  v.connect(kort.destination);
  return v;
}

// Større oppgave gir flere klask og flere toner
export function lydFullfort(kort, xp) {
  const ut = utgang(kort), naa = kort.currentTime + 0.02;
  const trinn = xp >= 40 ? 4 : xp >= 20 ? 3 : xp >= 10 ? 2 : 1;
  for (let i = 0; i < trinn; i++) klask(kort, ut, naa + i * 0.08);
  [523, 659, 784, 1047, 1319].slice(0, trinn + 1).forEach((f, i) => tone(kort, ut, f, naa + 0.1 + i * 0.08, 0.35, 0.22));
}

export function lydNyttNivaa(kort) {
  const ut = utgang(kort), naa = kort.currentTime + 0.02;
  [0, 0.1, 0.2].forEach((t) => klask(kort, ut, naa + t));
  [392, 523, 659, 784].forEach((f, i) => tone(kort, ut, f, naa + 0.3 + i * 0.12, 0.3, 0.22));
  [523, 659, 784, 1047].forEach((f) => tone(kort, ut, f, naa + 0.82, 1.5, 0.15));
  [1568, 2093, 1568, 2637].forEach((f, i) => tone(kort, ut, f, naa + 1 + i * 0.13, 0.4, 0.05, "sine"));
}

// ---------- Effekter ----------

function lag(klasse, html = "") {
  const e = document.createElement("div");
  e.className = klasse;
  e.setAttribute("aria-hidden", "true");
  e.innerHTML = html;
  document.body.append(e);
  return e;
}

function svevendeXp(xp, sted) {
  const e = lag("svev", `+${xp} XP`);
  e.style.left = `${sted.x}px`;
  e.style.top = `${sted.y}px`;
  setTimeout(() => e.remove(), 1200);
}

function konfetti() {
  const boks = lag("konfetti"), hoyde = innerHeight;
  for (let i = 0; i < 80; i++) {
    const bit = document.createElement("i"), side = i % 2 ? 1 : -1;
    const x = (Math.random() - 0.5) * innerWidth * 1.1, opp = -hoyde * (0.15 + Math.random() * 0.3), snurr = side * (200 + Math.random() * 500);
    bit.style.background = FARGER[i % FARGER.length];
    boks.append(bit);
    bit.animate([
      { transform: "translate(0, 0) rotate(0)", opacity: 1, easing: "cubic-bezier(.1,.7,.4,1)" },
      { transform: `translate(${x * 0.8}px, ${opp}px) rotate(${snurr / 2}deg)`, opacity: 1, offset: 0.3, easing: "cubic-bezier(.5,0,.9,.6)" },
      { transform: `translate(${x}px, ${hoyde * 0.75}px) rotate(${snurr}deg)`, opacity: 0.9 },
    ], { duration: 1900 + Math.random() * 1100, delay: Math.random() * 150, fill: "both" });
  }
  setTimeout(() => boks.remove(), 3400);
}

function nivaaSkilt(nivaa) {
  const ferdig = NIVAAER[nivaa - 2], siste = nivaa > NIVAAER.length;
  document.querySelector(".nivaaskilt")?.remove();
  const e = lag("nivaaskilt", `<div><b>Nivå ${nivaa}!</b><span>${ferdig.bestemt} er på plass.</span><span>${siste ? `${SISTE_NIVAA}. Huset er ferdig!` : `Neste: ${NIVAAER[nivaa - 1].navn.toLowerCase()}`}</span></div>`);
  e.removeAttribute("aria-hidden");
  e.setAttribute("role", "status");
  e.onclick = () => e.remove();
  setTimeout(() => e.remove(), 4200);
}

// Kalles etter at XP-en er lagret. valg = { lyd: true/false, effekter: true/false }
export function feir({ xp, nyttNivaa, sted, valg }) {
  if (valg.lyd && lydkort) (nyttNivaa ? lydNyttNivaa(lydkort) : lydFullfort(lydkort, xp));
  if (!valg.effekter) return;
  if (nyttNivaa) nivaaSkilt(nyttNivaa);
  if (roligSkjerm()) return; // telefonen er satt til «Reduser bevegelse»
  if (nyttNivaa) konfetti();
  else if (sted) svevendeXp(xp, sted);
}
