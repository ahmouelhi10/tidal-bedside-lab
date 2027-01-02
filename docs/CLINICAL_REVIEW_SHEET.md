# Short clinical review sheet

*A French version of this sheet, with the same 24 questions and the same figures, is
[CLINICAL_REVIEW_SHEET_FR.md](CLINICAL_REVIEW_SHEET_FR.md). Answer on whichever you prefer.*

The full review pack, [CLINICAL_REVIEW.md](CLINICAL_REVIEW.md), holds 95 open items: 23 blocks of engine
constants and 72 written-out questions. That is more than one clinician can reasonably be asked for.

This sheet is the 24 of them where **a wrong number changes what a learner is taught to give, or what they
are marked on**. Everything here is either a dose, a scored threshold, or a value with no published source
behind it. Answering these 24 does not close the full pack, but it covers the items that reach the learner.

**What this is not.** This is not a device certification and not a validation study. Tidal Bedside Lab is a
teaching simulator; it does not predict outcomes for real patients (see [INTENDED_USE.md](INTENDED_USE.md)).
You are asked to judge whether each number is acceptable *to teach a resident*, not whether it is the truth.

**How to answer.** In the last column write **Accept**, **Change to \<value\>** (with a source if you have
one), or **Remove** (the feature should not ship as it stands). A blank is read as unanswered, not as
acceptance. Where a question asks you to choose, name the option. Time: about 45 minutes.

**You need no access to the code.** Every value named here sits in one named file and can be changed without
touching the rest of the engine.

---

## The build this review applies to

| Field | Entry |
|---|---|
| Engine hash (`engineSha256` in `dist/BUILD.json`) | `e250afa3e2f79af126bb420fc4f126fdaf4c2cc41b1cdb4f009044276c250ab9` |
| Built | 2027-01-02 |
| EUCAST breakpoint table | v16.1 |
| Reviewer name, role, institution | |
| Date of review | |
| Conflicts of interest | |

---

## Part A. Doses the learner is taught to give

The highest-consequence group: each of these is an amount a resident would carry to a real bedside.

| # | What the app does now | The question | Accept / Change to / Remove |
|---|---|---|---|
| A1 | **No dose in the app comes from a manufacturer's label.** Every preset dose, onset, half-life, volume of distribution and clearance in the drug table is a design value or taken from an open pharmacology library. The labels themselves could not be obtained (openFDA and DailyMed were unreachable). `drugs.js` | This is the single widest gap in the app. Should the presets be replaced with the dose set your institution teaches, and if so can you supply it? (pack item 8) | |
| A2 | **Calcium** is carried in mmol of elemental calcium for both salts. Presets: calcium chloride 10 % **6.8 mmol** (10 mL), calcium gluconate 10 % **6.6 mmol** (30 mL). An amount over **30 mmol** is refused as a unit error. `drugs.js` `CALCIUM` | Are those two presets, and the 30 mmol ceiling, the right defaults for an adult? (pack item 9) | |
| A3 | **Adrenaline in local-anaesthetic toxicity.** A bolus of **1 mcg/kg or less** scores full marks; **1–2 mcg/kg** keeps 0.4 of the mark; more scores zero. The 0.4 is a design choice. `scenarios.js` `last_adrenaline` | Is 1 mcg/kg the cap you teach, and should 1–2 mcg/kg keep part of the mark or none? (§5e) | |
| A4 | **Sepsis fluid in obesity.** At least **30 mL/kg** of crystalloid within 3 h, taken on **adjusted body weight** (ideal + 0.4 × (actual − ideal)) above BMI 30. `scenarios.js`, `anthropometrics.js` | Adjusted body weight, or ideal? And should the screen name the weight basis beside the volume, so the learner sees which weight it used? (§5e) | |
| A5 | **Antibiotic doses follow kidney function** through Cockcroft–Gault, implemented as (140 − age) × weight × 0.85 (women) / (72 × creatinine mg/dL), using **actual body weight**. The ward cases dose from it. `infection.js` `cockcroftGault` | Actual body weight overestimates clearance in obesity. Should this use adjusted or ideal weight instead, and is the written form of the formula correct? (§5n) | |
| A6 | **Acute severe asthma.** The app offers ipratropium **0.5 mg** where GINA 2026 gives 0.25 mg; shows magnesium running over 15 min although the model receives the whole dose at once; and gives hydrocortisone **200 mg at once** rather than in divided doses. No score depends on these. `drugs.js`, `scenarios.js` | Keep them, or bring them to the guideline's figures? (§5k) | |
| A7 | **Severe community-acquired pneumonia.** The case explains that ATS 2025 suggests a corticosteroid on low-quality evidence and SPILF/SPLF 2025 recommends hydrocortisone 200 mg/day within 24 h in critical care, but it neither offers the drug nor scores it. `scenarios.js` | Should hydrocortisone be an order the learner can give here, and should giving it count? (§5l) | |
| A8 | **Never retrieved at all:** bradycardia drug doses, special-circumstance arrests, ECPR, ACS anticoagulation and fibrinolysis, and nitroglycerin dosing units — where the research flagged a **possible unit error in one source**. The engine ships atropine, nitroglycerin, adenosine, thrombolysis and PCI on design values. `drugs.js`, `scenarios.js` | Please check the nitroglycerin units first, then the bradycardia doses. Are any of these unsafe to teach as they stand? (pack item 22) | |

