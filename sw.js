// Gjør at appen virker uten nett.
// Med nett hentes alltid nyeste utgave. Uten nett brukes det som ble lagret sist.
// Dette gjelder bare filene i appen. Dataene dine ligger i lager.js sin database.
const LAGER = "levelup-filer";
const FILER = [
  "./", "style.css", "manifest.webmanifest", "ikon-180.png", "ikon-192.png", "ikon-512.png",
  "app.js", "sider.js", "hus.js", "regler.js", "lager.js", "moro.js", "tema.js", "varsel.json",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(LAGER)
    .then((c) => c.addAll(FILER.map((f) => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) e.respondWith(nettForst(e.request));
  else if (url.hostname.startsWith("fonts.")) e.respondWith(lagerForst(e.request));
});

async function nettForst(foresporsel) {
  const lager = await caches.open(LAGER);
  const lagret = await lager.match(foresporsel, { ignoreSearch: true });
  const fraNett = fetch(foresporsel.url, { cache: "no-cache" }).then((svar) => {
    if (svar.ok) lager.put(foresporsel, svar.clone());
    return svar;
  });
  if (!lagret) return fraNett;
  // Tregt nett? Vent høyst tre sekunder før den lagrede utgaven brukes
  const venting = new Promise((ferdig) => setTimeout(() => ferdig(lagret), 3000));
  return Promise.race([fraNett.then((s) => (s.ok ? s : lagret)).catch(() => lagret), venting]);
}

async function lagerForst(foresporsel) {
  const lager = await caches.open(LAGER);
  const lagret = await lager.match(foresporsel);
  if (lagret) return lagret;
  const svar = await fetch(foresporsel);
  if (svar.ok || svar.type === "opaque") lager.put(foresporsel, svar.clone());
  return svar;
}
