// Tegner huset. Hver byggedel er én liten figur, og antallet følger XP-en.
// Fargene står øverst i style.css, ett sett for lyst og ett for mørkt tema.
// Sender du med "foer" (nivået før siste oppgave), faller de nye delene på plass.
import { NIVAAER } from "./regler.js";

const antallDeler = (n) => NIVAAER.map((x, i) => (n.nivaa > i + 1 ? x.deler : n.nivaa === i + 1 ? n.bygd : 0));

export function tegnHus(n, foer = n) {
  // Hvor mange deler er bygd på nivå 1–5?
  const [stein, planker, vinduer, tak, pipe] = antallDeler(n), gamle = antallDeler(foer);
  let nr = 0; // de nye delene kommer én etter én
  const del = (nivaa, i, figur) => (i < gamle[nivaa] ? figur : `<g class="ny-del" style="animation-delay: ${Math.min(nr++, 12) * 80}ms">${figur}</g>`);
  const rekke = (nivaa, antall, tegn) => Array.from({ length: antall }, (_, i) => del(nivaa, i, tegn(i, i >> 1, i % 2))).join("");
  const rute = (x, y, b, h, farge, mer = "") => `<rect x="${x}" y="${y}" width="${b}" height="${h}" fill="${farge}" ${mer}/>`;
  const glass = n.ferdig ? "var(--glass-lys)" : "var(--glass)";
  const hvit = 'fill="none" stroke="var(--karm)" stroke-width="3"';
  const graa = ["var(--stein-1)", "var(--stein-2)", "var(--stein-3)", "var(--stein-4)"];

  return `<svg viewBox="0 0 390 320" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Huset ditt, nivå ${n.nivaa}">
    <path d="M-1200 230 L0 206 L58 158 L104 190 L168 132 L236 184 L292 148 L390 212 L1600 230 V290 H-1200 Z" fill="var(--fjell-bak)"/>
    <path d="M-1200 230 L0 244 L70 214 L150 238 L240 206 L322 232 L390 216 L1600 236 V290 H-1200 Z" fill="var(--fjell-foran)"/>
    <rect x="-1200" y="280" width="2800" height="40" fill="var(--bakke)"/>
    <path d="M82 252 V162 H308 V252 M70 162 L195 90 L320 162 Z M112 188 h34 v30 h-34 Z M244 188 h34 v30 h-34 Z M180 252 v-56 h30 v56 M70 280 V252 H320 V280 M246 119 V80 H270 V133" fill="none" stroke="var(--omriss)" stroke-width="1.5" stroke-dasharray="5 5"/>
    ${/* 1: Grunnmur */ rekke(0, stein, (i) => rute(70.8 + 25 * (i % 10), i < 10 ? 267 : 253, 23.5, 12.5, graa[(i * 3 + (i > 9)) % 4], 'rx="2.5"'))}
    ${/* 2: Planker */ rekke(1, planker, (i, rad, hoyre) => {
      const skjot = rad % 2 ? 88 : 138;
      return rute(hoyre ? 82 + skjot : 82, 243.4 - 9 * rad, hoyre ? 226 - skjot : skjot - 1, 8.2, rad % 2 ? "var(--planke-2)" : "var(--planke-1)");
    })}
    ${/* 3: Vinduer og dører */ n.nivaa >= 3 ? '<path d="M112 188 h34 v30 h-34 Z M244 188 h34 v30 h-34 Z M180 196 h30 v56 h-30 Z" fill="var(--hull)"/>' : ""}
    ${[
      `<path d="M112 188 h34 v30 h-34 Z M129 188 v30" ${hvit}/>`, rute(113.5, 189.5, 14, 27, glass), rute(130.5, 189.5, 14, 27, glass),
      `<path d="M244 188 h34 v30 h-34 Z M261 188 v30" ${hvit}/>`, rute(245.5, 189.5, 14, 27, glass), rute(262.5, 189.5, 14, 27, glass),
      `<path d="M180 196 h30 v56 h-30 Z" ${hvit}/>`, rute(181.5, 197.5, 27, 53, "var(--dor)"),
    ].slice(0, vinduer).map((figur, i) => del(2, i, figur)).join("")}
    ${/* 4: Tak */ rekke(3, tak, (i, rad, hoyre) => {
      const bunn = 162 - 7.2 * rad, topp = bunn - 6.6, bredde = (y) => (hoyre ? 1 : -1) * Math.max(0, (125 * (y - 90)) / 72);
      return `<polygon points="195,${topp} ${195 + bredde(topp)},${topp} ${195 + bredde(bunn)},${bunn} 195,${bunn}" fill="${rad % 2 ? "var(--tak-2)" : "var(--tak-1)"}"/>`;
    })}
    ${/* 5: Pipe */ rekke(4, pipe, (i, rad, hoyre) => rute(246.3 + 12 * hoyre, 129.5 - 5.5 * rad, 11.4, 4.7, (i + rad) % 2 ? "var(--pipe-2)" : "var(--pipe-1)", 'rx="1"'))}
    ${/* 6: Røyk */ n.ferdig ? '<g fill="var(--royk)"><path d="M253 76 C246 66 262 60 256 50 C250 40 268 34 266 20 C276 32 268 42 271 50 C275 60 263 66 264 76 Z"/><circle cx="276" cy="26" r="8" opacity="0.8"/><circle cx="292" cy="16" r="6" opacity="0.6"/></g>' : ""}
  </svg>`;
}
