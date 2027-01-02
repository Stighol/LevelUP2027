# LevelUP 2027 – mobilappen

Alt kjører på telefonen. Ingen server, ingen innlogging, og dataene forlater aldri telefonen uten at du tar en kopi.

| Fil | Hva den gjør |
|---|---|
| `regler.js` | XP, nivåer, dagsskifte. **Start her når du vil endre noe.** |
| `hus.js` | Tegner huset |
| `sider.js` | HTML-en til hver side |
| `lager.js` | Databasen på telefonen |
| `moro.js` | Lyder og effekter. Volumet står øverst. |
| `app.js` | Hva som skjer når du trykker |
| `style.css` | Farger og utseende. Lyst og mørkt tema står øverst, også fargene på huset. |
| `tema.js` | Husker om du bruker lyst eller mørkt tema |
| `sw.js` | Gjør at appen virker uten nett. Ny fil i appen? Legg den til i lista her. |

## Varsle om en oppdatering

Rediger `varsel.json`:

- `"aktiv": true` slår varselet på, `false` slår det av.
- `"dato"` er dagen oppdateringen kommer, skrevet som `2027-01-15`. Varselet stopper av seg selv etter den.
- `"melding"` kan stå tom. Da brukes en ferdig tekst. Skriver du noe, vises det i stedet.

## Prøve på PC-en

    python -m http.server 8000

Åpne http://localhost:8000. Appen virker ikke hvis du bare dobbeltklikker på `index.html`.
