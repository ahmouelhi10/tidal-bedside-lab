# Clinical review dossier

Status: **open - no item below has been signed off.** Until the sign-off table in section 4 is complete, Tidal Bedside Lab must be presented as an education tool with unreviewed physiological parameters (see [INTENDED_USE.md](INTENDED_USE.md) and [VALIDATION.md](VALIDATION.md)).

Proposed answers for every item, with the evidence and the simulator's measured behaviour, are in [CLINICAL_REVIEW_PROPOSALS.md](CLINICAL_REVIEW_PROPOSALS.md) (prepared with AI assistance; not a sign-off).

This dossier is meant to be sent as it is to one or two clinicians (a practising anaesthetist and an emergency physician or intensivist). It lists the 23 items that the literature review (`ER anesthesia simulator references.md`) could not settle, the value the engine uses today, and the decision each reviewer is asked to make. Values are quoted from the source files at the time of writing; the engine hash to which a sign-off applies is recorded in section 4.

## 1. How to review

**Short of time?** [CLINICAL_REVIEW_SHEET.md](CLINICAL_REVIEW_SHEET.md) is the 24 items of this pack where a wrong
number changes a dose the learner is taught to give, or a mark they are given. It takes about 45 minutes and needs no
access to the code. This file is the whole pack: 23 blocks of constants (section 3) and 72 written-out questions (section 5
onwards).

