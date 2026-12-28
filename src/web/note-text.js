// The words the log shows for a note. Notes belong to the recorded case (the replay and the score read them), so their text
// never changes: this only says them in words, in the learner's language. Pure (no DOM), so it runs under node --test.
//   - the guided procedures' notes ("guide <procedure>: <step> (skipped) [hands-on: ...]"), the level, the senior's hints;
//   - the engine's own notes, written in English: their French is here, and tests/note-text.test.js reads the engine's
//     sources to check that none is missing.

const pick = (o, fr) => (o ? (fr ? o.fr : o.en) ?? o.en : '');
const SIDE = { R: 'droite', L: 'gauche' }, TECH = { scalpel_bougie: 'bistouri-bougie', cannula: 'canule' }, APPROACH = { palpate: 'transversale', vertical: 'verticale' };
/** Engine notes in French: [pattern over the whole note, words]. */
const FR = [
  [/^SVT converted by a vagal manoeuvre$/, () => 'TSV réduite par une manœuvre vagale'],
  [/^active haemorrhage (\d+) mL\/min$/, (v) => `hémorragie active ${v} mL/min`],
  [/^arrest: torsades de pointes$/, () => 'arrêt : torsades de pointes'], [/^arrest: hyperkalaemia$/, () => 'arrêt : hyperkaliémie'],
  [/^arrest: PEA from (\w+)$/, (v) => `arrêt : activité électrique sans pouls (${CAUSE[v] || v})`], [/^arrest: (\w+)$/, (v) => `arrêt : ${CAUSE[v] || v}`],
  [/^arterial line in place$/, () => 'cathéter artériel en place'], [/^arterial line: failed attempt$/, () => 'cathéter artériel : tentative échouée'],
  [/^aspiration of gastric content$/, () => 'inhalation de liquide gastrique'], [/^vomiting$/, () => 'vomissement'],
  [/^cannula in the trachea \(narrow bore: low ventilation efficiency\)$/, () => 'canule dans la trachée (petit calibre : ventilation peu efficace)'],
  [/^surgical airway: cuffed tube in the trachea$/, () => 'voie aérienne chirurgicale : sonde à ballonnet dans la trachée'],
  [/^cricothyroid membrane marked by ultrasound$/, () => "membrane cricothyroïdienne repérée à l'échographie"],
  [/^front-of-neck access failed \((\w+), (\w+)\): false passage or membrane not found$/, (a, b) => `abord cervical antérieur échoué (${TECH[a] || a}, incision ${APPROACH[b] || b}) : fausse route ou membrane non trouvée`],
  [/^front-of-neck access started \((\w+), (\w+)\)$/, (a, b) => `abord cervical antérieur commencé (${TECH[a] || a}, incision ${APPROACH[b] || b})`],
  [/^collapse - ventricular fibrillation$/, () => 'effondrement : fibrillation ventriculaire'], [/^ventricular fibrillation$/, () => 'fibrillation ventriculaire'],
  [/^complication: pneumothorax$/, () => 'complication : pneumothorax'], [/^haemorrhage source controlled$/, () => 'source du saignement contrôlée'], [/^varices banded: bleeding controlled$/, () => 'varices ligaturées : saignement contrôlé'],
  [/^induction$/, () => 'induction'], [/^reperfusion$/, () => 'reperfusion'], [/^nasogastric tube$/, () => 'sonde nasogastrique'], [/^intraosseous access$/, () => 'voie intra-osseuse'],
  [/^intubation attempted on a patient who is not paralysed\/unconscious$/, () => 'intubation tentée chez un patient non curarisé ou conscient'],
  [/^intubated with a (videolaryngoscope|direct laryngoscope), tube at ([\d.]+) cm$/, (a, cm) => `intubé au ${SCOPE[a]}, sonde à ${cm} cm`], [/^intubation attempt failed \((videolaryngoscope|direct laryngoscope)\)$/, (a) => `tentative d'intubation échouée (${SCOPE[a]})`],
  [/^seizure \(hyponatraemia\)$/, () => 'convulsions (hyponatrémie)'], [/^seizure recurred$/, () => 'reprise des convulsions'], [/^seizure stopped$/, () => 'arrêt des convulsions'], [/^torsades stopped on its own$/, () => 'torsades arrêtées spontanément'],
  [/^central line \((\w+)\) in place$/, (v) => `voie centrale (${CVC[v] || v}) en place`],
  [/^chest drain started \((R|L), (\d+) Fr\)$/, (s, fr) => `drain thoracique commencé (côté ${s === 'R' ? 'droit' : 'gauche'}, ${fr} Fr)`],
  [/^chest drain (\d+) Fr (R|L): (.+)$/, (fr, s, r) => `drain thoracique ${fr} Fr ${s === 'R' ? 'droit' : 'gauche'} : ${DRAIN[r] || r}`],
  [/^needle decompression$/, () => "exsufflation à l'aiguille"], [/^needle decompression (R|L) (\w+) (\d+) mm: (.+)$/, (s, site, mm, r) => `exsufflation à l'aiguille, ${SITE[site] || site} ${SIDE[s]}, ${mm} mm : ${NEEDLE[r] || r}`],
  [/^regurgitation and aspiration: the stomach has been inflated by ventilation into the oesophagus$/, () => "régurgitation et inhalation : l'estomac a été gonflé par la ventilation dans l'œsophage"],
  [/^bronchoscopy through the tube: a collapsed lumen, no cartilage rings and no carina - the tube is not in the trachea$/, () => "fibroscopie par la sonde : lumière collabée, ni anneaux cartilagineux ni carène - la sonde n'est pas dans la trachée"],
  [/^pericardiocentesis: (\d+) mL drained$/, (v) => `ponction péricardique : ${v} mL évacués`],
  [/^spinal: bupivacaine ([\d.]+) mg$/, (v) => `rachianesthésie : bupivacaïne ${v} mg`], [/^epidural top-up ([\d.]+) mL bupivacaine 0\.5 %$/, (v) => `réinjection péridurale : ${v} mL de bupivacaïne 0,5 %`],
];
const SCOPE = { videolaryngoscope: 'vidéolaryngoscope', 'direct laryngoscope': 'laryngoscope direct' };
const DRAIN = { malpositioned: 'mal positionné', 'in the pleural space, draining': "dans l'espace pleural, efficace", 'no air on this side': "pas d'air de ce côté" };
const NEEDLE = { 'air released': "de l'air est sorti", 'pleura reached, no air': "plèvre atteinte, pas d'air", 'did not reach the pleural space': "n'a pas atteint la plèvre" };
const SITE = { mcl2: '2e espace médioclaviculaire', mal5: '5e espace axillaire moyen', aal5: '5e espace axillaire antérieur' };
const CVC = { ijv: 'jugulaire interne', scv: 'sous-clavière', fem: 'fémorale' };
/** the reversible causes of the engine (CAUSES in cpr.js) */
export const CAUSE = { hypoxia: 'hypoxie', hypovolemia: 'hypovolémie', hyperkalemia: 'hyperkaliémie', local_anaesthetic: 'intoxication aux anesthésiques locaux', acidosis: 'acidose', hypothermia: 'hypothermie', tension_ptx: 'pneumothorax compressif', tamponade: 'tamponnade', toxins: 'toxique (opioïde)', coronary_thrombosis: 'thrombose coronaire', pulmonary_embolism: 'embolie pulmonaire' };
export const engineNoteFr = (s) => { for (const [re, say] of FR) { const m = re.exec(s); if (m) return say(...m.slice(1)); } return null; };

