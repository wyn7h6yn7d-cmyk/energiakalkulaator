# METHODOLOGY.md — arvutusmudelid, valemid, eeldused, ühikud

Koostatud **olemasoleva koodi** põhjal (commit `3d9d072`, 2026-12-16). Iga valemi juures on viide funktsioonile. Kus koodis on viga või dokumentatsioon ja kood lahknevad, on see märgitud ⚠️.

**Allikad.** Koodis ega olemasolevates dokumentides **ei ole viidatud ühtegi teadusallikat** ühegi koefitsiendi kohta. Kõik allpool olevad arvulised eeldused on autori hinnangud, kuni neile leitakse ja lisatakse kontrollitav allikas. Selles dokumendis ei ole allikaid juurde mõeldud.

Andmeallikad, mida kood kasutab: Elering NPS API (`https://dashboard.elering.ee/api/nps/price`), Open-Meteo API (energiaprognoos, mitte tööstusmoodul). Kasutaja sisestatud CSV-failid.

---

## 0. Tähised ja ühikud

| Tähis | Tähendus | Ühik | Koodis |
|---|---|---|---|
| E_cons | aastane tarbimine | MWh/a | `annualConsumptionMwh` |
| s_day | päevase (08:00–20:00) tarbimise osakaal | % | `daytimeSharePercent` |
| P_peak | tipukoormus | kW | `peakLoadKw` |
| P_pv | PV nimivõimsus | kW (kWp) | `pvPowerKw` |
| y_pv | PV eritootlus | kWh/kW/a | `pvSpecificYieldKwhPerKw` |
| C_bat | aku nimimaht | kWh | `batteryCapacityKwh` |
| P_bat | aku võimsus | kW | `batteryPowerKw` |
| η_rt | aku tsükli (round-trip) kasutegur | % | `batteryEfficiencyPercent` (vaikimisi 90) |
| DoD | aku kasutatav maht | % | `batteryUsableCapacityPercent` (vaikimisi 80) |
| p_buy | ostuhind (KM-ta) | €/MWh | `averageElectricityPriceEurPerMwh` / `buyPriceEurPerMwh` |
| p_exp | võrku müügi hind | €/MWh | `exportPriceEurPerMwh` (vaikimisi 45) |
| c_dem | võimsustasu | €/kW/kuu | `demandChargeEurPerKwMonth` (vaikimisi 6,5) |
| c_pv | PV erikulu | €/kW | `pvInvestmentEurPerKw` (vaikimisi 700) |
| c_bat | aku erikulu | €/kWh | `batteryInvestmentEurPerKwh` (vaikimisi 350) |
| Δt | ajasammu kestus | h | `durationHours` |
| SOC | aku laetus (kasutatava mahu skaalal) | kWh | `batterySocKwh` |

Teisendused (`lib/elering.ts`): 1 €/MWh = 0,001 €/kWh = 0,1 snt/kWh; KM 24 % (`VAT_RATE = 0.24`).

---

## 1. Tööstusmoodul — aastane tabelmudel (`industrial.ts`, `calculateIndustrial`)

**Probleem:** anda kiire esmane hinnang PV+aku mõjule ilma ajaseeriata.
**Tüüp:** staatiline energiabilanss kalibreerimata koefitsientidega. Ei ole simulatsioon.

### 1.1 PV toodang
```
E_pv [MWh/a] = P_pv · y_pv / 1000
```

### 1.2 Omatarve ilma akuta
```
E_day      = E_cons · s_day/100
k_coinc    = 0,5 + (0,9 − 0,5) · s_day/100          (lineaarne, 50 %…90 %)
E_self,0   = min(E_pv, E_day) · k_coinc
E_exp,0    = max(E_pv − E_self,0, 0)
```
Eeldus (allikata): PV ja päevase koormuse ajaline kattuvus on 50–90 % ja sõltub lineaarselt päevasest osakaalust.

