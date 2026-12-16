@AGENTS.md

# CLAUDE.md — energiakalkulaator.ee

Projekti arhitektuur ja arendusreeglid Claude'ile ja Claude Code'ile.
Koostatud koodi põhjal 2026-12-16 (commit `3d9d072`). Kui kood ja see fail lähevad lahku, on kood tõe allikas — uuenda siis seda faili.

Seotud dokumendid: [PROJECT_STATUS.md](PROJECT_STATUS.md) · [METHODOLOGY.md](METHODOLOGY.md) · [ROADMAP.md](ROADMAP.md) · [CHANGELOG.md](CHANGELOG.md) · `docs/projekt-2/`

## 1. Mis see projekt on

Veebirakendus www.energiakalkulaator.ee: eestikeelsed energiakalkulaatorid (päikesejaam, peak shaving, VPP, EV laadimine, elektripaketid), börsihinna vaade ja energiaprognoos ning **tööstusmoodul** (`/kalkulaatorid/toostus`) — tööstusettevõtte tarbimisprofiili, PV ja aku tehniline ning majanduslik hinnang. Tööstusmoodul on Kenneth Alto TalTech Projekt 2 tulemus ja võimaliku magistritöö alus.

Kogu nähtav kasutajaliides on **eesti keeles**. Ära sega seda projekti Kennethi teise projektiga (KAIDLY).

## 2. Tehnoloogiapakk

| Kiht | Tehnoloogia |
|---|---|
| Raamistik | Next.js 16.2.1 (App Router, Turbopack), React 19.2.4 |
| Keel | TypeScript 5 (`strict`), alias `@/* → src/*` |
| Stiil | Tailwind CSS 4 (`@tailwindcss/postcss`) |
| Unit-testid | Vitest 4 (`src/**/*.test.ts`, `tests/unit/**`) |
| E2E | Playwright 1.59 (`tests/e2e`, port 4173) |
| PDF | `pdf-lib` (serveris `/api/pdf/generate`, kliendis tööstusraport) |
| Maksed | Stripe (kood olemas, **välja lülitatud**: `FEATURES.paywallEnabled = false`) |
| Analüütika | `@vercel/analytics` küpsisenõusoleku taga |
| Deploy | Vercel (eeldatav, README põhjal) |

> **NB!** `AGENTS.md`: see Next.js versioon erineb treeningandmetest. Enne Next.js API-de kasutamist loe `node_modules/next/dist/docs/`.

## 3. Käsud

```bash
npm ci               # sõltuvused
npm run dev          # arendus, http://localhost:3000
npm test             # Vitest (unit) — peab olema roheline
npx tsc --noEmit     # tüübikontroll
npm run lint         # ESLint (2026-12-16 seisuga 25 viga, vt PROJECT_STATUS.md; CI-s mitteblokeeriv)
npm run build        # tootmisbuild — peab läbima
npm run test:e2e     # Playwright (vajab Chromiumi: npx playwright install chromium)
```

## 4. Arhitektuur

```
src/
  app/                      Next.js marsruudid (lehed + API)
    api/elering/nps         Eleringi NPS börsihinna proksi (start, end, area)
    api/nordpool            7 päeva keskmine EE hind (tegelikult Eleringi API!) + fallback
    api/sun                 Päikesetõus/-loojang (Open-Meteo)
    api/pdf/generate        Kodukalkulaatori PDF (pdf-lib)
    api/stripe/*            Checkout, webhook, session-status (paywall väljas)
    kalkulaatorid/toostus   Tööstusmoodul
    kalkulaatorid/*         Teised kalkulaatorid
    borsihind, hinnad, energiaprognoos, ...
  components/               UI (React, "use client")
    industrial-pv-battery-page.tsx   Tööstusmooduli peakomponent (~1560 rida, olek + töövoog)
    industrial/*            Tööstusmooduli tulemuste vaated, graafikud, prindiraport
  lib/
    calculators/            ARVUTUSMUDELID (puhtad funktsioonid, UI-st sõltumatud)
      industrial.ts               Aastane PV+aku mudel (KPI-d, tasuvus)
      industrial-scenarios.ts     4 stsenaariumi võrdlus (kasutab industrial.ts)
      industrial-timeseries.ts    Ajasammupõhine simulatsioon + majandus
      solar.ts, peak-shaving.ts, vpp.ts, ev.ts, electricity-plan.ts, finance.ts
    consumption/            Tööstusmooduli tarbimis-CSV parser, profiili kokkuvõte, insight
    market/                 Hinna-CSV parser, Elering → hinnaread, hinnaseeria sidumine
    import/, csv/           Kodukalkulaatorite (peak shaving) CSV import — ERALDI parser
    elering.ts              Eleringi NPS klient, ühikuteisendused, KM 24%
    time/tallinn.ts         Europe/Tallinn ↔ UTC teisendused, CSV ajatempli parser
    weather/, forecast/     Open-Meteo prognoos ja ajalooline päikesekiirgus
    pdf/                    PDF genereerimine
    industrial/demo-data.ts Sünteetilised demo-CSV-d (7 × 24 h, märts 2026)
  data/                     Elektripaketid, võrgutasud (Elektrilevi — praegu nullid!)
  types/calculator.ts       Kodu-PV kalkulaatori tüübid
docs/projekt-2/             Projekt 2 aruande materjalid
tests/e2e/                  Playwright smoke-testid
```

### Tööstusmooduli andmevoog

