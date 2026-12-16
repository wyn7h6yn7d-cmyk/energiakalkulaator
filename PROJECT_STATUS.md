# PROJECT_STATUS.md — arendusseis ja tehniline audit

**Auditi kuupäev:** 2026-12-16
**Auditeeritud versioon:** GitHub `wyn7h6yn7d-cmyk/energiakalkulaator`, haru `main`, commit `3d9d072` (2026-09-09, „Show how industrial buy and spot prices are chosen…“). 109 commiti alates 2026-03-27.
**Uuendus 2026-12-16 (haru `fix/stage-0-calculations`):** K1, K2, K4, K5, K7 ja K10 on parandatud, vt §4 ja CHANGELOG.md. Lisatud CI. Testid 131/131, lint 25 viga.

**Meetod:** koodi lugemine, testide/tüübikontrolli/buildi käivitamine, 6 eraldi kontrollarvutust (ajutised Vitest-skriptid, mida repositooriumi ei lisatud). Funktsionaalseid muudatusi ei tehtud.

> Märkus: kui sinu arvutis on uuem kood, mida pole GitHubi lükatud, ei kajastu see siin.

Tähistus: ✅ olemas ja kontrollitud · ⚠️ olemas, aga piirangu või veaga · ❌ puudub · 📝 ainult dokumenteeritud / kavandatud

---

## 1. Kontrollide tulemused (2026-12-16)

| Kontroll | Tulemus |
|---|---|
| `npm test` (Vitest) | ✅ **118 / 118** testi, 15 faili |
| `npx tsc --noEmit` | ✅ vigu pole |
| `npm run build` | ✅ õnnestus (36 marsruuti) |
| `npm run lint` | ⚠️ **27 viga, 13 hoiatust** (21× `react/no-unescaped-entities`, 4× `set-state-in-effect`, **2× `rules-of-hooks`** `mini-cashflow-chart.tsx`-is) |
| `npm run test:e2e` | ❓ ei käivitatud: Chromiumi ei saanud selles keskkonnas alla laadida. 3 smoke-testi on olemas (EV, peak shaving, …) |

`docs/projekt-2/testimise-kokkuvote.md` mainib 65/65 testi — see on v1.0 seis; praegu on teste 118.

---

## 2. Kasutaja kirjeldatud funktsionaalsus vs kood

| Kirjeldatud funktsioon | Seis | Tegelikkus koodis |
|---|---|---|
| Tarbimise käsitsi sisestus | ✅ | Aastane MWh, päevane osakaal %, tipp kW (`industrial.ts`) |
| Tarbimisprofiili CSV-import | ✅ | `parse-consumption-csv.ts`; `,` `;` TAB eraldaja, eesti komakoht, BOM |
| 1 h / 15 min / ebaühtlane ajasamm | ✅ ⚠️ | Intervall tuvastatakse (`consumption-profile.ts`), samm = ajatemplite vahe. Andmeaugu korral saab eelmine rida augu pikkuse kestuseks (kontrollitud: 24 h) |
| Keskmine elektrihind | ✅ | Vormi ostu- ja müügihind €/MWh |
| Elektrihindade CSV-import | ✅ | `parse-price-csv.ts` + `match-price-series.ts` |
| Eleringi Eesti hinnad | ✅ | Ajavöönd ja negatiivsed hinnad parandatud (K2, K4); 15-min hinnad keskmistatakse tunniks. Mõjutab ainult ajapõhise paneeli eurosid, mitte KPI-sid |
| PV toodangu modelleerimine | ⚠️ | Aastane: kW × eritootlus (kasutaja sisend). Ajapõhine: **sünteetiline** päeva- ja kuukõver, mitte kiirguspõhine |
| Aku maht, kasutegur, DoD | ✅ | Mõlemas mudelis |
| Omatarbe suurendamise režiim | ✅ | Ahne reegel: lae ülejäägist, tühjenda puudujäägil |
| Peak shaving | ⚠️ | Aastases mudelis eeldus-põhine; ajapõhises ei lae aku võrgust → talvel tipp praktiliselt ei vähene (K3) |
| Majandusliku mõju arvutus | ⚠️ | Lihtne tasuvusaeg (CAPEX / aastane mõju). **NPV, IRR, OPEX, degradatsioon tööstusmoodulis puuduvad** |
| Graafikud | ✅ | SVG/CSS graafikud tööstusmoodulis |
| Raportid ja PDF | ⚠️ | Tööstusraport = brauseri `window.print()`. `generateIndustrialReport.ts` (pdf-lib) on olemas ja testitud, **aga UI-st kasutamata** |
| Automaattestid | ✅ | 118 unit-testi; e2e 3 smoke-testi |
| 4 stsenaariumi võrdlus | ✅ ⚠️ | `industrial-scenarios.ts` — kasutab **ainult aastast tabelmudelit**, mitte simulatsiooni |
| Reeglipõhine juhtimine, mitte optimeerimine | ✅ | Kinnitatud: optimeerimist pole |

---

## 3. Moodulite ülevaade

