# Clinical review - notes for reviewers

Status: **input for the reviewers, not a sign-off.** Written with AI assistance on 2026-11-16. The sign-off table in section 4 of CLINICAL_REVIEW.md is untouched and the dossier stays open until a named clinician completes it. The engine code was not read.

## Guideline points checked on the web (2026-11-16)

- **Item 21:** ERC 2025 and AHA 2025 differ on when the first adrenaline is given in shockable rhythms, so an ERC profile is needed or the scoring must say it is AHA-only.
- **Item 27:** the `das2015` reference is superseded by the DAS 2025 guidelines (Br J Anaesth 2026;136:283-307). Re-read the `cico` scenario against them.
- **INF-1 / INF-2:** EUCAST breakpoints v16.1 are current until 31 December 2026, and the dosage table is a separate v16.0 document. Record the table version next to the engine hash.

## Arithmetic on the dossier's own formulas

- **Item 12:** the Nadler-to-Lemmens blend gives women a step of about 9-10 % in blood volume across BMI 28-32, while men stay within 1 %. Lemmens' rule has no sex term; Nadler's has.
- **Item 9:** "1 g of calcium chloride" means different amounts of calcium depending on the salt form, so the engine should compute in mmol of elemental calcium.
- **Item 23:** the untreated-PEA hazard of 0.03 per minute compounds to about 45 % return of circulation at 20 minutes, before readiness scaling.

## Engineering follow-up (2026-11-16)

Two of the points above were engineering problems and have been changed in the code. The clinical values are still for the reviewers.

- **Item 12 (done):** the blend is now a smooth hand-over from Nadler (BMI 27) to Lemmens (BMI 45), `bloodVolumeBlend` in `src/engine/anthropometrics.js`. Blood volume per kg no longer rises with weight and the slope has no kinks (unit test in `tests/anthropometrics.test.js`). Values moved by up to 8 % (women around BMI 32). Still open: the window, and whether the obesity rule should stay sex-neutral.
- **Item 9 (done):** calcium is carried as mmol of elemental calcium in the engine, the event log and the UI for both salts. The strengths and default doses are set in one place, `CALCIUM` in `src/engine/drugs.js`, and keep the earlier behaviour (chloride 0.68 mmol/mL, 6.8 mmol; gluconate 0.22 mmol/mL, 6.6 mmol). A bolus above 30 mmol is rejected as a unit error. Still open: which strength and default dose to use.
- **Items 21, 23, 27, INF-1 / INF-2:** not changed.

## Guideline updates applied (2026-12-24)

- **Local anaesthetic toxicity.** ERC Guidelines 2025 Special Circumstances (Resuscitation 2025;215:110753) were read from the guideline PDF: a lower adrenaline dose (<= 1 mcg/kg instead of a 1 mg IV bolus), lipid emulsion 20 % 1.5 mL/kg over 1 min then 0.25 mL/kg/min, 12 mL/kg cumulative maximum, the infusion rate doubled and up to two further boluses at 5 min intervals until ROSC. Registered as `erc2025_spec`. The app said the right thing in its teaching text but never scored the adrenaline dose; it now does (`last_adrenaline`). The French name of the lipid criterion said "3 min" where the English said 1 min: corrected.
- **Sepsis.** The Surviving Sepsis Campaign 2026 adult guideline (fifth revision, 129 statements) replaces `ssc2021` as `ssc2026` on the six infectiology criteria and on the fluid volume. Only the guideline's own recommendations page was read, not the full paper. The recommendations the criteria rest on (cultures before antimicrobials, 1 h / 3 h to the first dose, lactate, de-escalation, shorter courses, >= 30 mL/kg in 3 h) are unchanged; the weight basis is new, and the engine now uses adjusted body weight above BMI 30.
- **Found while making the change:** the senior hint that fills the adrenaline dose in a toxicity arrest rounded the weight to the nearest 10 kg, so it filled 60 mcg for the 55 kg patient of the case, 1.09 mcg/kg, which its own new criterion would have marked down. It now rounds down (50 mcg), and a test checks that following the hint scores full marks at 35, 55, 70, 100 and 250 kg.
- **Not modelled from the 2026 sepsis guideline:** capillary refill as an adjunct, prolonged beta-lactam infusion after a loading dose, peripheral vasopressors before central access, MAP 60-65 from age 65, HFNC below P/F 200.
- **Difficult airway, item 27 closed.** The DAS 2025 algorithms were read from the five figures the society publishes (das.uk.com), since the BJA full text, the ScienceDirect page and the open-access PDF all refuse automated reading (403). Registered as `das2025`: Plan A tracheal intubation with a videolaryngoscope, maximum 3+1 attempts, adequate neuromuscular blockade, time awareness, a two-point check of waveform capnography and visual confirmation; Plan B a second-generation supraglottic airway, at most three attempts; Plan C one final facemask attempt with adjuncts, two people and adequate depth, then declare cannot intubate cannot oxygenate; Plan D scalpel size 10, bougie, 6.0 mm tube, maximal neck extension, full neuromuscular blockade, suction, and if it fails a smaller tube, a longer incision or another operator. The figures do not say whether the skin incision is vertical in every case; the BJA editorial (PMID 41339170) describes a standardised vertical incision, so the app still teaches vertical only when the landmarks are impalpable and the question is left for the reviewers.
- **What changed in the app for it:** an intubation attempt now carries the laryngoscope used (`scope`), a videolaryngoscope leaves 60 % of the first-attempt failures (a design value between DEVICE 2023, which halved them, and the 2025 meta-analysis), both airway cases score `vl_first`, the guided intubation teaches the videolaryngoscope, and the crisis card is the 2025 A-B-C-D. The scenario ceiling is unchanged, so the CICO case is still impossible to intubate.
- **Variceal bleeding.** Baveno VIII (J Hepatol 2026, doi 10.1016/j.jhep.2026.07.030) replaces `baveno7` as `baveno8` on the five criteria of the case. **The full text has not been read:** the publisher and the three university copies (Milan, Padua, Florence) refuse automated reading. What was read is the abstract and the wording of the bleeding statements as passages returned by a search engine, partly from the accepted pre-proof, so the entry stays SECONDARY and the statements should be checked against the published PDF. Unchanged and still scored: a vasoactive drug as soon as possible, antibiotics at presentation, Hb 7-8 g/dL, endoscopy within 12 h (as soon as possible if unstable), no tranexamic acid. New in the teaching text: the length of, and need for, antibiotics depend on the patient (Child-Pugh A may need less or none). The drug doses keep `baveno7`, since those passages give none.
- **Not modelled from Baveno VIII:** erythromycin 250 mg IV 30-90 min before endoscopy (weak recommendation, no QT prolongation), pre-emptive TIPS within 72 h, salvage TIPS, the separate pathway for cardiofundal varices, and platelets or fibrinogen when bleeding is not controlled.
- **Still superseded in the registry, not yet re-read:** `esc_hf2021` (ESC 2026 heart failure), `esc_htn2018`, `gold2024`. The full text of the DAS 2025 and Baveno VIII papers has not been seen.

## Not covered

All other items (drug models, doses, timings, physiological targets, scenarios) are left for the clinical reviewers. No values are proposed here.