```
CSV (timestamp, consumption_kwh)
  → parseConsumptionCsv          (Tallinna seinakell; Z/+hh:mm teisendatakse)
  → summarizeConsumptionProfile  (aastane MWh, päevane osakaal 08–20, tipp kW, intervall)
  → vormiväljad
        ├─ calculateIndustrial / calculateIndustrialScenarios  → PEALKIRJA-KPI-d, tasuvus, 4 stsenaariumi
        └─ simulateIndustrialTimeseries (+ priceSeries)       → ajapõhine paneel, perioodi €
Hinnad: keskmine (vorm) | hinna-CSV | Elering EE (/api/elering/nps → eleringPointsToPriceRows)
        → matchPriceSeriesToConsumption (sammu keskmine → täpne → sama tund → lähim ≤2 h → vormi keskmine)
```

Oluline: **pealkirja-KPI-d ja stsenaariumite võrdlus tulevad aastasest (tabel-)mudelist**, mitte ajapõhisest simulatsioonist. Need kaks võivad anda väga erinevaid tulemusi (vt METHODOLOGY.md §6).

## 5. Arendusreeglid

### Üldine
1. **Repositoorium on peamine tehniline allikas.** Ära eelda, et dokumenteeritud funktsioon töötab, enne kui oled koodi ja teste kontrollinud.
2. **Analüüsi enne muutmist.** Loe asjassepuutuvat koodi ja teste; ära kirjuta töötavat koodi põhjuseta ümber.
3. **Arvutusmudelid eraldi UI-st.** Kogu arvutus `src/lib/**` puhaste funktsioonidena; komponendid ainult kutsuvad. Ära lisa arvutusloogikat `.tsx` failidesse.
4. **Modulaarne ja testitav.** Iga uus valem või mudel saab unit-testi, mis kontrollib vähemalt üht käsitsi arvutatud väärtust ja energia-/rahabilanssi.
5. **Säilita olemasolevad kalkulaatorid ja börsihinna funktsioonid** (`/borsihind`, `/hinnad`, `/api/elering/nps`, `/api/nordpool`, kõik `/kalkulaatorid/*`).
6. **Iga muudatuse järel**: `npm test`, `npx tsc --noEmit`, `npm run build`; arvutusmuudatuse korral kontrolli ka tulemust käsitsi.
7. **Logi olulised muudatused** `CHANGELOG.md`-sse (arenduspäevik): kuupäev, mis, miks, mõju arvutustele, testid.
8. Ära lülita Stripe'i/paywalli sisse ega muuda seda ilma Kennethi otsese loata.

### Ühikud, ajavööndid, ajasammud (kohustuslik kontroll)
- Sisemine energiaühik ajasammus: **kWh**; aastased summad **MWh**; võimsus **kW**; hinnad tööstusmoodulis **€/MWh** (KM-ta), kodukalkulaatorites **€/kWh**.
- Muutuja nimi sisaldab ühikut (`...Kwh`, `...Kw`, `...EurPerMwh`, `...Percent`). Järgi seda.
- **Ära kasuta `toRatio()`** (deprecated) — see tõlgendab väärtust ≤ 1 suhtarvuna ja > 1 protsendina (nt 0,6 % → 60 %). Protsendisisendi jaoks kasuta `percentToRatio()` (`lib/units.ts`). Vt PROJECT_STATUS.md K1.
- `normalizeEurPerKwh()` peab väärtust > 3 €/MWh-ks — heuristika, mitte ühikukontroll. Uues koodis anna ühik tüübiga.
- Tööstusmooduli ajatemplid on **Tallinna seinakell** salvestatud kujul `Date.UTC(...)` („naiivne kohalik aeg“). Eleringi API tagastab **UTC unix-sekundid**. Teisenda alati `src/lib/time/tallinn.ts` kaudu (`utcMsToTallinnParts`, `tallinnNaiveMsToUtcMs`, `parseCsvTimestampToTallinn`); ära kasuta `getUTCHours()` Eleringi aegade jaoks.
- Sammu kestus = järgmise ajatempli vahe; andmeaugud muudavad eelmise rea kestust. Arvesta sellega.
- Eesti börsihind on alates 2025. a sügisest 15-minutilise resolutsiooniga; `matchPriceSeriesToConsumption` keskmistab tarbimissammu sisse jäävad hinnad (aken ≤ 1 h).
- Börsihind võib olla **negatiivne** — ära filtreeri negatiivseid hindu välja.

### Akadeemilised reeglid (Projekt 2 / magistritöö)
- Mudelid peavad olema läbipaistvad, kontrollitavad ja reprodutseeritavad.
- **Ära mõtle välja teadusallikaid, viiteid ega valideerimistulemusi.** Kui allikat pole, kirjuta „allikas puudub / vajab täpsustamist“.
- Iga olulise arenduse kohta dokumenteeri (METHODOLOGY.md ja CHANGELOG.md): probleem, metoodika, valemid + tähised + ühikud, sisendid ja eeldused, andmeallikad, piirangud, valideerimismeetod, testid ja tulemused, seos Projekt 2 / magistritööga.
- Erista selgelt: **olemasolev funktsionaalsus** / **kavandatud** / **teaduslik eeldus** / **soovitus**.
- Magistritöö lõplik ulatus pole kinnitatud; ROADMAP.md suunad on ettepanekud, mitte nõuded.

### Kood
- TypeScript `strict`; ära kasuta `any`.
- Kasutajale nähtav tekst eesti keeles; koodi kommentaarid võivad olla eesti või inglise keeles.
- Ära lisa uusi sõltuvusi ilma põhjenduseta.
- `.env*` on gitignore'is; saladusi ei commiti.