### 1.3 Aku mõju omatarbele
```
f_use      = (η_rt/100) · (DoD/100)
E_shift    = C_bat · f_use · N_cyc / 1000,      N_cyc = 250 tsüklit/a   (allikata)
ΔE_bat,max = min(E_exp,0, E_shift, E_cons − E_self,0)
ΔE_bat     = ΔE_bat,max                       (omatarbe režiim)
           = 0,2 · ΔE_bat,max                 (peak shaving režiim, allikata)
E_self     = E_self,0 + ΔE_bat
E_exp      = max(E_pv − E_self, 0)
SCR [%]    = E_self / E_pv · 100
```
⚠️ η_rt rakendub siin mahule (kWh), mitte energia kadudele: ΔE_bat loetakse täielikult omatarbeks, aga kaod (1 − η_rt) ei suurenda võrgust ostu ega vähenda eksporti. See on lihtsustus.

### 1.4 Tipu lõige (ainult peak shaving režiim, C_bat > 0 ja P_bat > 0)
```
P_avg        = E_cons · 1000 / 8760                         [kW]
P_cut,E      = C_bat · f_use / t_peak,     t_peak = 1 h      (allikata)
P_cut,P      = P_bat
P_floor      = max(P_avg, 0,4 · P_peak)                      (allikata)
P_cut        = min(P_cut,E, P_cut,P, max(P_peak − P_floor, 0))
P_peak,after = P_peak − P_cut
```
Eeldus: aku on tipu ajal alati täis (laadimise päritolu ei modelleerita). ⚠️ Vt §6 — ajapõhine simulatsioon seda ei kinnita.

### 1.5 Majandus
```
S_self [€/a] = E_self · p_buy
R_exp  [€/a] = E_exp · p_exp
S_dem  [€/a] = P_cut · c_dem · 12          (ainult peak shaving)
S_tot        = S_self + R_exp + S_dem
I [€]        = P_pv · c_pv + (C_bat > 0 ? C_bat · c_bat : 0)
T_payback [a]= I / S_tot                   (kui I > 0 ja S_tot > 0)
```
- S_self on **PV toodangu väärtus**, mitte säästu erinevus baasstsenaariumiga (mis on sama, kuna baasis PV-d pole).
- OPEX, hoolduskulu, degradatsioon, hinnamuutus, diskonteerimine, aku asendus: **puuduvad**. NPV ja IRR: **puuduvad**.
- Ostuhind peab kasutaja poolt sisaldama võrgutasusid jms; mudel neid eraldi ei lisa.

### 1.6 Stsenaariumid (`industrial-scenarios.ts`)
| ID | Konfiguratsioon | Investeering |
|---|---|---|
| `base` | P_pv = 0, C_bat = 0 | 0 |
| `pv_only` | C_bat = 0 | P_pv · c_pv |
| `pv_battery_self` | omatarbe režiim | P_pv · c_pv + C_bat · c_bat |
| `pv_battery_peak` | peak shaving režiim | sama |

Parim valitakse max S_tot, min T_payback, max (P_peak − P_peak,after), max E_self järgi. Kõik neli kasutavad §1 mudelit.

---

## 2. Tööstusmoodul — ajapõhine simulatsioon (`industrial-timeseries.ts`, `simulateIndustrialTimeseries`)

**Probleem:** hinnata energiavooge tegeliku tarbimisprofiili peal.
**Tüüp:** deterministlik ajasammu simulatsioon, ahne (greedy) reeglipõhine aku juhtimine. Optimeerimist ei ole.

### 2.1 Ajasamm
Read sorteeritakse ajatempli järgi. Rea i kestus:
```
Δt_i = (t_{i+1} − t_i) / 3600 s      (viimasel real: t_i − t_{i−1}; muidu intervall CSV-st, vaikimisi 1 h)
T_cov = Σ Δt_i
```
⚠️ Andmeaugu korral saab augu eelne rida augu pikkuse kestuseks (kontrollitud: 1 h, **24 h**, 1 h, 1 h).

