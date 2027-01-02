// The Drugs section: which drugs it offers, in which group, and the dose each one starts from. Data only, so the panel (ui.js),
// the words for an infusion (event-text.js) and the tests read the same table.
import { CALCIUM } from '../engine/drugs.js';

/** dose table: perKg x basis weight. basis: lbm | ibw | tbw | fixed. inf: infusion units shown to the user and conversion to engine units/min. */
export const DRUG_UI = [
  { g: 'g_hypnotics', items: [
    { k: 'propofol', per: 2.0, basis: 'lbm', step: 10, inf: { unit: 'mg/kg/h', def: 6, step: 0.5, toEngine: (v, b) => v * b.weightKg / 60 } },
    { k: 'etomidate', per: 0.3, basis: 'lbm', step: 1 },
    { k: 'ketamine', per: 1.5, basis: 'lbm', step: 5 },
    { k: 'midazolam', per: 0.03, basis: 'tbw', step: 0.5 },
    { k: 'dexmedetomidine', per: 0.5, basis: 'tbw', step: 5, inf: { unit: 'mcg/kg/h', def: 0.5, step: 0.1, toEngine: (v, b) => v * b.weightKg / 60 } },
  ] },
  { g: 'g_opioids', items: [
    { k: 'fentanyl', per: 1.0, basis: 'lbm', step: 25 },
    { k: 'remifentanil', per: 0.5, basis: 'lbm', step: 10, inf: { unit: 'mcg/kg/min', def: 0.15, step: 0.01, toEngine: (v, b) => v * b.lbm } },
    { k: 'naloxone', fixed: 400, step: 100 },
    { k: 'flumazenil', fixed: 200, step: 100 },
  ] },
  { g: 'g_nmb', items: [
    { k: 'rocuronium', per: 1.2, basis: 'ibw', step: 5 },
    { k: 'succinylcholine', per: 1.5, basis: 'tbw', step: 10 },
    { k: 'sugammadex', per: 4, basis: 'tbw', step: 10 },
    { k: 'neostigmine', per: 50, basis: 'tbw', step: 500 },
  ] },
  { g: 'g_vaso', items: [
    { k: 'epinephrine', fixed: 1000, step: 100, inf: { unit: 'mcg/kg/min', def: 0.05, step: 0.01, toEngine: (v, b) => v * b.weightKg } },
    { k: 'norepinephrine', fixed: 10, step: 5, inf: { unit: 'mcg/kg/min', def: 0.1, step: 0.01, toEngine: (v, b) => v * b.weightKg } },
    { k: 'phenylephrine', fixed: 100, step: 25, inf: { unit: 'mcg/kg/min', def: 0.5, step: 0.1, toEngine: (v, b) => v * b.weightKg } },
    { k: 'vasopressin', fixed: 40, step: 1, warn: true },
    { k: 'atropine', fixed: 1000, step: 100 },
    { k: 'nitroglycerin', fixed: 400, step: 100, inf: { unit: 'mcg/min', def: 10, step: 5, toEngine: (v) => v } },
  ] },
  { g: 'g_acls', items: [
    { k: 'amiodarone', fixed: 300, step: 150 },
    { k: 'lidocaine', per: 1.0, basis: 'tbw', step: 10 },
    { k: 'adenosine', fixed: 6, step: 6 },
    { k: 'calciumChloride', fixed: CALCIUM.calciumChloride.presetMmol, step: CALCIUM.calciumChloride.stepMmol, ca: CALCIUM.calciumChloride },     // mmol of elemental calcium; values set in drugs.js
    { k: 'calciumGluconate', fixed: CALCIUM.calciumGluconate.presetMmol, step: CALCIUM.calciumGluconate.stepMmol, ca: CALCIUM.calciumGluconate },
  ] },
  { g: 'g_crisis', items: [
    { k: 'epinephrine', route: 'im', fixed: 500, step: 100, label: 'IM' },
    { k: 'ephedrine', fixed: 10, step: 5 },
    { k: 'dobutamine', fixed: 250, step: 50, inf: { unit: 'mcg/kg/min', def: 5, step: 0.5, toEngine: (v, b) => v * b.weightKg } },
    { k: 'magnesium', fixed: 2, step: 0.5 },
    { k: 'dantrolene', per: 2.5, basis: 'tbw', step: 20 },
    { k: 'lipid', per: 1.5, basis: 'tbw', step: 10, max: 100, inf: { unit: 'mL/kg/min', def: 0.25, step: 0.05, toEngine: (v, b) => v * b.weightKg } },
    { k: 'hydrocortisone', fixed: 200, step: 50 },
  ] },
  { g: 'g_resp', items: [
    { k: 'salbutamol', fixed: 5, step: 2.5 },
    { k: 'terlipressin', fixed: 2, step: 1 },
    { k: 'ceftriaxone', fixed: 1000, step: 1000 },
    { k: 'ipratropium', fixed: 0.5, step: 0.25 },
    { k: 'prednisolone', fixed: 40, step: 10 },
  ] },
  { g: 'g_pacu', items: [
    { k: 'ondansetron', fixed: 4, step: 1 },
    { k: 'droperidol', fixed: 1.25, step: 0.625 },
    { k: 'dexamethasone', fixed: 8, step: 4 },
    { k: 'pethidine', fixed: 25, step: 12.5 },
  ] },
  { g: 'g_neuro', items: [
    { k: 'midazolam', route: 'im', fixed: 10, step: 2.5, label: 'IM' },
    { k: 'lorazepam', fixed: 4, step: 1 },
    { k: 'diazepam', fixed: 10, step: 2.5 },
    { k: 'levetiracetam', per: 60, basis: 'tbw', step: 250, max: 4500 },   // ESETT: 60 mg/kg, at most 4.5 g
  ] },
  { g: 'g_cardio', items: [
    { k: 'isoprenaline', fixed: 20, step: 10, inf: { unit: 'mcg/min', def: 5, step: 1, toEngine: (v) => v } },
    { k: 'esmolol', per: 0.5, basis: 'tbw', step: 5 },
    { k: 'metoprolol', fixed: 5, step: 2.5 },
    { k: 'labetalol', fixed: 20, step: 5 },
    { k: 'urapidil', fixed: 25, step: 5 },
    { k: 'aspirin', fixed: 250, step: 50 },
    { k: 'heparin', per: 70, basis: 'tbw', step: 500 },
    { k: 'morphine', fixed: 5, step: 1 },
  ] },
  { g: 'g_metab', items: [
    { k: 'glucose', fixed: 20, step: 5, inf: { unit: 'mL/h G10 %', def: 125, step: 25, toEngine: (v) => v * 0.1 / 60 } },
    { k: 'insulin', fixed: 10, step: 2, inf: { unit: 'U/kg/h', def: 0.1, step: 0.05, toEngine: (v, b) => v * b.weightKg / 60 } },
    { k: 'potassiumChloride', fixed: 10, step: 10 },
    { k: 'glucagon', route: 'im', fixed: 1, step: 0.5, label: 'IM' },
    { k: 'furosemide', fixed: 40, step: 10 },
    { k: 'tranexamicAcid', fixed: 1000, step: 500 },
  ] },
  { g: 'g_regional', items: [
    { k: 'bupivacaine', route: 'regional', per: 1.5, basis: 'tbw', step: 10, label: 'block' },
  ] },
];
