# CHANGELOG.md — arenduspäevik

Iga olulise muudatuse kohta: kuupäev, mis muutus, miks, mõju arvutustele, testid/build, seos Projekt 2 / magistritööga.
Uued kirjed lisa **üles**. Vanemad kirjed (enne 2026-12-16) on taastatud `git log`-ist; versiooninumbrid pärinevad koodikommentaaridest ja commit-sõnumitest.

Kirje mall:

```
## AAAA-KK-PP — lühike pealkiri
**Tüüp:** arvutusmudel | andmed | UI | infra | dokumentatsioon
**Probleem:** …
**Muudatus:** … (failid)
**Mõju arvutustele:** … (enne/pärast näide, kui asjakohane)
**Testid ja build:** npm test X/X · tsc · build · käsitsi kontroll
**Piirangud / avatud küsimused:** …
**Seos Projekt 2 / magistritööga:** …
```

---

## 2026-12-16 — Tehniline audit ja projekti dokumentatsioon
**Tüüp:** dokumentatsioon (funktsionaalseid muudatusi ei tehtud)
**Probleem:** puudus ajakohane ülevaade arhitektuurist, mudelitest ja nende vastavusest koodile; olemasolev `CLAUDE.md` viitas ainult `AGENTS.md`-le.
**Muudatus:** lisatud `CLAUDE.md` (arhitektuur, reeglid), `PROJECT_STATUS.md` (seis, audit, vead, tehniline võlg), `METHODOLOGY.md` (valemid, tähised, ühikud, eeldused, vastavuse kontroll), `ROADMAP.md`, `CHANGELOG.md`.
**Mõju arvutustele:** puudub.
**Testid ja build (auditi ajal, commit `3d9d072`):** Vitest 118/118 ✅ · `tsc --noEmit` ✅ · `next build` ✅ · ESLint 27 viga / 13 hoiatust ⚠️ · Playwright e2e ei käivitatud (brauserit ei saanud keskkonda paigaldada).
**Auditi põhileiud (vt PROJECT_STATUS.md §4):**
- K1 päikesejaama kalkulaatoris degradatsioon 0,6 %/a → 60 %/a (`toRatio`); NPV vaikesisendil −15 110 € vs õige +2 438 €.
- K2 Eleringi hinnad 2–3 h nihkes tarbimise suhtes (UTC vs naiivne kohalik aeg).
- K3 aastane mudel ja ajapõhine simulatsioon annavad peak shaving'u kohta vastuolulisi tulemusi.
- K4–K10 negatiivsed hinnad välja visatud, akuenergia väärtustamine, lineaarne aastaks skaleerimine, ajavööndi järelliide ignoreeritud jm.
**Seos Projekt 2 / magistritööga:** alusdokumentatsioon edasiseks arenduseks; K2, K3, K5 tuleb parandada enne, kui ajapõhise mudeli tulemusi magistritöös kasutada.

---

## Ajalugu (taastatud git log-ist)

### 2026-09-09 — Tööstusmoodul: tulemuste dashboard ja prindiraport
- Tulemused brändidud dashboardiks, prindiraport (`window.print`), CTA-d tühja/CSV/valmis oleku jaoks.
- Hinnaallika (keskmine / CSV / Elering) selgitus UI-s; päis märgitud „TalTech Projekt 2“.
- Parandatud puuduv sulg, mis murdis buildi.

### 2026-09-08 — Tööstusmoodul v0.1 → v1.0 (Projekt 2 kaitsmise demo)
- v0.1: aastane PV + aku prototüüp (`industrial.ts`).
- v0.2: tarbimis-CSV parser ja profiili kokkuvõte; ebaregulaarse ajasammu tuvastus, et tippu ei märgitaks valesti tunnipõhiseks.
- CSV profiili graafik ja raportivaade; 4 stsenaariumi võrdlus (`industrial-scenarios.ts`).
- v0.5: majandus ühikhindadega (€/kW, €/kWh), müügitulu, võimsustasu.
- v0.6: lihtsustatud CSV-põhine PV + aku ajasammu simulatsioon.
- v0.7–v0.8: ajapõhine majandus, hinnaseeria (CSV) ja Elering EE hinnad.
- v1.0: demo-QA (65/65 testi tollal), Projekt 2 aruandepakett `docs/projekt-2/`.
- SEO metaandmed, favicon'id, headeri live-hinna koht.

### 2026-09-07 — Avalik sait fookusesse Projekt 2-le
- Maksekeel eemaldatud, avaleht ümber kirjutatud Projekt 2 fookusega, insenerlikum visuaal; `/hinnad` error boundary parandus.

### 2026-04-26 — Beta v0.1 stabiilne baas
- Küpsiste nõusolek ja juriidilised lehed; route fallbackid; e2e smoke-testid; kalkulaatorite parsimise, EV ja peak shaving'u parandused; VPP `avgNetAnnual` viga parandatud.

### 2026-04-25 — Valemituumad eraldi testitavaks, Energiaprognoos
- Kalkulaatorite valemituumad eraldatud ja testitavaks tehtud; Energiaprognoosi tööriist (Open-Meteo); disainisüsteemi ühtlustamine.

### 2026-04-07 — Rebrand „Energiakalkulaator“, börsihind, finantstuum
- Kalkulaatorite hub, VPP leht, juriidilised lehed; Stripe Checkout paywall + premium PDF (hiljem feature-flagiga välja lülitatud).
- Börsihinna moodul (Elering) ja live-hind päises; `finance.ts` (NPV/IRR/tasuvus); päikesejaama ja VPP NPV/IRR.

### 2026-03-27…28 — Algversioon „WattWise“
- Next.js projekt, päikese + aku tasuvuskalkulaator, Nord Pool (Eleringi API kaudu) keskmine hind, Vercel Analytics.
