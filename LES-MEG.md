# LevelUP 2027 – mobilappen

Alt kjører på telefonen. Ingen server, ingen innlogging, og dataene forlater aldri telefonen uten at du tar en kopi.

| Fil | Hva den gjør |
|---|---|
| `js/regler.js` | XP, nivåer, dagsskifte. **Start her når du vil endre noe.** |
| `js/hus.js` | Tegner huset |
| `js/sider.js` | HTML-en til hver side |
| `js/lager.js` | Databasen på telefonen |
| `js/moro.js` | Lyder og effekter. Volumet står øverst. |
| `js/app.js` | Hva som skjer når du trykker |
| `style.css` | Farger og utseende |
| `sw.js` | Gjør at appen virker uten nett. Ny fil i appen? Legg den til i lista her. |

## Prøve på PC-en

    python -m http.server 8000

Åpne http://localhost:8000. Appen virker ikke hvis du bare dobbeltklikker på `index.html`.