/** What a hands-on measurement says ("dist 1.2 cm, depth 4 cm"), as in handson-eval.js, in words. */
export const measured = (s, fr) => (fr ? s.replace(/\bdist\b/g, 'écart').replace(/\blength\b/g, 'longueur').replace(/\bdepth\b/g, 'profondeur').replace(/ deg\b/g, '°').replace(/(\d)\.(\d)/g, '$1,$2') : s.replace(/\bdist\b/g, 'off by').replace(/ deg\b/g, '°'));
const HOW = { skipped: { en: 'skipped', fr: 'passé' }, early: { en: 'too early', fr: 'trop tôt' }, warn: { en: 'with a problem', fr: 'avec un problème' }, 'already in place': { en: 'already in place', fr: 'déjà en place' } };

/** A note in words. c: { fr (language), procs (PROCEDURES), tools (TOOLS), level (key -> its name), crit (criterion id -> its words) }.
 *  What is not recognised comes back as it is. */
export function noteWords(s, c) {
  const fr = !!c.fr, colon = fr ? ' : ' : ': '; let m;
  const proc = (id) => c.procs.find(p => p.id === id), title = (p) => pick(p, fr).replace(/ \(.*\)$/, ''), step = (p, id) => pick(p?.steps.find(x => x.id === id), fr) || id;
  if ((m = /^guide attempt (\w+): (\w+) failed \((.*)\)$/.exec(s)) && proc(m[1])) {
    const w = /^wrong instrument (\w+)$/.exec(m[3]);
    return `✗ ${step(proc(m[1]), m[2])}${colon}${w ? `${fr ? 'mauvais instrument' : 'wrong instrument'} (${pick(c.tools[w[1]], fr) || w[1]})` : `${fr ? 'raté' : 'missed'}${m[3] ? ` (${measured(m[3], fr)})` : ''}`}`;
  }
  if ((m = /^guide (\w+): start$/.exec(s)) && proc(m[1])) return `${fr ? 'Geste guidé' : 'Guided procedure'}${colon}${title(proc(m[1]))}`;
  if ((m = /^guide (\w+): end (\d+)\/(\d+) in order, (\d+) early, (\d+) with a problem, (\d+) skipped$/.exec(s)) && proc(m[1]))
    return `${title(proc(m[1]))}${colon}${fr ? `terminé, ${m[2]}/${m[3]} étapes dans l'ordre, ${m[4]} trop tôt, ${m[5]} avec un problème, ${m[6]} passées` : `finished, ${m[2]}/${m[3]} steps in order, ${m[4]} too early, ${m[5]} with a problem, ${m[6]} skipped`}`;
  if ((m = /^guide (\w+): (\w+)(?: \(([\w ]+)\))?(?: \[hands-on: (.*?)(?:, (\d+) failed attempt\(s\))?\])?$/.exec(s)) && proc(m[1]))
    return `${m[3] === 'skipped' ? '–' : '✓'} ${step(proc(m[1]), m[2])}${m[3] ? `${colon}${pick(HOW[m[3]], fr) || m[3]}` : ''}${m[5] ? (fr ? ` (après ${m[5]} essai${m[5] > 1 ? 's' : ''} raté${m[5] > 1 ? 's' : ''})` : ` (after ${m[5]} missed attempt${m[5] > 1 ? 's' : ''})`) : ''}`;
  if ((m = /^level: (\w+)$/.exec(s))) return `${fr ? 'Niveau' : 'Level'}${colon}${c.level?.(m[1]) || m[1]}`;
  if ((m = /^senior hint(?: \(unprompted\))?: (.+)$/.exec(s))) return `${fr ? "Conseil du senior" : "Senior's hint"}${colon}${c.crit?.(m[1]) || m[1]}`;
  if (s === 'exam: pupils') return fr ? 'Examen des pupilles' : 'Pupils examined';
  return (fr && engineNoteFr(s)) || s;
}