## Part B. What earns or loses a mark

A learner's score comes from these thresholds. A threshold set wrongly teaches the wrong habit.

| # | What the app does now | The question | Accept / Change to / Remove |
|---|---|---|---|
| B1 | **A tube in the oesophagus** scores full marks if removed within **2 min** of going in, and zero after **6 min**. `scenarios.js` | Is that the window you would hold a learner to? (§5j) | |
| B2 | **A fourth laryngoscopy attempt** keeps 0.8 of the mark. DAS 2025 allows 3+1, but only a more experienced operator may make the fourth — which the simulator cannot check. `scenarios.js` | Keep 0.8, or mark a fourth attempt down harder given the simulator cannot tell who is holding the laryngoscope? (§5e) | |
| B3 | **Tube confirmation is scored on waveform capnography alone.** DAS 2025 Plan A asks for a two-point check: capnography *and* visual confirmation. `scenarios.js` | Is capnography alone enough to earn the mark, or must the visual check be scored too? (§5e) | |
| B4 | **Severe CAP:** a beta-lactam alone, or a fluoroquinolone alone, keeps **80 %** of the antibiotic criterion. `scenarios.js` | Is 80 % too mild for monotherapy in severe CAP? (§5l) | |
| B5 | **Severe CAP, second agent:** a macrolide and a respiratory fluoroquinolone both earn full marks. ATS/IDSA 2019 accepts either; SPILF/SPLF 2025 wants the macrolide and keeps levofloxacin for allergy. `scenarios.js` | Should both keep full marks for your learners, or should the macrolide be preferred? (§5l) | |
| B6 | **A second Gram-negative agent** loses marks when there is no resistance risk; with that risk (the ESBL case) the senior plan adds amikacin to meropenem until susceptibilities are known. Both rest on the 2021 sepsis guideline; the 2026 recommendations say nothing on two Gram-negative agents. `scenarios.js` | Keep both behaviours? (§5k) | |
| B7 | **The line-infection case** treats MRSA risk as high (hospital onset, central line, day 5 after bowel surgery) and teaches vancomycin until the antibiogram. The 2026 guidance lists different risk factors — colonisation, previous infection, long broad-spectrum treatment, a long stay where the organism is common — and the case has none of them. `scenarios.js` | Is vancomycin-first the right lesson here, or should the case be rewritten to state why the risk is high? (§5k) | |
| B8 | **Hypertensive emergency** scores a MAP lowered by **20–25 % at one hour**, a titratable IV drug (labetalol, urapidil or nitrate) within **15 min**, and an arterial line. These come from the 2018 ESC guideline and its 2019 position document; section 10.1 of the 2024 text has not been read here. `scenarios.js` | Do those three still match current practice, and is 20–25 % the band you would teach? (§5k) | |

## Part C. Numbers that decide what the learner sees

These shape the picture in front of the learner — how long they appear to have, what the monitor shouts, whether a treatment looks as if it worked.