1. Read the intended use (INTENDED_USE.md): the simulator teaches decision sequences to residents; it does not predict outcomes for real patients.
2. For each row in section 3, choose one outcome in the last column of section 4: **Accept** (value is acceptable for teaching), **Change** (give the replacement value and a source), or **Remove** (feature should not ship until sourced).
3. A reviewer needs no access to the code. Anything marked "tunable" can be changed by a developer in the named file without touching the rest of the engine.
4. Evidence grades used in the status column: **primary-checked** (read on the authority's own page), **cross-matched** (equation read in open-access text and matched by an independent implementation; original paper not opened), **secondary** (one review, calculator or library), **unverified** (no source), **contradictory** (two sources disagree), **model-only** (output of the engine, not a measurement).
5. Reviewers are asked to judge teaching plausibility, not to certify the engine as a medical device.

## 2. What was and was not checked

- Checked against the publisher's pages: the AHA 2025 resuscitation numbers (rate, depth, compression fraction, epinephrine timing, post-ROSC targets).
- Not opened by anyone in this project: the original papers of Marsh 1991, Schnider 1998, Minto 1997 and Eleveld 2018. Their constants were read in open-access reviews and open-source libraries and agree across sources.
- Not obtained: manufacturer labels (openFDA and DailyMed were unreachable), so no dose, onset, half-life or clearance in the drug table comes from a current label.
- Not done: comparison with Pulse or BioGears on shared cases, a usability study, any outcome validation.

## 3. The 23 items

Files are relative to `src/engine/`.

### Drugs

| # | Item and value in the engine | Evidence | Question for the reviewer |
|---|---|---|---|
| 1 | **Eleveld propofol.** V1 = 6.28 L (scaled by body weight with a sigmoid); Q2 = 1.75 x (V2/25.5)^0.75 x (1 + 1.30 x (1 - maturation)). Published sources give V1 6.28 (abstract, libraries) or 6.25 (one review table); the Q2 maturation term and the 2018 corrigendum (PMID 30032904) are unread. `drugs.js` `propofolEleveld` | Contradictory | Is a difference of a few percent in adult Q2 or V1 acceptable for teaching induction dosing? If not, the authors' reference code must be obtained. |
| 2 | **Marsh propofol.** k13 = 0.0419, k31 = 0.0033 per min (PyTCI gives 0.042 and 0.0031); default ke0 = 0.26 per min (1.2 per min is the "modified Marsh" value). Time to peak effect differs by about 2.4x between the two variants. `drugs.js` `propofolMarsh` | Contradictory, resolved by choice | Which ke0 should a teaching simulator default to, and should the choice be displayed on screen? |
| 3 | **Eleveld remifentanil.** Weight maturation uses SE50 = 2.88 kg (both open libraries); one source gives 17.8 kg. Adult clearance changes by -3.5 % to +4.7 % in tests. `drugs.js` `remifentanilEleveld` | Contradictory | None clinically relevant for adults is expected; confirm or ask for the paper to be checked. |
| 4 | **Hypnotic effect model.** Propofol Ce50 = 3.08 ug/mL x exp(-0.00635 x (age - 35)), gamma 2.5, opioid synergy lowers Ce50 by up to 40 % at about 3 ng/mL fentanyl-equivalent; loss of consciousness when effect > 0.30; displayed BIS = 92 - 86.7 x effect. `drugs.js` PD block | Unverified (BIS curve, interaction, LOC threshold) | Are loss-of-consciousness concentrations, the opioid synergy size and the BIS mapping plausible for a typical induction? |
| 5 | **Haemodynamic and ventilatory drug effects.** Propofol: ventilatory depression C50 2.0 ug/mL (gamma 3, Emax 0.97), haemodynamic C50 2.0 (SVR -42 %, inotropy -25 %, venous tone -30 % at full effect). Remifentanil: ventilatory C50 0.92 ng/mL (gamma 2, Emax 0.98), bradycardia up to 25 %. Apnoeic threshold PaCO2 about 36.75 mmHg shifted by opioid. `drugs.js`, `respiratory.js` | Unverified (remifentanil C50 secondary) | Do the MAP fall after a normal induction dose and the time to apnoea after an opioid bolus look right? |
| 6 | **Other hypnotics, opioids, relaxant PK.** Fentanyl (V1 6.09 L, ke0 0.12), ketamine (V1 0.063 L/kg, ke0 0.652), midazolam (two parameter sets, ke0 0.11 or 0.08), etomidate (V1 4.45 L, ke0 0.447), dexmedetomidine, rocuronium (V1 0.044 L/kg, ke0 0.107). All from one open library. `drugs.js` | Secondary | Spot-check onset and offset of each against clinical experience (e.g. etomidate induction time, ketamine duration). |
| 7 | **Neuromuscular block (recalibrated 2026-11-18).** Rocuronium Ce50 1.05 ug/mL, gamma 4 (0.6 mg/kg: about 98 % block at 2 min, 25 % recovery at 34 min; 1.2 mg/kg: > 92 % at 47 s, 25 % recovery at 56 min); succinylcholine Ce50 0.7, gamma 3.0, k10 1.0 per min, ke0 0.2 (1 mg/kg: > 90 % at 43 s, 25 % recovery at 6.7 min); sugammadex binds 0.28 mg rocuronium per mg (1:1 molar), complexation 3 per min, receptor unbinding 1.5 per min (16 mg/kg at a deep block: 2.4 min; 2 mg/kg at TOF count 2: 1.4 min); neostigmine at TOF count 2: 16 min. All REF design, calibrated to label and Naguib 2003 timings. Dosing-weight choice (total, ideal, lean) is a preset in the UI. `drugs.js` | Calibrated (design) | Are onset, duration and reversal times acceptable? Which dosing weight should each relaxant default to in obesity? |
| 8 | **Label data.** Dose presets, onset, half-life, volume of distribution, clearance, protein binding for every drug are design values or library values, not label values. `drugs.js` | Unverified | Provide the labels your institution uses; they will replace the design values. |
| 9 | **Calcium dose and presentation.** The engine, the event log and the UI now carry calcium as mmol of elemental calcium for both salts, so the unit is no longer ambiguous; amounts above 30 mmol are rejected as a unit error. The clinical values are set in one place, `CALCIUM` in `drugs.js`: calcium chloride 10 % 0.68 mmol/mL, preset 6.8 mmol (10 mL); calcium gluconate 10 % 0.22 mmol/mL, preset 6.6 mmol (30 mL). Sources disagree on what one 10 mL ampoule of calcium chloride delivers: 5 mmol (one convention) against 1.4 mEq/mL, about 7 mmol (US label), about 40 % apart. C50 0.17 mmol/L, half-life 6 min; 6.8 mmol gives full membrane protection. `drugs.js`, `electrolytes.js` | Contradictory conventions | Which presentation strength (mmol/mL) and default dose (mmol) should each salt have? |

### Body size and composition

| # | Item and value in the engine | Evidence | Question for the reviewer |
|---|---|---|---|
| 10 | **Watson total body water.** Male: 2.447 - 0.09516 x age + 0.1074 x height + 0.3362 x weight; female: -2.097 + 0.1069 x height + 0.2466 x weight; capped at 75 % of body weight. Some calculators use -0.09156 for the male age term. `anthropometrics.js` | Contradictory, resolved to the original | Confirm; an age-80 unit test is planned. |
| 11 | **Predicted body weight.** 50 kg (male) or 45.5 kg (female) + 0.91 x (height - 152.4 cm). Some sources give 45 for women. `anthropometrics.js` | Contradictory | Confirm 45.5. |
| 12 | **Blood volume.** Nadler up to BMI 27, Lemmens (70 / sqrt(BMI/22) mL/kg) from BMI 45, with a smooth (smoothstep) hand-over in between (`bloodVolumeBlend`). The earlier linear blend over BMI 28-32 made the volume per kg rise in women and left kinks at both ends; the new one is smooth and the volume per kg never rises with weight (unit test). Values changed by up to 8 % (women around BMI 32, lower than before); unchanged below BMI 27 and above 45. The two rules differ by about 17 % at BMI 82, and Lemmens is not sex-specific. `anthropometrics.js` | Design choice | Is the hand-over window (BMI 27-45) acceptable for BMI 35-55 patients (haemorrhage tolerance, volume of distribution)? Should the obesity rule stay sex-neutral? |
| 13 | **Composition and normal values.** Venous haematocrit 0.40 (F) / 0.45 (M); whole-body factor 0.91; extracellular water 40 % of total body water; plasma 58 % of blood volume; cardiac index 3.0 (F) / 2.8 (M) L/min/m2, -0.8 % per year over 40, -12 % at BMI 50; MAP 87 mmHg + 0.25 per year over 40; heart rate 72. `anthropometrics.js`, `fluids.js`, `cardio.js` | Unverified / design | Do these resting values look right for a typical adult, an older adult and an obese adult? |

### Gas exchange

| # | Item and value in the engine | Evidence | Question for the reviewer |
|---|---|---|---|
| 14 | **Lung volumes.** Upright FRC = 3.0 L x (height/175)^2.6 (x 0.80 for women); supine x 0.80; awake FRC x exp(-0.03 x (BMI - 25)); under anaesthesia a further x (0.80 - 0.20 x clamp((BMI - 28)/12, 0..1)); PEEP adds 2 % per cmH2O up to 15. Back-fitted to Jense 1991 and Farmery-Roe, not taken from a published regression. `respiratory.js` | Unverified (back-fit) | Replace with a regression you trust, or confirm the resulting apnoea times (item 15) look right. |
| 15 | **Apnoeic desaturation.** Time to SpO2 90 % at BMI above 50 and in frail elderly adults, and the 90 to 60 % interval, are model output. Only Jense 1991 (364, 247 and 163 s to 90 %) anchors the model; test bands were widened (90 to 60 % within 20-70 s). `respiratory.js`, `tests/respiratory.test.js` | Model-only | State the apnoea time you would expect for a pre-oxygenated patient at BMI 25, 40 and 55, and for a frail 80-year-old. |
| 16 | **Gas-exchange structure.** Farmery-Roe-type O2/N2 pools, CO2 store, tissue N2 capacitance, and the rise of PaCO2 during apnoea (Eger-Severinghaus-type). The original papers were not read and the Benumof table attribution is contradictory. `respiratory.js` | Unread / contradictory | Does PaCO2 rise (roughly 3-6 mmHg per minute of apnoea) look plausible? |
| 17 | **Gas constants.** Hufner 1.34 mL O2/g Hb (sources give 1.31-1.39); O2 solubility 0.0031 mL/dL/mmHg; Henderson-Hasselbalch pK 6.1 with 0.0307; venous-arterial CO2 slope 6.7 mL/L/mmHg; anatomical dead space 2.2 mL/kg predicted weight; hypercapnic ventilatory slope scaled to CO2 production. `respiratory.js` | Contradictory / unverified | Accept within +/-5 %, or replace. |

### Haemodynamics, fluids, temperature

| # | Item and value in the engine | Evidence | Question for the reviewer |
|---|---|---|---|
| 18 | **Circulation constants.** Mean systemic filling pressure 8 mmHg (sources give 7 or 8), CVP 4 mmHg, stressed volume 30 % of blood volume, Starling steepness lambda 5.8, baroreflex gains (heart rate 2.1, vascular 0.8, venous 0.5) and time constants tuned to reproduce Pulse's haemorrhage response (HR +30 %, CO -15 to -20 %, SVR +10 to +15 %). The pulmonary circuit is not modelled separately. `cardio.js` | Contradictory / unverified | Does the compensation to a 15-30 % blood loss look right (heart rate, pressure, time course)? |
| 19 | **Fluid and oxygen-delivery kinetics.** Crystalloid distribution half-life 8 min, plasma retains about 30 % once distributed (sources give 15-20 % to 25-30 %); refill 0.03 per min; urine elimination 0.023 per min awake, much lower under anaesthesia; critical oxygen delivery = 2 x VO2 (clinical range 4-8 mL/kg/min); lactate production and clearance are design values; blood units: red cells 300 mL (Hct 0.60), whole blood 500 mL (Hct 0.40), plasma 250 mL; haemorrhage classes are used qualitatively only (ATLS 11 table not verified). `fluids.js`, `respiratory.js` | Contradictory / unverified | After 1 L of saline in a 70 kg adult, how much stays in the circulation at 30 minutes? Is a transfusion response on Hb and BP plausible? |
| 20 | **Temperature (rewarming recalibrated 2026-11-18).** Body specific heat 3.47 kJ/kg/C; vasoconstriction threshold 36.8 C awake and 34.5 C anaesthetised; shivering threshold 36.0 C awake and 33.5 C anaesthetised (paralysed patients do not shiver); shivering heat about the basal heat production, produced in the peripheral (muscle) compartment; non-shivering thermogenesis 10 % of basal (design); forced-air warmer 50 W. Measured: -1.0 C in the first hour of anaesthesia, passive postoperative rewarming about 0.7 C/h. Behaviour beyond BMI 35 and age effects are unverified. `thermal.js` | Calibrated (design) | Are core-temperature fall under anaesthesia and rewarming rates plausible? |

### Resuscitation

| # | Item and value in the engine | Evidence | Question for the reviewer |
|---|---|---|---|
| 21 | **Guideline defaults.** AHA 2025: rate 100-120/min, depth 5-6 cm, chest compression fraction at least 60 %, change compressor about every 2 min, epinephrine 1 mg every 3-5 min, single shocks. The ERC 2025 numbers were read from a mirror only. No ERC profile exists. `cpr.js`, `scenarios.js` | Primary-checked (AHA); secondary (ERC) | Confirm AHA 2025 as the default and say whether an ERC profile is needed for your trainees. |
| 22 | **Content not retrieved.** Bradycardia drug doses, special-circumstance arrests, ECPR, ACS anticoagulation and fibrinolysis, nitroglycerin dosing units (the research flagged a possible unit error in one source). The engine includes atropine, nitroglycerin, adenosine, thrombolysis and PCI with design values. `drugs.js`, `patient.js`, `scenarios.js` | Not retrieved | Review the STEMI scenario's drug list, doses and timing against your local protocol. |
| 23 | **Arrest and rhythm model.** CPR flow at best 30 % of normal output (x(1 - 0.15 x obesity)); depth, rate and recoil quality shapes; 20 % depth lost on a soft surface without a board; compressor fatigue after 2 min; shock success 150 J about 90 %, 200 J about 93 % (reduced by impedance, readiness and VF amplitude); impedance 70 + 1.5 x (BMI - 25) ohm; charge time 4 + energy/120 s; VF amplitude fades over about 8 min without flow; spontaneous ROSC hazard per minute (PEA 0.03, or 0.07 once the cause is treated; asystole 0.008, or 0.02 once treated), scaled by myocardial readiness; rhythm, pleth and arterial waveforms and alarm defaults are synthetic. `cpr.js`, `rhythm.js`, `web/monitor.js` | Unverified (design) | Do ROSC chances, time to VF coarseness loss and the effect of poor CPR look right? Which alarm defaults would you use? |

### Teaching text

Added 23 December 2026, written with AI assistance and not reviewed by a clinician. The app says so where it shows it.

- `src/web/why.js`: one or two sentences per scoring criterion (English and French) saying why it matters, shown in the debrief under each missed point with the criterion's own reference.
- `src/web/crisis-cards.js`: 13 crisis checklists (English and French) that a learner can open during a case. Each card names its references, most of them read through a secondary source. These values are standard teaching but are **not** in this project's reading notes of those references, so please check them first: atropine 500 mcg up to 3 mg and isoprenaline or adrenaline infusion (slow heart); adenosine 6, 12, 18 mg (fast rhythm); IV adrenaline 50 mcg under anaesthesia (anaphylaxis); adrenaline under 1 mcg/kg in arrest (local anaesthetic toxicity); stopping after 3 laryngoscopies (cannot intubate); propofol maintenance (malignant hyperthermia); the ventilated-patient card (DOPE), which has no source.

Question for the reviewer: is each sentence and each step correct and acceptable for teaching, in both languages?

## 4. Sign-off

Record the build to which the review applies: run `npm run build` and copy `engineSha256` from `dist/BUILD.json`.

| Field | Entry |
|---|---|
| Engine hash reviewed | |
| Reviewer name, role, institution | |
| Date | |
| Conflicts of interest | |

| # | Accept / Change / Remove | Replacement value or comment | Source |
|---|---|---|---|
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |
| 9 | | | |
| 10 | | | |
| 11 | | | |
| 12 | | | |
| 13 | | | |
| 14 | | | |
| 15 | | | |
| 16 | | | |
| 17 | | | |
| 18 | | | |
| 19 | | | |
| 20 | | | |
| 21 | | | |
| 22 | | | |
| 23 | | | |

## 5. Surgical gestures (added after the first 23 items)

Items 24-28 are not yet signed off. Files are relative to `src/engine/`; every constant is a design value except where a reference tag is given.

| # | Item | Where | Question for the reviewer |
|---|---|---|---|
| 24 | Needle decompression: catheter must exceed chest-wall thickness + 3 mm; thickness by site and BMI; patency; left-lateral cardiac risk | `surgical.js` (`SITES`, `Chest.decompress`) | Are the site means/slopes (REF ahmad2025, laan2016) and the failure rates at 5, 7 and 8 cm acceptable for teaching? |
| 25 | Tension pneumothorax physiology: leak under positive pressure, airway pressure, venous return, pump depression, shunt, ventilation, CPR flow | `surgical.js`, `patient.js`, `cardio.js`, `respiratory.js` | Do time to collapse (arrest in about 9 min untreated at PEEP 5, R-sided) and the recovery after decompression look right? |
| 26 | Chest drain: 28 Fr default, insertion time, drainage rate, malposition, leak sealing | `Chest.insertTube`, `patient.js` `_chestTube` | Are 2-3 min and the malposition rate reasonable? Should a finger thoracostomy step be modelled? |
| 27 | Front-of-neck access: scalpel-bougie-tube vs. cannula, palpation by BMI and sex, vertical incision, ultrasound marking | `surgical.js` (`pPalpable`, `fonaPlan`, `Neck`) | Do success rates and times match local experience (REF umek2020, rees2019, lavelle2021, das2015)? |
| 28 | Scenarios `tension_ptx` and `cico` and their scoring weights/time limits | `scenarios.js` | Are the stories, thresholds (90 s relief, 60 s to neck access) and teaching points correct? |

## 5b. Infectiology ward (added with the infectiology mode)

Reviewer: an infectious-diseases physician or clinical microbiologist, ideally with an antimicrobial pharmacist.

- **INF-1 Breakpoints**: compare `BREAKPOINTS` in `src/engine/infection.js` with EUCAST v16.1 (Enterobacterales, S. aureus, S. pneumoniae rows used) and the inference rules in `categorize()` (cefoxitin for staphylococcal beta-lactams with MSSA cephalosporins reported I, pneumococcal penicillin screen, "-" reported R).
- **INF-2 Doses**: the `ABX` catalogue shows the EUCAST v16.1 standard/high dosages, gentamicin 6-7 mg/kg and amikacin 25-30 mg/kg of actual weight, vancomycin loading 25 mg/kg (max 3 g). Decide whether an adjusted body weight should be shown in obesity and whether renal dose adjustment must be modelled.
- **INF-3 Cases**: the four isolates' MICs are invented. Check that each antibiogram is plausible and that the expected management is what you would teach (pyelonephritis with bacteraemia, severe CAP, line-related MSSA bacteraemia, ESBL urosepsis with shock).
- **INF-4 Scoring**: criteria in `infCriteria` (`src/engine/scenarios.js`): cultures before antibiotics, time to first dose (1 h / 3 h), empirical activity, both halves of the regimen in severe CAP, unneeded MRSA / double Gram-negative cover, narrowing within 24 h of the antibiogram, oral switch once stable, duration bands (7 days BALANCE, >= 5 days CAP, 14 days from clearance for SAB), line removal, follow-up cultures, TTE, 30 mL/kg fluids (actual weight, or adjusted body weight above BMI 30), lactate, carbapenem for ESBL bacteraemia.
- **INF-5 Course model**: the host-course constants listed in VALIDATION section 2 (stability within 1-4 days on active therapy, ICU within 3 days untreated, relapse after 3 days of therapy).
- **INF-6 Not covered**: AWaRe categories (source not retrievable), allergy, drug toxicity and levels, C. difficile, local resistance rates.

## 5c. Cardiac arrest from local anaesthetic toxicity (found while playing the cases, 2026-11-25)

In the `last_block` case (70-year-old woman, 158 cm, 55 kg), when the toxicity causes a PEA or asystolic arrest, chest compressions give an average coronary perfusion pressure of 8-10 mmHg. ROSC in the engine needs at least 15 mmHg for 30 s (`cpr.js`, REF paradis1990) once the cause is cleared (`laCv` < 0.8, reached about 4 min after lipid). With adrenaline limited to 1 µg/kg as the LAST guideline asks (REF neal2018), the pressure seldom reaches 15. In 12 simulated runs with lipid (bolus, infusion, two repeat boluses), adrenaline 1 µg/kg every 3 min and continuous CPR, all four PEA or asystolic arrests were still in arrest after 25 minutes, while the VF arrests recovered after shocks.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Is it plausible for teaching that LAST-induced PEA/asystole almost never recovers within 25 min despite lipid and good CPR, or should lipid support the coronary perfusion during CPR more (larger effect on vascular tone in `crises.js`, design value)? | |

## 5d. Found in a full test of the app (2026-11-29)

**Untreated hypoglycaemia stays stable.** The engine models severe hypoglycaemia as a lowered level of consciousness below 2.2 mmol/L and an adrenergic heart-rate rise of up to +20/min below about 3.5 mmol/L (`crises.js`, REF textbook). Nothing gets worse with time. In the `hypoglycaemia` case a patient left at 1.8 mmol/L keeps the same vital signs for 8 minutes, and an untreated learner still gets the outcome points. That last part is now handled by the scoring: a learner who gives no treatment earns nothing.

**Chest compressions on a patient with a pulse have no physiological effect.** The engine stops CPR at ROSC. Compressions the learner gives after that are counted and scored (`no_cpr_pulse` in the three arrest cases that grade CPR), but they do not change the circulation.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Should untreated severe hypoglycaemia progress within the length of a case: seizures, then falling consciousness and breathing, then arrest? If so, over what time course at 1.5-2 mmol/L? | |
| Should compressions on a beating heart do anything in the model (for example lower cardiac output, or trigger an arrhythmia), or is scoring them enough for teaching? | |

## 5e. Guideline updates applied (2026-12-24)

Two references were brought up to date and the engine changed with them. What was read, and what is still open, is in `docs/CLINICAL_REVIEW_NOTES.md`.

- **Local anaesthetic toxicity** (`erc2025_spec` added): the `last_block` case now scores the size of the adrenaline bolus (`last_adrenaline`, full marks at 1 mcg/kg or less, 0.4 up to 2 mcg/kg, zero above; not applicable when no adrenaline is given). The checklist and the teaching text now say 1.5 mL/kg of lipid over 1 min, then 0.25 mL/kg/min, 12 mL/kg at most.
- **Sepsis** (`ssc2021` -> `ssc2026`): the six infectiology criteria are unchanged in substance; the 30 mL/kg initial crystalloid is now taken on adjusted body weight above BMI 30 (`fluidVolumeMl`, `src/engine/infection.js`), which lowers it from 4200 to 3050 mL for a 140 kg patient.

- **Difficult airway** (`das2015` -> `das2025`): the five algorithm figures published by the Difficult Airway Society were read (the BJA full text is blocked to automated reading). Plan A is now a videolaryngoscope for every intubation, 3+1 attempts; Plan B at most three attempts at a second-generation supraglottic airway; Plan C one final facemask attempt; Plan D scalpel size 10, bougie, 6.0 mm tube, confirmed with waveform capnography. The engine now takes a laryngoscope with the intubation attempt (`scope: 'direct' | 'video'`), a videolaryngoscope leaves 60 % of the first-attempt failures (**UNVERIFIED** design value between DEVICE and the 2025 meta-analysis), and both airway cases score `vl_first`. The attempt limit now gives full marks up to three attempts and 0.8 for a fourth, since the simulator cannot see whether a more experienced operator took over.
- **Variceal bleeding** (`baveno7` -> `baveno8` on the five criteria): nothing changes in the scoring. The teaching text now says that antibiotics start on arrival, that a Child-Pugh A patient may need a shorter course or none, and that plasma given for the INR adds volume and can raise the portal pressure. The statements were read as search-engine passages, not in the full paper, which is blocked to automated reading.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Is 1 mcg/kg the cap you teach for an adrenaline bolus in local anaesthetic toxicity, and should 1-2 mcg/kg keep part of the mark (0.4, a design choice) or none? | |
| Above BMI 30, should the 30 mL/kg be taken on adjusted body weight (as now) or on ideal body weight, and should the figure be shown with the weight basis named? | |
| The 2026 sepsis guideline also asks for capillary refill as an adjunct, prolonged beta-lactam infusion after a loading dose, peripheral vasopressors before central access, and MAP 60-65 from age 65. None is modelled. Which matter for teaching? | |
| Is "a videolaryngoscope leaves 60 % of the first-attempt failures" the right size of effect for teaching (DEVICE halved them in critically ill adults, the meta-analysis suggests about 70 % remain)? | |
| Should a fourth laryngoscopy attempt keep 0.8 of the mark (DAS 2025 allows 3+1, but only a more experienced operator may make the fourth, which the simulator cannot check)? | |
| DAS 2025 Plan A verifies the tube with a two-point check (waveform capnography and visual confirmation). The app scores capnography only. Is that enough? | |
| Do the five variceal-bleeding criteria match the published Baveno VIII statements (only passages of them were read here)? | |
| Baveno VIII adds erythromycin 250 mg IV before endoscopy (weak recommendation) and its algorithm shows intubation for haematemesis or altered consciousness. Neither is scored. Should the case score the airway? | |

## 5f. The 12-lead ECG drawn again (2026-12-26)

The printed sheet did not show some of the rhythms it named: complete heart block had a P wave before every QRS, atrial fibrillation was regular, ventricular tachycardia narrow, pulseless electrical activity flat; potassium below 3 mmol/L had no U wave and a long QT looked normal. Every rhythm and pattern is now drawn from its published criteria, and the tests measure the drawing (`docs/VALIDATION.md`). The bedside monitor now shows the spikes of the pacer, which the app told the learner to watch. A clinician should look at the sheets once: Orders, 12-lead ECG, after choosing a rhythm in instructor mode.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Do the sheets look right to an expert eye, above all ventricular tachycardia, complete heart block, left and right bundle branch block, pre-excitation and Wellens? | |
| Transcutaneous pacing is drawn like right ventricular pacing (wide QRS down in II, III and aVF, spike 20 ms before it, 8 mm tall in every lead). Is that the picture you teach? | |
| With the pacer on and too little current, the spikes run at the set rate and take no account of the patient's own beats. Should a demand pacer be shown sensing them? | |

## 5g. The bedside monitor's trace (2026-12-26)

The monitor at the bedside was drawing its own waves, so the same patient could look like two different hearts on the screen and on the paper: complete heart block and pulseless electrical activity had smooth humps instead of wide complexes, ventricular tachycardia was a sine wave, pulseless ventricular tachycardia ran at 60/min, bundle branch block was a stretched normal beat, and no ST shift or drug QT reached the screen at all. The screen now draws from the same reading as the printed sheet (`ecg12`), lead by lead, and the tests measure the trace on the screen the way they measure the paper (`docs/VALIDATION.md`). A clinician should watch the monitor once in a case with a rhythm change, next to the printed sheet of the same patient.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Does the bedside lead II read like a real monitor, above all in complete heart block, ventricular bigeminy, atrial flutter and an inferior infarct? | |
| Without a pulse the electrodes are given a rate of their own: fibrillation 300, torsades 240, pulseless ventricular tachycardia 180, pulseless electrical activity 55, asystole none. Are those the numbers a monitor would show? | |
| The screen carries the ST shift and the drug QT of the 12-lead sheet. Real monitors filter the ST segment in their diagnostic mode only. Should the trace keep the shift, or should the app say which filter it is drawing? | |
| The number in the HR box is an average of the last beats and trails a change of rhythm by a few seconds, while the complexes change at once. Is a 3-second average the right lag to teach? | |

## 5h. The monitor's alarms (2026-12-26)

Only four arrest rhythms made any sound: a saturation of 60 %, a mean pressure of 35 and a breathing circuit that had come apart were all silent, and every alarm blinked the same red at the same rate, which was in neither of the standard's bands. Alarms now have the two priorities of IEC 60601-1-8, with the colour, the flashing rate and the shape of sound the standard gives each, and the monitor sounds whatever it is alarming about. Which reading falls in which band is a teaching choice (**design**, listed in VALIDATION.md).

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Medium priority at HR under 50 or over 120, SpO2 under 90, mean arterial pressure under 65, EtCO2 over 50 or under 25. Are these the right default limits to teach on an adult? | |
| High priority at HR under 40 or over 150, SpO2 under 85, mean pressure under 50, EtCO2 under 10 outside an arrest. Is that where "answer this now" begins? | |
| The low-CO2 alarm is suspended while the patient is in arrest, because a low reading is then the expected state. Should a value under 10 mmHg during CPR still say something, since it is the sign that compressions are not working? | |
| A high-priority burst repeats every 2.5 s and a medium one every 12 s, and a high-priority alarm holds back the medium one underneath it. Is that the right balance against alarm fatigue? | |

## 5i. The capnogram and the ventilator's curves (2026-12-27)

The capnogram was a fixed drawing: the same upstroke and plateau whoever the patient was, its only variable the bronchospasm, and it ran on a clock of its own, so the trace could be breathing out while the chest on the screen was breathing in. The ventilator's volume curve never came back to zero, so every breath looked like a leak, and its pressure curve rested above the set PEEP when gas was trapped, which is the one place a clinician must not read intrinsic PEEP. The trace is now drawn from the lung the engine has (how fast it empties, how much of that is owed to a narrowed airway, its dead space) and from the same breath clock as the chest, the bellows and the machine's own screen. The shape is calibrated to published measurements and the tests assert those bands (VALIDATION.md); the scaling with obstruction is **design**. The machine is also connected now for a supraglottic and a surgical airway, which it ignored before.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| A healthy ventilated adult draws a plateau climbing 0.0135 of the end-tidal value per second (about 0.55 mmHg/s) and an angle of about 100 degrees between upstroke and plateau. Is that the normal capnogram you would teach from? | |
| Bronchospasm, secretions in the tube and a bronchoscope in it all tilt the plateau through one number: the time they add to the emptying of the lung. Moderate obstruction gives 0.03-0.05 per second and the worst 0.16, with the angle opening from 108 to about 155 degrees. Are those the right steps between "a little wheezy" and "a shark fin"? | |
| The upstroke barely changes as the airway narrows, because that is what was measured in acute asthma. On the screen this means the fin leans over mostly by its plateau. Does that match what you see at the bedside? | |
| After an apnoea the trace stays flat until a breath has gone in, so the first bagged breath of a resuscitation shows no CO2 until the chest falls. Is that the right teaching, or should the number beside it be hidden as well? | |
| Trapped gas is shown as expiratory flow still running when the next breath starts, and as a step of pressure before that breath goes in; the pressure curve itself falls to the set PEEP. Is that how you would have a learner recognise intrinsic PEEP? | |
| A patient breathing for themself takes 0.40-0.46 of each breath to breathe in, less when the airway is narrowed; a machine or a bag pushes it in over a third of the cycle. Is the chest you see on the screen breathing the way you would expect? | |

## 5j. A tube in the oesophagus (2026-12-27)

The engine could not put a tube in the wrong place: `_intubate` either succeeded or left no tube, while the guided panel has always taught "a flat trace means the oesophagus". It can now happen - in a new case (`tube_oeso`: a patient handed over intubated by an ambulance crew whose monitor had no capnograph), at a live instructor's touch, and, where a scenario asks for that risk, after a laryngoscopy that was going to fail. The physiology is what follows from no gas reaching the lung; the sizes of the gastric volumes and of the little CO2 that washes out of the stomach are **design** (VALIDATION.md). The rule the case teaches is PUMA 2022: capnography excludes it, examination does not, and if it cannot be excluded the tube comes out.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| The capnograph reads about 6 mmHg on the first breath and under 1 mmHg by the fourth, from gas already in the stomach. Is that the right size and speed for teaching why the trace must be *sustained*? | |
| Ventilation into the stomach collects about half a litre a minute, and the patient regurgitates and aspirates once 1.5 L is in. Is two to four minutes the right time to give a learner before that second injury? | |
| The examination reports a chest that does not rise, no breath sounds on either side and gurgling over the stomach, but the case scores only capnography and removal. Is that the right balance, given the guideline says examination cannot exclude it? | |
| Removing the tube is scored full marks within 2 min of its going in and zero after 6. Is that the window you would hold a learner to? | |
| A failed laryngoscopy can leave the tube in the oesophagus only in a scenario written for it, never in the ordinary cases. Should any case with a difficult airway carry that risk? | |
| With a tube in the oesophagus the machine shows a peak pressure of about 11 cmH2O at first (a lung would give 18) climbing past 20 after three minutes. Is "it felt easy to ventilate" the right trap to teach here? | |
| The learner can now take any airway device out from the airway panel. Should extubating a patient who is still paralysed warn, or be scored, rather than simply happening? | |
| The guided confirmation will not tick off until a trace of 7.5 mmHg or more has held over 7 breaths. Those are the guideline's own figures (1 kPa over seven breaths) as reported, but we could not read that section of the paper word for word. Are they right, and is 7.5 mmHg the floor you would hold a learner to? | |
| In cardiac arrest the step keeps holding and tells the learner to start compressions and read it again, rather than accept the arrest as the reason for a flat trace. In this engine a tracheal tube reads 8-16 mmHg during compressions and 0 without them. Is that the right lesson, and the right behaviour when CPR is already good and the trace still will not rise? | |
| With no tube in the patient, the intubation steps no longer confirm on a good trace through a mask or a supraglottic airway: they say there is no tube, and to oxygenate, then try again or go to plan B. The front-of-neck steps do the same until something is in the neck, and suggest a vertical incision if the membrane cannot be felt. Is that the advice you would give at that moment? | |
| During 30:2 compressions the trace dips with every pause for breaths. The count of seven breaths waits through a dip and starts again only once the trace has been gone for 10 s. Is that right, or should a tube in an arrest be confirmed only under continuous compressions? | |
| A tube in the oesophagus can now be looked down. The scope goes in and shows a collapsed lumen with longitudinal folds, no cartilage rings, no carina and no branches, and the window says so in words ("No cartilage rings, no carina: this is not the trachea"). The guideline names flexible bronchoscopy as one of four ways to actively exclude an oesophageal intubation, but what the scope ought to show could not be read in the paper word for word. Is this view, and this wording, what you would teach? | |
| Looking earns no marks: the case still scores capnography and removal, and the guided steps that reposition or secure the tube refuse while it is in the oesophagus ("it comes out, it is not repositioned"). Is that the right incentive, or should excluding it with a second technique count for something? | |
| A surgical airway now ventilates past a tube still in the oesophagus: the cuffed neck tube at full efficiency, the cannula at half, and the saturation comes back within about two minutes. Is rescuing the patient the right answer here, when the guideline's own default is to pull the tube? | |
| The tube left in the mouth then stops the stomach filling but keeps counting against the learner until they take it out, and `oeso_out` only stops its clock then. Should cutting the neck count as dealing with the oesophageal tube, or is pulling it still required? | |
| Taking the device out, with a cuffed tube in the neck, now means taking the tube out of the mouth; nothing else can be fitted over the top of it, and the neck airway cannot be removed from that panel at all. Is that the right set of actions to leave a learner? | |

## 5k. Guideline editions refreshed (2026-12-28)

Two cases, two drugs and the echo module still pointed at superseded editions. No number in the engine and no score changed; what changed is the edition that the debrief, the drug panel and the echo window name, and, in the echo module, on which side of a limit an exact value falls. What was read, and what could not be, is in `docs/CLINICAL_REVIEW_NOTES.md`.

- **COPD** (`gold2024` -> `gold2027`): the GOLD 2027 report, released November 2026, now carries `copd_bronchodilator` and `copd_steroid`, ipratropium and prednisolone, and the COPD comment in `respiratory.js`. Its chapter on exacerbations was read on screen (pages 102-118), and both scored treatments are in it.
- **Hypertensive emergency** (`esc_htn2018` -> `esc_htn2024` on one criterion): the 2024 ESC guideline now carries the time to the IV drug, because its text on starting treatment at once was read. **Its section 10.1 and tables 32-33 could not be read** - the publisher's HTML copy stops inside section 7 and a direct request is answered with a bot check - so the ECG, the arterial line, the 20-25 % target and the 30 % floor still cite the 2018 document.
- **Asthma** (`gina2024` -> `gina2026`): the GINA 2026 report, released May 2026, now carries salbutamol, magnesium and the bronchospasm comment in `crises.js`. Its pages on acute asthma were read on screen (178-189). No case teaches asthma: bronchospasm comes with anaphylaxis, with the COPD exacerbation, or from the instructor.
- **Echo** (`rudski2010` -> `ase_rh2025`, `nagueh2016` -> `nagueh2025`): the ASE right-heart guideline of March 2025 now carries the limits of RV size and TAPSE, the RA pressure read from the IVC, and the scored report. The numbers are unchanged, but a value on the limit is now abnormal (RV basal 41 mm, TAPSE 17 mm) and a collapse of exactly 50 % counts. The ASE diastolic guideline of July 2025 is in the source list only: the app draws no Doppler.
- **Sepsis, the learner's texts** (`ssc2021` -> `ssc2026`): the key points of three infectiology cases and the source list named the 2021 edition although the criteria already cited 2026. The campaign's recommendations page was read again, not the full paper.
- **French texts:** 13 texts in 8 cases and 46 score lines were brought level with the English ones. In the difficult-airway and local-anaesthetic cases the French still taught the previous guideline.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| The case scores a MAP lowered by 20-25 % at one hour, a titratable IV drug (labetalol, urapidil or nitrate) within 15 minutes, and an arterial line. These come from the 2018 guideline and its 2019 position document; nobody here has read section 10.1 of the 2024 text. Do those three still match the 2024 guideline, and is the 20-25 % band the one you would teach? | |
| GOLD 2027 grades an exacerbation mild, moderate or severe by the Rome classification, prefers a nebuliser driven by air to one driven by oxygen, and gives high-flow nasal therapy first when the failure is hypoxaemic only. The case teaches none of the three. Should it? | |
| GOLD 2024 gave the 88-92 % oxygen target (page 108). The chapter has been rewritten since, and no saturation target was seen in the oxygen pages of GOLD 2026 or in the GOLD 2027 chapter, which ask for controlled oxygen. The case scores the band from the BTS oxygen guideline of 2017, and BTS plans a new one on this target for 2027. Is BTS the right authority for that band in a COPD exacerbation? | |
| GINA 2026 gives nebulised ipratropium 0.25 mg in asthma, magnesium 2 g over 20 minutes, and hydrocortisone 200 mg a day in divided doses. The app offers ipratropium 0.5 mg, shows magnesium running for 15 minutes out of arrest although the model receives the whole dose at the start, and gives hydrocortisone 200 mg at once, whatever they are given for. No score depends on these. Keep them? | |
| In a ventilated patient the app reads an IVC of 12 mm or less as an RA pressure of 10 mmHg or less, and nothing from a larger one (Jue 1992, 49 patients, abstract read). The ASE guideline of 2025 cites that same study but prints 21 mm on page 160, and its correction notice does not mention it. Is 12 mm the right number? (No echo case is ventilated; the line is in the reference values.) | |
| The 2025 guideline grades RV size and TAPSE as mildly, moderately or severely abnormal, and gives an RA pressure of 20 mmHg to an IVC above 25 mm that does not move and shows spontaneous contrast or colour reflux. The app asks only for normal or dilated, and for 3, 8 or 15 mmHg. Is that enough for a focused echo? | |
| Without a risk of multidrug resistance, the app takes marks off for a second Gram-negative agent; with that risk (the ESBL case) the senior plan adds amikacin to meropenem until the susceptibilities are known. Both rest on the 2021 sepsis guideline. The 2026 recommendations page says nothing on two Gram-negative agents. Keep both? | |
| The line-infection case takes the MRSA risk as high (hospital onset, central line, day 5 after bowel surgery) and teaches vancomycin until the antibiogram. The 2026 page lists colonisation, previous infection, long broad-spectrum treatment and a long stay where the organism is common as the risk factors, and the case mentions none of them. Is vancomycin first the right lesson here, or should the case say why the risk is high? | |

## 5l. Severe pneumonia brought to the 2025 guidelines (2026-12-29)

Reviewer: an infectious-diseases or respiratory physician. The pneumonia case (`inf_cap`) cited ATS/IDSA 2019 alone. Two guidelines have appeared since: the ATS update of 2025 (`ats_cap2025`, known here through its abstract and three other public texts, not read itself) and the French one by SPILF and SPLF (`dinh2025_cap`, read). **This time a score and a number on the screen did change.** What was read is in `docs/CLINICAL_REVIEW_NOTES.md`.

- **Severity.** The chart opens at 30 breaths a minute (it was 27, beside a text that said 30) and the X-ray shows two lobes (it was one). With the confusion, that makes the three minor criteria of severe CAP. The slope of the breathing rate is a design value; the time to clinical stability did not move.
- **Empirical regimen (`inf_empiric`, this case only).** A beta-lactam with a macrolide or with a respiratory fluoroquinolone scores in full: ceftriaxone plus levofloxacin used to lose marks as a second Gram-negative agent. Either half alone keeps 80 % of the criterion: a fluoroquinolone alone used to score in full. The beta-lactam must act on the pneumococcus (cefazolin and ceftazidime do not count). The criterion now cites `metlay2019`.
- **Duration (`inf_duration`).** The band is still 5 to 7 days. The lower limit now rests on ATS 2025, the upper one on SPILF/SPLF 2025.
- **Corticosteroid.** In the key points only: no order, no score.
- **Clinical stability.** Same limits, now credited to the 2007 IDSA/ATS guideline, which gives them.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| ATS 2025 suggests a systemic corticosteroid in severe CAP on low-quality evidence, SPILF/SPLF 2025 recommends hydrocortisone 200 mg a day within 24 h in critical care, and the European guideline of 2023 keeps it for shock. The case explains this and neither offers nor scores it. Should hydrocortisone be an order here, and should it count? | |
| A beta-lactam alone, or a fluoroquinolone alone, keeps 80 % of the criterion in severe CAP. Is that too mild? | |
| ATS/IDSA 2019 accepts a macrolide or a respiratory fluoroquinolone beside the beta-lactam; SPILF/SPLF 2025 wants the macrolide and keeps levofloxacin for allergy, and the European guideline of 2023 also suggests the macrolide. The app gives both full marks. Is that right for your learners? | |
| Once the antibiogram shows a pneumococcus and the Legionella antigen is negative, the case teaches to stop the macrolide at once, as SPILF/SPLF 2025 does. The European guideline of 2023 finds 3 to 5 days reasonable. Keep it? | |
| ATS/IDSA 2019 uses these minor criteria, with clinical judgement, to decide on a higher level of care, and he opens with an SpO2 of 88 % on air. The case is played on the ward, and neither oxygen nor a transfer is among its orders. Is that acceptable in a case about antibiotics, or should the text say where he is and that he is on oxygen? | |

## 5m. The ward patient at the bedside (2026-12-29)

Reviewer: an infectious-diseases physician or an intensivist. In the four infectiology cases the ward chart described a septic patient while everything at the bedside described a well one: the monitor read a heart rate of 72 and a pressure of 135/78 beside a chart saying 119 and 73/44, the figure in the bed breathed calmly, a blood gas came back with a normal lactate, and the debrief drew flat curves. The two clocks are still separate in the engine (the stay runs in hours, the bedside in seconds), but what the learner and the instructor see now reads the chart. No physiology changed: every session hash and every score is the same as before (checked over eight scripted runs).

- **The monitor, the body, the curves, the stethoscope and the teaching panel** show the chart's heart rate, pressure, breathing rate, saturation and temperature, and an end-tidal CO2 mapped from the host response (38 mmHg at rest to about 26 at the worst of it). That slope has no published source and is listed UNVERIFIED in `docs/VALIDATION.md`.
- **What the learner does at the bedside still shows on top of it**: fluid, bleeding, an arrest, an obstructed airway or oxygen through a mask move the displayed numbers away from the chart, clamped to what a body reaches. An arrest hands the display back to the physiology entirely.
- **A blood gas and a lactate taken at the bedside** now carry the chart's saturation, PaO2 and lactate.
- **The debrief** is drawn on the stay's own clock: hours since admission, from the observations recorded on the chart, with the orders marked at the hour they were given, and a table of the moments the guidelines put a clock on (cultures, first antibiotic, lactate, fluids, source control, stopping). A moment needs two consecutive rounds of the chart, which records every 4 h.
- **What the bedside adds during a stay is debriefed in minutes**: an arrest, an obstructed airway, bleeding or a fast rhythm started at the bedside is raised on the bedside clock and can be practised again, while the stay's own course stays in hours. A sample counts as the bedside's only if it is worse than the chart's own value at that moment, so a stay left alone is never raised twice.
- **The clinical scores** (NEWS2, qSOFA, CRB-65/CURB-65, GCS) count the chart's confusion as new confusion, so the severe pneumonia now reads CRB-65 4, NEWS2 14 and qSOFA 3 where it read 1, 0 and 0. The heart on the echo image beats at the chart's rate; its ejection fraction is still the resting body's.
- **The instructor's live console** shows the ward hour, the chart's values and the rhythm named from the chart's heart rate, so the instructor sees what the learner sees.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| End-tidal CO2 falls from 38 to about 26 mmHg across the host response, from the fast breathing alone. Is that range right for a septic ward patient breathing air, and should an acidosis move it further? | |
| The temperature, heart rate, pressure and breathing rate on the monitor are the chart's hourly observation, held between rounds rather than drifting. Is a monitor that does not move between rounds acceptable, or should it wander by a beat or two? | |
| A bedside change counts only beyond 3.5 % of the resting value (0.5 saturation points, 0.3 C). Is that band small enough that a treatment you would give on the ward still shows? | |
| The debrief raises a lactate above 2 mmol/L (the Sepsis-3 cut-off for septic shock) lasting two rounds as a moment to discuss. Is that the right trigger for a ward stay? | |
| A blood gas at the bedside now reports the chart's lactate (3.9 in the ESBL case) and its saturation, but the pH, the bicarbonate and the PaCO2 are still the resting body's (7.39, 24, 40). The ward course models no acid-base, and deriving one would be an unsourced model, so the gas is internally inconsistent: a raised anion gap beside a normal pH. Should the stay carry a bicarbonate and a PaCO2 of its own, or should a blood gas be removed from the bedside of a ward case? | |
| A bedside renal panel now reports the chart's creatinine, which is what the antibiotic doses are calculated from, but the urea stays the resting body's 5.0 mmol/L. Is that acceptable, or should the urea follow? | |

## 5n. Citations checked against PubMed (2026-12-29)

Reviewer: any of the above. Every journal citation in `src/engine/references.js` was resolved against PubMed by author, journal, year, volume and first page. 143 of them now carry a `pmid`, so each one opens at `https://pubmed.ncbi.nlm.nih.gov/<pmid>/`; `docs/REFERENCES.md` links them. All 140 that PubMed indexes matched, so no citation in the registry is invented or misattributed as a reference. A PubMed id says the citation is real and written down correctly, not that the number quoted beside it was read: that is still what the status column says.

Five entries whose abstracts were then read moved out of UNVERIFIED (now 5, from 10): the RASS range, the sleep haemodynamics, the droperidol sedation time, the Cockcroft-Gault female factor, and the sleep ventilation figures. One claim was wrong and has been removed: the registry credited Douglas 1982 with "PaCO2 a few mmHg higher than awake", but that paper measured respiratory volumes and timing and reports no arterial CO2 at all. No physiological constant moved; only what is claimed about its source.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Natural sleep raises the apnoeic CO2 threshold by 4.5 mmHg in the engine (a design value). The measured rises are smaller: 1.4 +/- 2.4 Torr in REM hypoxaemic episodes and 2.8 +/- 2.1 Torr during 90 s of voluntary hypoventilation in normal subjects (REF catterall1985, in chronic bronchitis and emphysema rather than normal sleep). Should 4.5 come down, and to what? | |
| Cockcroft-Gault is implemented as (140 - age) x weight x 0.85 (women) / (72 x creatinine mg/dL), and the ward cases dose antibiotics from it. The abstract confirms the 15%-less-in-females factor and that age and weight belong in the formula, but prints the formula itself only as "see article". Is the implemented form correct as written? | |

## 5o. Numbers checked against the abstracts (2026-12-29)

Reviewer: any of the above. The citations whose quoted figures could be checked were read in their PubMed abstracts and the registry now carries the measured values. Two claims were wrong and are corrected in the text, and two design values they were propping up need a ruling.

Corrected: the succinylcholine entry said "ED95 about 0.3 mg/kg" and claimed a 90% twitch recovery at about 10 minutes. Naguib 2003 reports neither: the dose giving acceptable intubating conditions at 60 s is 0.24 mg/kg in 90% of patients and **0.56 mg/kg in 95%**, and the paper measures intubating conditions, not block depth or recovery. The coagulation entry said enzyme activity falls about 10% per degree C below 37 C. Wolberg 2004 found the opposite between 33 and 37 C: enzyme activity and platelet activation were **not** significantly reduced, while platelet aggregation and adhesion were, so the bleeding at mildly low temperatures is a platelet adhesion defect; both fall only below 33 C.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| `triadFactor` in `coag.js` cuts in-vivo clotting by 10% per degree C below 37, so a patient at 33 C clots at 60% of normal. The paper behind it found no significant enzyme loss at 33 C, only a platelet adhesion defect. Is a 40% loss of haemostasis at 33 C about right for teaching, and should the model separate the platelet defect from the enzyme one? | |
| The same function halves clotting at pH 7.2. Meng 2003 measured pH 7.4 to 7.0, where factor VIIa lost over 90% of its activity and VIIa with tissue factor over 60%. Is halving at 7.2 a fair interpolation? | |

## 5p. The anaesthetised lung is stiffer than the measured source (2026-12-29)

Reviewer: an anaesthetist or an intensivist. `mechanics.js` starts a sedated, paralysed adult at a total respiratory compliance of 42 mL/cmH2O at 70 kg predicted body weight, and halves it towards 23 mL/cmH2O by BMI 50. That figure used to be credited to a 1990 forced-oscillation study, but the elastance it quoted is not in that paper: the study reports an effective elastance of 34.8 to 44.2 cmH2O/L measured by oscillation, and its real contribution here is the airway resistance of about 2 cmH2O.s/L, which the engine uses correctly.

The only measured compliance in this registry is Pelosi 1996 (REF pelosi1996, abstract read), in sedated paralysed patients after abdominal surgery: lung 106.6 and chest wall 190.7 mL/cmH2O in normal subjects, which in series is about 68 mL/cmH2O, and lung 55.3 with chest wall 112.4 in the morbidly obese, about 37. So the engine's healthy baseline is nearer this paper's obese patients than its normal ones, and its obese end is stiffer again than anything measured there.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Should a healthy anaesthetised, paralysed adult in this simulator start at 42 mL/cmH2O, or nearer the 68 mL/cmH2O that Pelosi measured? A stiffer lung raises every airway pressure the learner sees and makes the ventilator look worse than it should. | |
| At BMI 50 the engine reaches about 23 mL/cmH2O, against the 37 mL/cmH2O Pelosi measured in morbidly obese patients. Is the obesity penalty too steep, or is it standing in for atelectasis and position as well? | |

## 5q. The 25 unread papers, opened (2027-01-01)

Section 5q was a worklist: 25 places where an engine constant cited a paper whose relevant number lives in the full text rather than the abstract, or whose paper PubMed indexes without an abstract at all. Those 25 papers were then chased, one by one, through every route open to this project: PubMed Central, institutional repositories, and the societies that wrote the guidelines.

**Eight were read and are no longer SECONDARY. Seventeen could not be opened from here at all**, almost always because the publisher refuses automated access. That is a standing limit of this project, not a thing a reviewer can fix by reading more carefully, so it is written down here rather than left as a to-do.

Reading the eight turned up **four wrong attributions**, all of them corrected in `references.js` and in the code comments, and none of them changing a single engine number.

| Registry id | Cited at | Outcome |
|---|---|---|
| `drew2010` | cpr.js:137, cpr.js:173 | **READ** — author manuscript, PMC3056123. QTc above 500 ms confirmed, with a 2- to 3-fold risk and no certain threshold; action at 500 ms or a 60 ms rise from baseline; magnesium 2 g IV first line, repeatable. **Two claims corrected**: the statement never says magnesium works *without shortening the QT* (it says the mechanism is unknown), and potassium 4.5-5 mmol/L only *may be considered*, with little evidence (Class IIb, LOE C), rather than being a level to keep. It gives no proportion of runs that stop on their own and no run duration, so the torsades rates in `cpr.js` are design values |
| `ers2021_special` | drugs.js:136, electrolytes.js:9 | **READ** — in the authorised German edition of the same guideline, PMC8190767, the English being paywalled. Severe hyperkalaemia at 6.5 mmol/L confirmed; calcium chloride 10 %, 10 mL over 2-5 min; insulin 10 U with 25 g glucose over 15-30 min, onset 15-30 min, maximum 30-60 min, lasting 4-6 h; salbutamol 10-20 mg nebulised; bicarbonate only in arrest. Adult IM adrenaline 0.5 mg repeated after about 5 min |
| `esett2019` | drugs.js:139 | **READ** — PMC7098487. Levetiracetam 60 mg/kg, maximum 4500 mg, over 10 min: exactly what the engine gives |
| `harel2016` | electrolytes.js:22, electrolytes.js:24 | **READ** — PMC4857926. The five bolus studies fell 0.53-1.0 mmol/L at 60 min, nadir at 45-60 min, back towards baseline by 3-6 h. No potassium was sampled before 30 min, so the engine onset is bounded by the ERC figures rather than by this paper |
| `rochwerg2017_niv` | patient.js:835 | **READ** — in the PDF the American Thoracic Society hosts. pH 7.35 confirmed as a strong recommendation on high-certainty evidence; either CPAP or bilevel for cardiogenic pulmonary oedema; **no recommendation at all** for de novo hypoxaemic failure. The words *shunt* and *recruitment* do not occur in it, so the half-reopening in `patient.js` rests on nothing published |
| `rossaint2023` | coag.js:47 | **READ** — PMC9977110, through Recommendation 39. Fibrinogen 1.5 g/L, platelets 50 (100 in head injury), PT/aPTT 1.5 x normal and tranexamic acid all confirmed. **Two claims corrected**: ionised calcium is to be kept in the *normal range* of 1.1-1.3 mmol/L, with 0.9 the level below which to correct promptly, not a target; and the guideline gives **no percentage of clotting-factor activity** at which haemostasis fails, so the 40 % and the 75 x10^9/L platelet figure in `coag.js` are this simulator's own |
| `rybak2020` | infection.js:178 | **READ** — in the guideline's own executive summary, PMC7358040. AUC 400-600 mg.h/L at an assumed MIC of 1 mg/L; loading 20-35 mg/kg of actual body weight capped at 3000 mg, 20-25 mg/kg in obesity. All three match, though the guideline makes the loading dose conditional on a critically ill patient |
| `esc_acs2023` | labs.js:13 | **PARTLY READ** — the 10-minute ECG and the 0/1 h and 0/2 h troponin pathways confirmed in the journal full text, which is what `labs.js` cites it for. The aspirin and heparin doses sit in sections the fetch never reached |

### The seventeen that stayed shut

Every one of these was tried on 2027-01-01 and is recorded here so nobody spends the afternoon again.

| Registry id | Where it lives | What happened |
|---|---|---|
| `surawicz2009` | Circulation / JACC 2009 | ahajournals, sciencedirect, jacc and the PDF the Heart Rhythm Society hosts all refuse automated access |
| `thygesen2018` | Eur Heart J / Circulation 2018 | every publisher refuses; the Imperial College repository PDF link answers 405, the Sapienza copy 403, and the Revista Española PDF served a one-page cover only |
| `esc_hf2021` | Eur Heart J 2021 | the ESC guideline page now serves the 2026 heart-failure guideline and no longer links the 2021 one at all |
| `neal2018` | Reg Anesth Pain Med 2018 | rapm.bmj.com refuses automated access |
| `parke2011` | Respir Care 2011 | the journal changed publisher and every rc.rcjournal.com address now redirects to a journal home page |
| `scheingraber1999`, `larach1994`, `fink1955` | Anesthesiology 1999 / 1994 / 1955 | pubs.asahq.org redirects to a journals.lww.com home page, and the DOIs resolve to article numbers that do not match |
| `hocking2004` | Br J Anaesth 2004 | academic.oup.com refuses automated access |
| `adrogue2000`, `katz1973`, `mcgee2003` | N Engl J Med 2000 / 1973 / 2003 | no free copy found |
| `adrogue1981` | Am J Med 1981 | no free copy found |
| `lee1975` | Anesth Analg 1975 | no free copy found |
| `simons2001` | J Allergy Clin Immunol 2001 | no free copy found |
| `sorbini1968` | Respiration 1968 | no free copy found |
| `albert1967` | Ann Intern Med 1967 | no free copy found |

These seventeen are the only remaining gap in the evidence base, and closing them needs a library card rather than another afternoon of searching. They stay SECONDARY. None is known to be wrong; each is simply unchecked.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Does anyone on this project have institutional access to Anesthesiology, the New England Journal of Medicine, the European Heart Journal or the British Journal of Anaesthesia? Eleven of the seventeen would fall to a single afternoon with a university login, and the list above says exactly which page to open. | |
| The ESC guideline pages state that ESC guideline content may not be used in software tools or generative-AI models, or transformed into them, without a formal licence agreement. This project paraphrases figures from four ESC documents in `references.js` and cites them in code comments. Whether ordinary citation of published figures falls inside that sentence is a question for someone qualified to answer it, not for this file. | |

## 5r. The ten correction notices, chased (2027-01-01)

Ten of the papers the engine cites carry a published correction, and the registry recorded every one of them as unread. They were chased on 2027-01-01. **None of the ten could be read**, and the reason is worth stating precisely, because "unread" reads like negligence and this is not that.

What PubMed holds for a correction notice is a bibliographic stub: title, journal, volume, page, DOI, sometimes the authors. It holds no abstract for any of the ten, because a correction notice has no abstract. None of the ten has a copy in PubMed Central: the identifier converter answers "Identifier not found in PMC" for every one of them that has a PMID at all. So the only copy of every notice sits on its publisher's page, and those refuse automated reading - Springer redirected twice to a sign-in, CORE answered 403, the Cologne repository timed out, and the publishers behind the other eight (the AHA, Elsevier, Oxford, Wolters Kluwer, the NEJM) had already refused this project during 5q.

One thing the chase did settle: the citations. PubMed's own `CommentsCorrections` field was fetched for all ten cited papers, and every correction citation printed in `references.js` matches it. Four of the ten notices - the 1996, 2010 and 2013 ones - are linked from the paper's record but have no separate PubMed entry of their own, so for those there is not even a stub to read.

| Reference | The notice | In PubMed | What the app leans on the paper for | Exposure if the notice moved a figure |
|---|---|---|---|---|
| `drew2010` | Circulation 2010;122(8):e440 | linked only | the whole torsade module: the QTc risk curve, the magnesium effect, three scored criteria | **highest of the ten** |
| `ers2021_special` | Resuscitation 2021;167:91-92 (PubMed 34479028) | stub, no abstract | the hyperkalaemia doses and the 6.5 mmol/L emergency threshold | **high**, and the figures were read in the authorised German edition, which went to press before this corrigendum |
| `ssc2026` | Intensive Care Med 2026;52:1411-1413 (PubMed 42084789) | stub, no abstract | most of the sepsis criteria (cultures, the first dose, 30 mL/kg, de-escalation) | **high**; Springer calls it a Publisher Correction, its term for a production error, but the notice itself is behind the sign-in, so that is a label and not a reading |
| `dinh2025_cap` | Infect Dis Now 2025;55(3):105060 (PubMed 40203773) | stub, no abstract | the severe-CAP regimen and the 3/5/7-day durations | moderate |
| `esc_htn2018` | Eur Heart J Cardiovasc Pharmacother 2019;5(1):46 (PubMed 30339228) | stub, no abstract | four criteria of the hypertensive emergency case: arterial line, MAP down 20-25 % at one hour, never more than 30 % down | moderate |
| `esc_acs2023` | Eur Heart J 2024;45(13):1145 (PubMed 38383069) | stub, no abstract | aspirin as a drug entry, the 10-minute ECG, the troponin turnaround | moderate |
| `villanueva2013` | N Engl J Med 2013;368(24):2341 | linked only | the restrictive transfusion criterion of the variceal case (Hb 7-8, never above 9.5) | low: the 7 g/dL threshold is the trial's headline and Baveno VIII, which the app cites beside it, carries the same figure |
| `sgarbossa1996` | N Engl J Med 1996;334(14):931 | linked only | the direction of the ST shift drawn in V1-V3 under left bundle branch block (`clinical.js`), plus the three criteria recorded in the registry | low: the criteria here come from the abstract, which PubMed still serves |
| `farmery1996` | Br J Anaesth 1996;76(6):890 | linked only | one back-fit comment on lung volumes; the desaturation times themselves are design values calibrated to published bands | low |
| `gan2020` | Anesth Analg 2020;131(5):e241 (PubMed 33094991) | stub, no abstract | **nothing any longer**: the PONV doses now come from `gan2026`, and only a test header still names the 2020 edition | none left |

Nothing here is evidence that any of the ten notices is substantive. Equally, nothing here is evidence that it is not: an unread correction is unread, and the exposure column says what would be at stake, not what is.

**Found while chasing the Drew notice.** Two comments still carried the claim that 5q had already corrected in the registry - that intravenous magnesium suppresses torsade *without shortening the QT*. The statement says only that the mechanism is unknown. `crises.js` said it outright and `dock-hint.js` said the guideline tells you to *keep* potassium at 4.5-5, when the statement offers that as "may be considered", Class IIb, level C. Both comments were corrected on 2027-01-01. No engine number changed.

**Decided 2027-01-02, by the project owner: the ten keep their VERIFIED status.** That status records that the figure the engine uses was checked against the text that was read, and that check still stands. An unread correction does not undo it; it means the check may one day need repeating. Demoting the ten would assert something the evidence above does not support, and would blur the one distinction the three statuses exist to draw - between a figure read at its source and a figure taken on trust. What an unreadable notice calls for is the record, not a lower status: each of the ten entries in `references.js` now names its notice, says it was sought, and says where the chase stopped. A reviewer who disagrees can overturn this.

| Question for the reviewer | Accept / Change / Remove |
|---|---|
| Four of them (torsade, hyperkalaemia, sepsis, severe pneumonia) sit under figures the app actually teaches. If one library afternoon is available, those four notices are the four to open, and the table above gives the exact page of each. | |

## 6. Beyond the items above

- **Scenarios**: review the clinical story, the scripted events and the scoring criteria of the eight scenarios in `scenarios.js` (STEMI to VF, witnessed VF, opioid overdose to hypoxic PEA, rapid-sequence induction at BMI 45, haemorrhage, tension pneumothorax, can't intubate can't oxygenate, endobronchial tube with secretions), and the tube-depth and secretion model in `ett.js`. Weights and time thresholds are educational choices and have not been tested against learner outcomes.
- **Wording**: check the on-screen drug names, units and debrief texts in English and French.
- **Release gate**: after Change or Remove decisions are applied, `npm run verify` must pass, and a new hash must be recorded.
