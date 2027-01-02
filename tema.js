// Lyst eller mørkt tema. Kjører før siden tegnes, så appen ikke blinker i feil farge.
// Lyst er standard. Fargene står øverst i style.css.
const TEMA_NOKKEL = "levelup-tema";

function settTema(tema) {
  const morkt = tema === "morkt", merke = (navn) => document.querySelector(`meta[name=${navn}]`);
  document.documentElement.dataset.tema = morkt ? "morkt" : "lyst";
  merke("theme-color").content = morkt ? "#17212b" : "#d5e0df";
  // Hvit klokke på mørk topp. iPhone leser dette bare når appen åpnes
  merke("apple-mobile-web-app-status-bar-style").content = morkt ? "black" : "default";
}

function hentTema() {
  try { return localStorage.getItem(TEMA_NOKKEL); } catch { return null; }
}

settTema(hentTema());