### 2.2 PV jaotus ajasammudele (sünteetiline profiil)
```
E_pv,period = P_pv · y_pv · T_cov / 8760                  [kWh]
w_i         = f_day(h_i) · f_season(m_i) · Δt_i
E_pv,i      = E_pv,period · w_i / Σ w
```
- f_day(h): tükiti lineaarne, 0 enne 06:00 ja alates 21:00, maksimum 2,0 kell 14:00 (kohalik naiivne kell).
- f_season(m): [0,35; 0,5; 0,75; 1,0; 1,2; 1,35; 1,35; 1,2; 1,0; 0,75; 0,5; 0,35] jaanuar…detsember.
- Kogu perioodi PV summa on **võrdeline tundide arvuga**, mitte kuu kiirgusega: nt 7 päeva jaanuaris saab sama koguenergia kui 7 päeva juulis; kuutegur mõjutab ainult jaotust perioodi sees. ⚠️ Lühikese talvise perioodi korral on PV üle-, suvise korral alahinnatud.
- Ilmastikku, kiirgust, asukohta, paneelide suunda ega temperatuuri ei arvestata. Allikas kõverale puudub.

### 2.3 Aku mudel
```
C_use  = C_bat · DoD/100
η_1    = √(η_rt/100)                   (ühesuunaline kasutegur)
SOC_0  = 0,5 · C_use                   (algtingimus)
```
Igas sammus (E_L,i = tarbimine kWh):
```
E_direct = min(E_L, E_pv)
surplus  = E_pv − E_direct,      deficit = E_L − E_direct
E_ch     = min(surplus, P_bat·Δt, (C_use − SOC)/η_1)        → SOC += E_ch · η_1
E_exp    = surplus − E_ch
Omatarve: E_dis,want = deficit
Peak:     E_dis,want = max(deficit/Δt − P_target, 0) · Δt
E_dis    = min(E_dis,want, P_bat·Δt, SOC·η_1)               → SOC −= E_dis / η_1
E_imp    = deficit − E_dis
P_grid   = E_imp / Δt
```
- Laadimine **ainult PV ülejäägist**, mitte kunagi võrgust.
- Laadimine ja tühjendamine võivad formaalselt toimuda samas sammus (praktikas ei, sest surplus > 0 ⇒ deficit = 0).
- Bilanss sammus (testitud): E_pv + E_dis + E_imp = E_L + E_ch + E_exp.
- Peak shaving sihttase: `P_target = max(E_L,tot / T_cov, 0,4 · max(P_peak,CSV, P_peak,vorm))`.
- Tsüklid: `N = Σ(E_dis/η_1) / C_use`.

### 2.4 Majandus (`computeTimeseriesEconomics`)
```
V_self   = Σ (E_L,i − E_imp,i)/1000 · p_buy,i         [€]   (välditud ost = otse PV + aku tühjenemine)
V_soc    = (SOC_end − SOC_0) · η_1 / 1000 · p̄_buy     [€]   (p̄_buy = ajaga kaalutud keskmine ostuhind)
R_exp    = Σ E_exp,i/1000 · p_exp,i
months   = T_cov / 8760 · 12
S_dem    = (P_peak,before − P_peak,after) · c_dem · months     (ainult peak režiim)
Impact   = V_self + V_soc + R_exp + S_dem
Impact_a = Impact · 8760 / T_cov
```
✅ (2026-12-16, K5) Varem oli V_self = Σ (E_pv − E_exp)·p_buy, mis väärtustas akusse laetud energiat laadimise hetke hinnaga ja enne kadusid (kontroll: 6 652 € vs õige 6 394 €). V_soc välistab algse 50 % laetuse „tasuta“ energia.
⚠️ P_peak,before arvutatakse brutotarbimisest, P_peak,after võrguostust — vahe sisaldab ka PV mõju.
⚠️ Aastaks skaleerimine on lineaarne, hooajalisust ei arvestata.