| # | What the app does now | The question | Accept / Change to / Remove |
|---|---|---|---|
| C1 | **Alarm limits.** Medium priority at HR under 50 or over 120, SpO2 under 90, MAP under 65, EtCO2 over 50 or under 25. High priority at HR under 40 or over 150, SpO2 under 85, MAP under 50, EtCO2 under 10 outside an arrest. All design values, held in one place that the full monitor, the phone strip and the screen edge all read. `vitals-strip.js` `LIMITS` | Are these the right default limits to teach on an adult, and is the high-priority set where "answer this now" begins? (§5h) | |
| C2 | **The low-CO2 alarm is silenced during an arrest**, because a low reading is then expected. `vitals-strip.js` `vitalAlarms` | An EtCO2 under 10 during CPR is the sign that compressions are not working. Should it still say something? (§5h) | |
| C3 | **The anaesthetised lung is stiffer than the measured source.** A healthy anaesthetised, paralysed adult starts at **42 mL/cmH2O** against the 68 mL/cmH2O Pelosi measured; at BMI 50 the engine reaches about **23** against a measured 37. A stiffer lung raises every airway pressure the learner sees. `mechanics.js` | Should the healthy starting value move towards 68, and is the obesity penalty too steep — or is it standing in for atelectasis and position as well? (§5p) | |
| C4 | **Cardiac arrest from local-anaesthetic toxicity almost never recovers within 25 min**, despite lipid emulsion and good CPR. Lipid's effect on vascular tone is a design value. `crises.js` | Is that plausible to teach, or should lipid support coronary perfusion more, so that doing the right thing can be seen to work? (§5c) | |
| C5 | **Untreated severe hypoglycaemia does not progress** within the length of a case. Neuroglycopenia below about 3 mmol/L and coma below about 2 are modelled, but nothing worsens from there. `crises.js` | Should it — seizures, then falling consciousness and breathing, then arrest? If so, over what time course at 1.5–2 mmol/L? (§5d) | |
| C6 | **A ward blood gas is internally inconsistent.** At an infection-ward bedside the gas reports the chart's lactate (3.9 mmol/L in the ESBL case) and its saturation, but the pH, bicarbonate and PaCO2 stay a resting body's (7.39, 24, 40) — a raised anion gap beside a normal pH. The ward course models no acid–base, and deriving one would be an unsourced model. `patient.js`, `infection.js` | Should the ward stay carry a bicarbonate and PaCO2 of its own, or should the blood gas be taken off the bedside of a ward case? (§5m) | |
| C7 | **Clotting in the cold and the acid patient.** `triadFactor` cuts in-vivo clotting by 10 % per °C below 37 (so 60 % of normal at 33 °C) and halves it at pH 7.2. The paper behind the first found *no* significant enzyme loss at 33 °C, only a platelet adhesion defect; the second measured pH 7.4 to 7.0. Both figures are design values. `coag.js` | Is a 40 % loss of haemostasis at 33 °C about right to teach, should the platelet defect be modelled apart from the enzyme one, and is halving at pH 7.2 a fair interpolation? (§5o) | |
| C8 | **Arrest outcomes.** CPR delivers at best 30 % of normal cardiac output; a shock at 150 J succeeds about 90 % of the time and at 200 J about 93 %, reduced by impedance, readiness and downtime. Calibrated to registry ranges, not measured. `cpr.js` | Are those shock success rates and the 30 % flow acceptable for teaching, given a learner will form expectations from them? (pack item 23) | |

---

## What this sheet deliberately leaves out

So you know what you are *not* being asked, and can come back to it if you want to:

- **Whether the drawings look right** — the 12-lead sheets, the bedside trace, the capnogram and the
  ventilator curves (§5f, §5g, §5i). These need an expert eye rather than a decision, and no dose or score
  depends on them. If you have time afterwards, §5f and §5g are the two worth opening.
- **Requests to model more** — capillary refill, prolonged beta-lactam infusion, peripheral vasopressors,
  erythromycin before endoscopy, TIPS, and the newer antiemetics (§5e, CLINICAL_REVIEW_NOTES.md). These are
  absences, not errors.
- **Pharmacokinetic constants** (pack items 1–7, 10–20) — propofol, remifentanil and the rest. They agree
  across open libraries, and the engine is calibrated so the tests land in published target bands
  ([ADR-002](ADR-002-calibration-by-targets.md)). They matter less than the preset doses in A1.
- **Literature access and licensing** (§5q, §5r) — 17 papers and 10 correction notices that need a library
  login, and a question about the ESC content licence. Those are for the project owner, not a clinician.

## After the review

Any value you change goes back through `npm run verify` (the test suite asserts published target bands, so a
changed constant shows up as a failing band rather than silently). Record the engine hash above with your
answers: the hash changes whenever the engine changes, and a review is only valid for the build it was read
against.
