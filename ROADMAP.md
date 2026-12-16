# ROADMAP.md — edasiste arenduste ettepanekud

Seis: 2026-12-16. **Need on ettepanekud, mitte kinnitatud nõuded.** Magistritöö lõplik ulatus lepitakse kokku eraldi. Iga punkti juures on märgitud, kas see on **parandus** (olemasolev funktsioon annab vale tulemuse), **soovitus** või **uurimissuund**.

Prioriteedi põhimõte: kõigepealt paranda vead, mis mõjutavad praegu näidatavaid numbreid; siis loo usaldusväärne ajapõhine tuum; alles seejärel optimeerimine ja uued turud.

---

## Etapp 0 — Parandused (enne igasugust uut funktsionaalsust)

Seis 2026-12-16: 0.1–0.6 ja 0.8 tehtud (haru `fix/stage-0-calculations`), 0.7 ootab otsust, 0.9 osaliselt.

| # | Mis | Tüüp | Maht | Kontroll |
|---|---|---|---|---|
| 0.1 | K1: `toRatio` asendada sisenditega, mille ühik on fikseeritud (%), päikesekalkulaatoris degradatsioon/varjutus/hinnakasv/diskonto | parandus | S | regressioonitest: d = 0,6 % → 2. a toodang = 99,4 % |
| 0.2 | K2: ajatemplid teisendada Europe/Tallinn ↔ UTC; 15-min hinnad agregeerida tunniks, kui tarbimine on tunnipõhine | parandus | M | test: kohalik 12:00 (suvi) ↔ 09:00 UTC; DST üleminekupäevad |
| 0.3 | K4: lubada negatiivsed börsihinnad | parandus | S | test negatiivse hinnaga |
| 0.4 | K5: majandus vältimatu ostu põhjal Σ(E_L − E_imp)·p_buy; algne SOC = lõpp-SOC või 0 | parandus | S | test: kaod vähendavad väärtust |
| 0.5 | K7: ajavööndi järelliide austada või selgelt tagasi lükata | parandus | S | test |
| 0.6 | K10: `rules-of-hooks` viga `mini-cashflow-chart.tsx` | parandus | S | lint |
| 0.7 | K3: aastase mudeli ja simulatsiooni vastuolu UI-s nähtavaks teha või KPI-d viia simulatsioonile, kui CSV on olemas | otsus Kennethilt | M | |
| 0.8 | CI: GitHub Actions (test, tsc, build) | soovitus | S | |
| 0.9 | `docs/projekt-2/` uuendada (testide arv, PDF, teadaolevad vead) | dokumentatsioon | S | |

## Etapp 1 — Tehniline võlg (toetab kõiki edasisi samme)

- Ühtne tarbimis-CSV parser (T1) Europe/Tallinn-teadlike ajatemplitega.
- `industrial-pv-battery-page.tsx` jagada olekuhook'ideks + vaadeteks (T2), arvutus jääb `lib/`-i.
- Ühine `lib/core` abifunktsioonidele (clamp, median, duration) (T8).
- Surnud koodi eemaldamine või ühendamine (T6): `generateIndustrialReport` UI-ga ühendada või eemaldada.
- Ühikutüübid (nt branded types `Kwh`, `EurPerMwh`) uutes moodulites.

## Etapp 2 — Usaldusväärne ajapõhine tuum (magistritöö võimalik alus)

| Suund | Kirjeldus | Andmed / meetod | Märkus |
|---|---|---|---|
| PV füüsikaline mudel | Kiirguspõhine tunnitoodang asukoha, suuna, kalde ja kadudega | PVGIS (haru `feature/pvgis-solar-integration` juba olemas) või Open-Meteo ajalooline kiirgus (juba kasutusel energiaprognoosis) | Asendab sünteetilise kõvera; võimaldab valideerimist |
| Tegelikud tööstusprofiilid | Elering Andmeladu / ettevõtte mõõteandmed, 15 min | Kasutaja CSV | Andmekaitse: anonüümimine |
| Võrgutasud | Võrguettevõtja tariifid (energia- ja võimsuskomponent, päev/öö), kuu tipupõhine võimsustasu | Võrguettevõtja ametlik hinnakiri (vajab käsitsi hooldust ja kuupäeva) | `elektrilevi.ts` on praegu kohatäide |
| Aku laadimine võrgust | Peak shaving ja spot-juhtimine vajavad võrgust laadimist | | Eeldus K3 lahendamiseks |
| Pikaajaline majandus | CAPEX, OPEX, aku asendus, degradatsioon, hinnamuutus, NPV, IRR, diskonteeritud tasuvus | `finance.ts` on olemas, ühendada tööstusmooduliga | |
| Aku degradatsioon | Tsükli- ja kalendrivananemine, efektiivne maht aastate kaupa | Kirjandusest tuleb leida ja viidata konkreetne mudel | Allikat praegu pole |

## Etapp 3 — Optimeerimine ja strateegiad (uurimissuunad)

- **Aku dispetšeri optimeerimine** (nt lineaarne planeerimine / MILP päev-ette hinnaga) vs praegune ahne reegel. Võimalik võrdlusalus: perfektse prognoosi optimum kui ülempiir, reeglipõhine kui alampiir.
- **Börsihinnal põhinev juhtimine** (arbitraaž + omatarve + tipp korraga).
- **Optimaalne aku maht ja võimsus, PV võimsus**: parameetrite sõelumine (grid search) NPV järgi; hiljem optimeerimine.
- **Juhtimisstrateegiate võrdlus** samal profiilil ja hinnaseerial.
- **Tundlikkusanalüüs**: hinnatase, hinnavolatiilsus, CAPEX, η, DoD, võimsustasu — mudel arvutatakse iga kord uuesti (mitte lineaarne skaleerimine).
- **VPP ja paindlikkusturud**: alles pärast seda, kui baasmudel on valideeritud; turureeglid ja tasud vajavad ametlikku allikat.

Tehniline märkus: optimeerija jaoks on vaja kas brauseris töötavat LP-lahendajat või serveripoolset arvutust; see on arhitektuurne otsus (mõjutab Verceli piiranguid). Otsustada enne arendust.

## Etapp 4 — Valideerimine (kohustuslik enne magistritöö järeldusi)

1. **Analüütilised testid:** lihtsad juhud, mille tulemus on käsitsi teada (konstantne koormus, konstantne PV, täis/tühi aku).
2. **Energiabilanss** igas sammus ja kogu perioodil (osaliselt olemas).
3. **PV mudel vs mõõdetud toodang** (kui on olemas reaalse jaama andmed) — mõõdikud nt MAE, RMSE, aastane hälve %.
4. **Võrdlus sõltumatu tööriistaga** samal sisendil (tööriist valida ja viidata).
5. **Tegeliku ettevõtte arve vs mudeli baasstsenaarium.**
6. Tulemused dokumenteerida METHODOLOGY.md-s ja CHANGELOG.md-s; **mitte esitada valideerimistulemusi, mida pole tegelikult tehtud.**

---

## Otsused, mis vajavad Kennethi sisendit

1. Kas tööstusmooduli KPI-d viia CSV olemasolul ajapõhise simulatsiooni peale (0.7)?
2. Kas `feature/pvgis-solar-integration` ja `feature/pdf-reports-polish` harud `main`-i ühendada?
3. Milline on magistritöö kitsas uurimisküsimus (nt „reeglipõhise vs optimeeritud aku juhtimise majanduslik erinevus Eesti tööstustarbija jaoks“)? See määrab etapid 2–3.
4. Millised reaalsed tarbimisandmed on kasutatavad ja millistel tingimustel?