### Tööstusmoodul (`/kalkulaatorid/toostus`) — Projekt 2 tuum
- `industrial.ts` (v0.5) — aastane tabelmudel, kattuvusteguriga omatarve, aku tsüklid, tipu lõige, tasuvus.
- `industrial-scenarios.ts` — 4 stsenaariumi, parima valik (mõju, tasuvus, tipp, omatarve), tekstiline soovitus.
- `industrial-timeseries.ts` (v0.8) — ajasammu simulatsioon, SOC, ühesuunaline kasutegur √η, hinnaseeria, perioodi ja aastaks skaleeritud majandus.
- Tarbimisprofiil, insight, graafik; hinna-CSV; Elering EE; demoandmed; prindiraport.

### Teised kalkulaatorid (säilitada)
| Leht | Fail | Märkus |
|---|---|---|
| `/kalkulaatorid/paikesejaam` | `solar.ts` | Kodu-PV, NPV, 20 a rahavoog. **K1 viga** |
| `/kalkulaatorid/peak-shaving` | `peak-shaving.ts` | Võimsus/mahupiiratud tipu lõige |
| `/kalkulaatorid/vpp` | `vpp.ts` | Aku tulu (aastane / arbitraaž / €/kW/a), riskikordaja |
| `/kalkulaatorid/ev-laadimine` | `ev.ts` | Laadimisaeg, kaitsme võimsus |
| `/kalkulaatorid/elektripaketid` | `electricity-plan.ts` | Börs vs fikseeritud, KM 24 % |
| `/borsihind`, `/hinnad` | `elering.ts`, `market-recommendations.ts` | Börsihinna vaade |
| `/energiaprognoos` | `weather/*`, `forecast/*` | Open-Meteo prognoos, ajalooline kiirgus |

### Andmeallikad ja välised API-d
| Allikas | Kus | Märkus |
|---|---|---|
| Elering NPS `dashboard.elering.ee/api/nps/price` | `lib/elering.ts`, `api/elering/nps`, `api/nordpool` | Avalik, võtmeta. €/MWh, UTC unix-sekundid. Marsruut `/api/nordpool` kasutab tegelikult Eleringi API-t |
| Open-Meteo `api.open-meteo.com` | `api/sun`, `lib/weather/*` | Prognoos, päikesetõus, ajalooline kiirgus (energiaprognoos), **tööstusmoodul ei kasuta** |
| Stripe | `api/stripe/*` | Välja lülitatud |
| Elektrilevi hinnakiri | `data/network/elektrilevi.ts` | **Ainult kohatäide: tariifid 0,00 €/kWh**, kuskil ei kasutata |
| PVGIS | haru `feature/pvgis-solar-integration` | **Mitte `main`-is** |

Avaldamata harud: `feature/pdf-reports-polish` (2 commiti), `feature/pvgis-solar-integration` (2), `feature/stripe-paywall-foundation` (1).

---

## 4. Leitud vead ja riskid (prioriteedi järgi)

### Kriitilised (mõjutavad kasutajale näidatavaid numbreid)

**K1. ✅ PARANDATUD — Päikesejaama kalkulaator: degradatsioon 0,6 %/a arvestati 60 %/a.**
`units.ts: toRatio(v) = v ≤ 1 ? v : v/100`. Vaikeväärtus `degradationPercent: 0.6` → 0,6 → toodang kahaneb igal aastal 60 %.
Kontrollarvutus (testide vaikesisend): aastased rahavood 929 → 259 → −2 → −101 €, **NPV −15 110 €**; õige 0,006-ga 929 → 919 → 909 → 899 €, **NPV +2 438 €**. Sama klass: varjutus 1 % → 100 %, hinnakasv/diskonto ≤ 1 %. Tööstusmoodulit see ei mõjuta.

**K2. ✅ PARANDATUD — Eleringi hinnad olid tarbimise suhtes nihkes 2–3 tundi.**
Tarbimise CSV on naiivne kohalik aeg, mis salvestatakse kui UTC (`Date.UTC`). Eleringi päringusse saadetakse see kui UTC ja vastus (UTC) teisendatakse `getUTCHours()`-ga. Kontroll: suveaja kohaliku kella 12:00 tarbimine sai kella **15:00** hinna (talvel +2 h). Mõjutab ajapõhise majanduse eurosid hinnaseeria režiimis „Elering EE“. Lisaks: 15-min hindade korral seotakse tunnipõhine tarbimine ainult täistunni veerandtunni hinnaga.

**K3. ⏳ AVATUD (vajab otsust) — Aastane mudel ja ajapõhine simulatsioon annavad peak shaving'u kohta vastuolulisi tulemusi.**
Ajapõhises mudelis laeb aku ainult PV ülejäägist. Kontroll (jaanuar, 200 kW baas + 600 kW tipp kell 10, aku 1000 kWh / 500 kW, PV 100 kW): tipp 600 → **579 kW**, aku tühi pärast esimest päeva. Sama sisendiga aastane mudel: 600 → **240 kW** ja võimsustasu sääst **28 080 €/a**. Pealkirja-KPI-d ja stsenaariumid kasutavad aastast mudelit.

### Olulised