### 2.5 Hinnaseeria
- `priceSeries` puudumisel: p_buy,i = p_buy, p_exp,i = p_exp (konstantne).
- Hinna-CSV või Elering: `matchPriceSeriesToConsumption` – kui tarbimissammu [t, t+Δt) (Δt ≤ 1 h) sisse jääb ≥ 2 hinda, siis nende aritmeetiline keskmine (nt 15-min börsihind tunnisel tarbimisel) → täpne ajatempel → sama kalendritund (lähim) → lähim ≤ 2 h → vormi keskmine hind.
- Elering: p_buy,i = NPS EE hind (€/MWh, KM-ta, ilma võrgutasude ja marginaalita); p_exp,i = vormi konstantne müügihind.
- Ajavöönd: vt §5. Negatiivsed börsihinnad säilitatakse (K4, 2026-12-16).
- Hinnad **ei mõjuta aku juhtimist**.

---

## 3. Tarbimisprofiili kokkuvõte (`consumption-profile.ts`)

```
Intervall: kõik naabervahed 12–18 min → 15 min; kõik 50–70 min → 1 h; muidu „irregular“ (mediaan)
Δt_i      = fikseeritud samm või naabervahe
P_peak    = max(E_i / Δt_i)                                      [kW]
T_cov     = (t_last − t_first) + Δt_last
E_annual  = Σ E_i · 8760 / T_cov                                 [kWh/a]
s_day     = Σ_{08:00 ≤ h < 20:00} E_i / Σ E_i · 100
```
Päevaaken 08–20 on fikseeritud ja ei sõltu aastaajast.
Ajatempel ilma järelliiteta = Eesti kohalik aeg; järelliitega (`Z`, `+02:00`) teisendatakse Tallinna seinakellaks (K7, 2026-12-16). ⚠️ Suveaja üleminekul tekib 23 h / 25 h ööpäev; oktoobris korduv kellaaeg annab kaks sama ajatempliga rida, mida eraldi ei käsitleta.

---

## 4. Teised kalkulaatorid (lühidalt)

### 4.1 Päikesejaam (`solar.ts`, `calculateSolarComparison`)
```
f_dir   = {lõuna 1; ida-lääs 0,93; muu 0,85}
f_tilt  = clamp(1 − min(|β − 35°| · 0,0025, 0,18), 0,82; 1,02)
y       = clamp(y_input või 975, 900, 1050)           (või käsitsi toodang / kW)
E_pv    = P_pv · y · clamp(f_dir·f_tilt, 0,7; 1,02) · (1 − varjutus)
SCR     = SCR_0 (+ aku lisa)
p_eff   = p_energia + võrgutasu + marginaal            [€/kWh]
Aasta t: CF_t = (E_self,t · p_eff + E_exp,t · p_sell)·(1+g)^{t−1} − hooldus − (inverter, kui t = t_inv),   diskonteeritud (1+r)^t
E_pv,t+1 = E_pv,t · (1 − d)
NPV     = Σ CF_t,disc − I;   tasuvus = I / CF_1 (lihtne)
CO₂     = E_self · 0,23 kg/kWh                         (allikata)
```
✅ (2026-12-16, K1) d, varjutus, g, r ja omatarbe % teisendatakse `percentToRatio(x) = x/100`. Varem `toRatio()` luges väärtuse ≤ 1 suhtarvuks (d = 0,6 → 60 %/a).
⚠️ Tundlikkusanalüüs on lineaarne skaleerimine (±20 %, ±10 %), mitte mudeli uuesti arvutamine.

### 4.2 Peak shaving (`peak-shaving.ts`)
```
ΔP_req = max(P_now − P_target, 0)
E_use  = C_bat · SOC_use · η
ΔP     = min(ΔP_req, P_bat, E_use / t_peak)
S      = ΔP · c_dem · 12;    tasuvus = I / (S − hooldus)
```