**K4. ✅ PARANDATUD.** Eleringi negatiivsed hinnad filtreeritakse välja (`price >= 0` ja `/api/nordpool`-is `> 0`) → negatiivse hinnaga tunnid saavad keskmise hinna; keskmine on kallutatud üles.
**K5. ✅ PARANDATUD.** Ajapõhise majanduse omatarbe väärtus = (PV − eksport) × ostuhind **laadimise hetkel**. Aku kaod ja lõpp-SOC jäävad arvestamata ning spot-hinna korral hinnatakse akuenergiat vale tunni hinnaga. Kontroll (juuni, 30 p): 6 652 € vs vältimatu ost × hind 6 394 € (+4 %). Algne SOC = 50 % on „tasuta“ energia.
**K6.** Aastaks skaleerimine (`8760 / kaetud tunnid`) lühikese perioodi korral ignoreerib hooajalisust (demo = 7 päeva märtsis × 52).
**K7. ✅ PARANDATUD.** Ajatempli ajavööndi järelliide (`Z`, `+02:00`) parseritakse, aga **ignoreeritakse**: `10:00Z` ja `10:00+02:00` annavad sama aja.
**K8.** Võimsustasu sääst = ühe aasta suurima tipu vähendus × €/kW/kuu × 12. Tegelik tariif arvestab tavaliselt kuu tippu; kas ja milline võimsustasu kliendile kehtib, tuleb tariifist kontrollida.
**K9.** Võrgutasusid tööstusmoodul eraldi ei modelleeri; „ostuhind“ peab need ise sisaldama. `elektrilevi.ts` tariifid on 0.
**K10. ✅ PARANDATUD.** `rules-of-hooks` lint-viga `mini-cashflow-chart.tsx` (tingimuslik `useState`/`useMemo`) — võimalik käitusaja viga.

### Väiksemad
- Kodu-PV tundlikkusanalüüs skaleerib tulemust lineaarselt (±20 % mõju), mitte ei arvuta mudelit uuesti; „investeering ±10 %“ tagastab investeeringu, mitte tasuvuse.
- `npvEur` kodu-PV-s = diskonteeritud rahavoogude summa − investeering, aga `paybackYears` on lihtne (diskonteerimata, 1. aasta põhjal).
- CO₂ tegur 0,23 kg/kWh on ilma allikata.
- `/api/elering/nps` ei piira päringu perioodi pikkust.

---

## 5. Tehniline võlg

| # | Võlg | Mõju |
|---|---|---|
| T1 | **Kolm eraldi tarbimis-CSV parserit**: `consumption/parse-consumption-csv.ts` (tööstus), `import/consumption-csv.ts` + `csv/consumption-import.ts` (peak shaving) | Erinev käitumine, topelt hooldus |
| T2 | `industrial-pv-battery-page.tsx` ~1560 rida: olek, fetch, töövoog, vaated ühes | Raske testida ja muuta |
| T3 | Kaks tööstusmudelit (aastane + ajapõhine) erinevate eeldustega, KPI-d ainult aastasest | Vastuolulised numbrid (K3) |
| T4 | Ühiku-heuristikad `toRatio`, `normalizeEurPerKwh` | K1-tüüpi vead |
| T5 | Naiivsed ajatemplid kogu tööstusmoodulis | K2, K7, suveaja üleminekud |
| T6 | Surnud/kasutamata kood: `computeSolarScenario`, `calculateSolarCoreFormulas` (ainult testis), `generateIndustrialReport` (ainult testis), `ELEKTRILEVI_TARIFFS`, `public/logo 2.png`, `src/app/icon 2.png`, Next.js näidis-SVG-d | Segadus |
| T7 | Stripe-kood ja `useProjectUnlock` (214 rida) väljalülitatud funktsiooni jaoks | Hooldus |
| T8 | Duplikaat-abifunktsioonid (`clamp`, `finiteNonNegative`, `median`, `rowDurationHours`, `pad2`) mitmes failis | |
| T9 | README pealkiri „EnergiaTasuvus“ / „wattwise“, `package.json` nimi `energia-tasuvus` — vananenud | |
| T10 | ✅ CI lisatud (`.github/workflows/ci.yml`: test, tsc, build; lint mitteblokeeriv) | |
| T11 | Lint 25 viga (peamiselt `react/no-unescaped-entities`) | |
| T12 | `docs/projekt-2/*` osaliselt vananenud (65 testi, „PDF puudub“) | |

---

## 6. Mis on Projekt 2 / magistritöö seisukohast valmis

- **Valmis demonstreerimiseks:** tööstusmooduli töövoog CSV → profiil → 4 stsenaariumi → ajapõhine simulatsioon → raport.
- **Teaduslikult veel põhjendamata:** aastase mudeli koefitsiendid (kattuvus 50–90 %, 250 tsüklit, 20 % peak-režiimi omatarve, tipu kestus 1 h, põrand 40 %), sünteetiline PV kõver. Allikaid koodis pole.
- **Valideerimata:** ühtegi tulemust pole võrreldud tegelike mõõteandmete ega teise tööriistaga.