### 4.3 VPP (`vpp.ts`)
```
R_gross = aastane | C/1000 · N_cyc · spread | P · €/kW/a
R_net   = R_gross · η · availability · (1 − risk) − O&M;   stsenaariumid ×0,7 / ×1 / ×1,3
```

### 4.4 Rahanduse abifunktsioonid (`finance.ts`)
NPV = Σ CF_t/(1+r)^t; IRR — poolitusmeetod vahemikus [−0,99; 2,0]; tasuvus kumulatiivsest rahavoost lineaarse interpolatsiooniga. **Tööstusmoodul neid ei kasuta.**

---

## 5. Ajavööndid ja ajatemplid

| Allikas | Ajatemplit hoitakse kui | Tegelik tähendus |
|---|---|---|
| Tarbimis-CSV | `Date.UTC(y,m,d,h,min)` | Eeldatavasti Eesti kohalik aeg (EET/EEST) |
| Hinna-CSV | sama | sama eeldus |
| Elering NPS | `ts` (unix s) → Tallinna seinakell → `Date.UTC(...)` | UTC → teisendatud kohalikuks |

**Kuni 2026-12-16:** Eleringi hind UTC kell X seoti tarbimisega kohaliku kella X juures → nihe +2 h (talv) / +3 h (suvi).
**Parandus (K2):** `eleringPointsToPriceRows` teisendab UTC hetke Tallinna seinakellaks (`Intl`, `Europe/Tallinn`) ja päringu vahemik arvutatakse `tallinnNaiveMsToUtcMs` kaudu. Testid: suvi/talv, suveaja üleminekupäevad, Eleringi hind ↔ kohalik tund (`src/lib/time/tallinn.test.ts`).

---

## 6. Vastavuse kontroll: dokumentatsioon vs kood

| Väide (allikas) | Kood | Hinnang |
|---|---|---|
| „Tunni-, 15 min ja ebaühtlase ajasammuga simulatsioon“ (projekti kirjeldus) | Δt naabervahest | ✅ (augud ⚠️) |
| „Eleringi Eesti elektrihindade kasutamine“ | laetakse, seotakse | ✅ (parandatud 2026-12-16) |
| „Aku kasuteguri ja DoD arvestamine“ | mõlemas mudelis | ✅ (aastases mudelis lihtsustatult) |
| „Peak shaving“ | aastane eeldus vs simulatsioon | ⚠️ tulemused vastuolus (K3: 240 kW vs 579 kW) |
| „Simulatsioon võrdleb nelja stsenaariumi“ | stsenaariumid kasutavad **aastast tabelmudelit** | ⚠️ sõnastus eksitav |
| „PDF-väljund“ | tööstus: `window.print()`; pdf-lib generaator kasutamata | ⚠️ |
| `tehniline-ulevaade.md` „PDF puudub“ | prindiraport lisati hiljem | vananenud |
| `testimise-kokkuvote.md` „65/65 testi“ | praegu 118/118 | vananenud |
| README „Nord Pool ühendus“ | Eleringi API | nimetus eksitav |
| `industrial-timeseries.ts` kommentaar „aku ühe suuna kasutegur ≈ √η“ | `Math.sqrt` | ✅ |
| `testimise-kokkuvote.md`: „Järelejäänud piirangud on teadlikud lihtsustused, mitte avastamata vead“ | K2, K3, K5 on avastamata vead | ⚠️ vajab parandamist enne aruandesse viimist |

---

## 7. Valideerimine

**Olemas:** unit-testid kontrollivad valemite sisemist kooskõla (energiabilanss, piirid, käsitsi arvutatud näited, demo-teekond).
**Puudub:** võrdlus mõõdetud andmetega, võrdlus sõltumatu tööriistaga, PV mudeli võrdlus kiirgusandmetega, tundlikkusanalüüs tööstusmoodulis. Ühtegi valideerimistulemust ei ole dokumenteeritud ja siin ei esitata.

Soovituslikud valideerimismeetodid on ROADMAP.md-s.
