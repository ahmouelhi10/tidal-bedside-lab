// The line of detail under each scored criterion, in the debrief and on the printed record. The engine writes it in short English with
// its own identifiers (scenarios.js, demarche.js, team.js: "lv_failure (expected rv_failure)", "calciumGluconate 6.6 mmol at 1 min").
// Here it becomes a line in the learner's language: whole phrases first, then the sentences with numbers in them, then the drugs.
// Pure (no DOM, no import): i18n.js gives it the language, its dictionary and the drug names. tests/detail-text.test.js reads every
// sentence the engine can write out of its source, and fails for one that stays in English.

/** Whole phrases. A participle agrees with the criteria it stands under; one that stands under several is put in words that agree with all. */
export const PHRASES = {
  'FiO2 not increased': 'FiO2 non augmentée', 'MAP kept within 20 %': 'PAM maintenue à moins de 20 %', 'airway never secured': 'voies aériennes jamais sécurisées',
  'airway not secured': 'voies aériennes non sécurisées', 'antibiotics still running at the end of the case': 'antibiotiques encore en cours à la fin du cas',
  'clearance of the bacteraemia not documented (no negative follow-up culture)': "négativation de la bactériémie non documentée (pas d'hémoculture de contrôle négative)",
  'cured': 'guérison', 'deteriorated: transferred to intensive care': 'aggravation : transfert en réanimation', 'done': 'faite', 'fewer than two views': 'moins de deux coupes',
  'improving, still on treatment': 'en amélioration, traitement en cours', 'induction not performed': 'induction non réalisée', 'infection not controlled': 'infection non contrôlée',
  'insufficient compressions': 'compressions insuffisantes', 'line left in place': 'cathéter laissé en place', 'measured': 'mesure faite', 'never controlled': 'jamais contrôlée', 'never declared': 'jamais annoncée',
  'never on active therapy': 'jamais sous traitement actif', 'never ventilated': 'aucune ventilation', 'no IV': 'pas de voie veineuse', 'no access': "pas d'abord trachéal", 'no adenosine': "pas d'adénosine",
  'no adequate benzodiazepine dose': 'pas de dose suffisante de benzodiazépine', 'no antibiotic given': 'aucun antibiotique donné', 'no bronchoscopy': 'pas de fibroscopie', 'no calcium': 'pas de calcium',
  'no chest examination': "pas d'examen du thorax", 'no decompression': "pas d'exsufflation", 'no drain': 'pas de drain', 'no front-of-neck access': "pas d'abord trachéal",
  'no hypertonic saline': 'pas de sérum salé hypertonique', 'no insulin infusion': "pas d'insuline en continu", 'no insulin': "pas d'insuline", 'no nausea': 'pas de nausées',
  'no needle attempt': "pas de tentative à l'aiguille", 'no oxygen given': "pas d'oxygène", 'no report': 'pas de compte rendu', 'no sample taken': 'aucun prélèvement',
  'no second-line drug': 'pas de traitement de deuxième ligne', 'no shock delivered': 'aucun choc délivré', 'no tracheal tube': "pas de sonde d'intubation", 'no vagal manoeuvre': 'pas de manœuvre vagale',
  'no vasopressor': 'pas de vasopresseur', 'no volume resuscitation given': 'pas de remplissage', 'none given': 'aucune dose donnée', 'none performed': 'aucun geste réalisé', 'none taken': 'aucune prélevée',
  'not activated': 'non activée', 'not completed': 'incomplet', 'not done': 'non faite', 'not earned: no treatment given': 'non acquis : aucun traitement donné', 'not given': 'aucune administration',
  'not intubated': "pas d'intubation", 'not measured': 'pas de mesure', 'not narrowed to a targeted active agent': 'pas de désescalade vers un agent actif ciblé', 'not obtained': 'non obtenu',
  'not started': 'non débutée', 'not treated': 'pas de traitement', 'oxygen given with SpO2 >= 90%': 'oxygène donné avec une SpO2 >= 90 %', 'relapse after stopping therapy': "rechute après l'arrêt du traitement",
  'side, site and needle length not chosen': "côté, site et longueur d'aiguille non choisis", 'still intravenous 3 days after stability': 'toujours en IV 3 jours après la stabilisation',
  'still seizing': 'convulse encore', 'tension never developed (drained early)': 'compression jamais constituée (drainage précoce)',
  'no compressions': 'aucune compression', 'started before arrest': "débutée avant l'arrêt cardiaque", 'none with a pulse': 'aucune avec un pouls',
  'every step in order': "toutes les étapes dans l'ordre", 'still in arrest': 'toujours en arrêt cardiaque', 'resolved': 'résolue', 'videolaryngoscope': 'vidéolaryngoscope', 'direct laryngoscope': 'laryngoscope direct',
  'given (pressure at the time not recorded)': 'dose donnée (pression à ce moment non enregistrée)', 'malpositioned': 'mal positionné', 'wrong side': 'mauvais côté', 'no view saved': 'aucune coupe enregistrée',
  'sevoflurane left on': 'sévoflurane non arrêté', 'no pads': "pas d'électrodes", 'neither pacing nor an infusion': 'ni stimulation ni perfusion', 'no fluid': 'pas de remplissage', 'not checked': 'non vérifiée', 'none': 'non fait',
  'no NIV': 'pas de VNI', 'no 12-lead': "pas d'ECG 12 dérivations", 'still in SVT': 'toujours en TSV', 'no treatment to recheck after': 'aucun traitement à réévaluer', 'not rechecked after the treatment': 'non recontrôlée après le traitement',
  'no recheck': 'non recontrôlée', 'no atropine': "pas d'atropine", 'no interim measure': "pas de mesure d'attente", 'no nitrate': 'pas de dérivé nitré', 'no IV drug': 'pas de médicament IV', 'still bleeding': 'saigne toujours',
  'never checked': 'jamais vérifié', 'intubated': 'intubation faite', 'dexamethasone only (too slow for rescue)': 'dexaméthasone seule (trop lente en traitement de secours)',
  'already on at handover': 'déjà branchée à la transmission', 'never attached': 'jamais branchée', 'the tube stayed in the oesophagus': "la sonde est restée dans l'œsophage",
  'the tube never came out': "la sonde n'a jamais été retirée",
  'ventilated, airway secured and confirmed': 'ventilation reprise, voies aériennes sécurisées et confirmées', 'ventilated, secured but no capnography': 'ventilation reprise, sécurisées mais sans capnographie',
  'ventilated, airway not secured': 'ventilation reprise, voies aériennes non sécurisées', 'not ventilated, airway secured and confirmed': 'pas de ventilation, voies aériennes sécurisées et confirmées',
  'not ventilated, secured but no capnography': 'pas de ventilation, sécurisées mais sans capnographie', 'not ventilated, airway not secured': 'pas de ventilation, voies aériennes non sécurisées',
  'carbapenem': 'carbapénème', 'no carbapenem': 'pas de carbapénème', 'piperacillin-tazobactam': 'pipéracilline-tazobactam',
};

/** The steps of a procedure done in order (demarche.js), named when one was missed. */
export const STEPS_FR = {
  'ECG and SpO2 on before induction': "ECG et SpO2 branchés avant l'induction", 'IV access before induction': "voie veineuse avant l'induction", 'Head-up / ramped before induction': "proclive / rampe avant l'induction",
  'Pre-oxygenation FiO2 >= 0.9 for 3 min before induction': "préoxygénation FiO2 >= 0.9 pendant 3 min avant l'induction", 'Neuromuscular blocker given before laryngoscopy': 'curare donné avant la laryngoscopie',
  'Laryngoscopy only once fully paralysed (no attempt on a patient still moving)': 'laryngoscopie seulement une fois la curarisation complète (aucune tentative sur un patient qui bouge encore)',
  'Capnography to confirm the tube': 'capnographie pour confirmer la position de la sonde', 'Controlled ventilation after the tube': "ventilation contrôlée après l'intubation", 'Pre-induction check-list (declared)': "check-list avant l'induction (déclarée)",
  'Compressions started before the first shock': 'compressions débutées avant le premier choc', 'Pads on before charging': 'électrodes collées avant la charge', 'Charging while compressions continue': 'charge pendant que les compressions continuent',
  '"Stand clear, oxygen away" before each shock (declared)': "« écartez-vous, éloignez l'oxygène » avant chaque choc (déclaré)", 'CPR resumed within 10 s of each shock (unless ROSC)': 'RCP reprise dans les 10 s après chaque choc (sauf RACS)',
  'Chest examined (clinical or ultrasound) before acting': "thorax examiné (clinique ou échographie) avant d'agir", 'Reassessed within 2 min after decompression': "réévaluation dans les 2 min après l'exsufflation",
  'Analgesia given before the chest drain': 'analgésie donnée avant le drain', 'Site located and skin prepared (declared)': 'site repéré et peau préparée (déclaré)',
  'FiO2 >= 0.9 before the scope goes in': "FiO2 >= 0.9 avant d'introduire le fibroscope", 'Capnography on during bronchoscopy': 'capnographie branchée pendant la fibroscopie',
  'Tube moved only while looking (scope in)': 'sonde déplacée seulement sous contrôle de la vue (fibroscope en place)', 'Scope out within 3 min each time': 'fibroscope retiré en moins de 3 min à chaque fois',
  'CICO declared before the incision': "CICO annoncée avant l'incision", 'Neck extended (patient flat)': 'cou en extension (patient à plat)',
  'Membrane identified (palpation or ultrasound) or vertical incision': 'membrane repérée (palpation ou échographie) ou incision verticale', 'Capnography and controlled ventilation after access': "capnographie et ventilation contrôlée après l'abord",
};
const step = (s) => { const [, name, part] = /^(.*?)( \(\d+%\))?$/.exec(s); return (STEPS_FR[name] || name) + (part || ''); };
const SAMPLE = { urine: 'urines prélevées', sputum: 'crachats prélevés' }, NOT_SAMPLE = { urine: 'urines non prélevées', sputum: 'crachats non prélevés' };
/** A dictionary entry inside a sentence: no capital (acronyms keep theirs), no remark in brackets. */
const inline = (s) => { const x = String(s).replace(/ \([^)]*\)$/, ''); return /^\p{Lu}\p{Ll}/u.test(x) ? x[0].toLowerCase() + x.slice(1) : x; };

/** Sentences: [what the engine writes, English or null (as it is), French]. A replacement is a string with $1... or a function (t, match, groups...). */
const VIEWS = 'plax|psax|a4c|subcostal|ivc', MEASURES = 'lvef|lvedd|tapse|rv_basal|ivc_max|ivc_min|effusion', DX = 'normal|hypovolaemia|lv_failure|rv_failure|tamponade';
const views = (colon) => (t, m) => m.replace(':', colon).replace(new RegExp(`\\b(${VIEWS})\\b`, 'g'), (k) => inline(t('ec_v_' + k)));
const measures = (yes, no) => (t, m) => m.split(', ').map(x => { const [, k, v, real] = /^(\w+) (\S+)(?: \((\S+)\))?$/.exec(x); return `${inline(t('ec_m_' + k))} ${v === '-' ? no : `${v} (${yes} ${real})`}`; }).join(', ');
const finding = (t, k, v) => (k === 'rap' ? (/^\d/.test(v) ? v + ' mmHg' : v === '-' ? v : inline(t('ec_r_rap_na'))) : v === '-' ? v : inline(t(`ec_r_${k}_${v}`)));
const report = (want, colon) => (t, m) => m.split(/, (?=(?:lv|rv|rap|peri) )/).map(x => { const [, k, v, w] = /^(\w+) (\S+)(?: \(expected (\S+)\))?$/.exec(x); return `${inline(t('ec_r_' + k))}${colon} ${finding(t, k, v)}${w ? ` (${want} ${finding(t, k, w)})` : ''}`; }).join(', ');
const needle = (first, colon, words, cardiac) => (t, m, n, tries, side, site, mm, how, risk) => `${n} ${tries}${first} ${words[side]}, ${inline(t('site_' + site))}, ${mm} mm${colon} ${words[how]}${risk ? cardiac : ''}`;
const technique = (t, m, tech, appr) => `${inline(t('tech_' + tech))}, ${inline(t('appr_' + appr))}`;
const NEEDLE = /^(\d+) (attempt\(s\)); first: (\w+) (\w+) (\S+) mm -> (released air|pleura reached, no air|too short)(, cardiac risk)?$/;
const side = (l, r) => ({ L: l, left: l, R: r, right: r });
const SENTENCES = [
  // procedures in order, resuscitation
  [/^missed: (.+)$/, null, (t, m, x) => 'oublié : ' + x.split('; ').map(step).join(' ; ')],
  [/^given: (.+)$/, null, 'donné : $1'], [/\bsodiumBicarbonate\b/g, 'sodium bicarbonate', 'bicarbonate de sodium'], [/^unresolved \(oxygenate and ventilate\)$/, null, 'non résolue (oxygéner et ventiler)'], [/^unresolved \((.+)\)$/, null, 'non résolue ($1)'],
  [/\b12-lead done\b/g, null, 'ECG 12 dérivations fait'], [/\b12-lead missing\b/g, null, 'ECG 12 dérivations manquant'], [/\btemperature control started\b/g, null, 'contrôle de la température débuté'],
  [/\btemperature control not started\b/g, null, 'contrôle de la température non débuté'], [/\bcath lab activated\b/g, null, 'salle de cathétérisme activée'],
  [/^ett, ventilation /, 'tracheal tube, ventilation ', "sonde d'intubation, ventilation "], [/^sga, ventilation /, 'supraglottic airway, ventilation ', 'dispositif supraglottique, ventilation '], [/^fona, ventilation /, 'front-of-neck tube, ventilation ', 'sonde par abord trachéal, ventilation '],
  [/\bno advanced airway\b/g, null, 'pas de contrôle avancé des voies aériennes'], [/\bventilation on FiO2 /g, 'ventilation with FiO2 ', 'ventilation avec une FiO2 de '], [/\bventilation not set\b/g, null, 'ventilation non réglée'],
  [/\bcapnography on\b/g, null, 'capnographie branchée'], [/\bcapnography off\b/g, null, 'capnographie non branchée'],
  [/^complete at (\S+) s$/, null, 'complet à $1 s'], [/\brate-in-range\b/g, 'rate in range', 'fréquence dans la cible'], [/\bdepth-in-range\b/g, 'depth in range', 'profondeur dans la cible'],
  [/\bcompressions with a pulse\b/g, null, 'compressions avec un pouls'], [/\bshocks\b/g, null, 'chocs'], [/^(\d+) dose\(s\), first at \+(\S+) s$/, null, '$1 dose(s), première à +$2 s'],
  // chest pain
  [/^oxygen started at SpO2 (\S+)$/, null, 'oxygène débuté à une SpO2 de $1'], [/^lowest SBP when given (\S+)$/, null, "PAS la plus basse au moment d'une dose : $1"],
  // airway
  [/^max ETO2 (\S+), head-up yes$/, null, 'ETO2 max $1, proclive : oui'], [/^max ETO2 (\S+), head-up no$/, null, 'ETO2 max $1, proclive : non'],
  [/\bhypnotic yes\b/g, 'hypnotic: yes', 'hypnotique : oui'], [/\bhypnotic no\b/g, 'hypnotic: no', 'hypnotique : non'], [/\brelaxant yes\b/g, 'relaxant: yes', 'curare : oui'], [/\brelaxant no\b/g, 'relaxant: no', 'curare : non'], [/ mg\/kg LBM\b/g, ' mg/kg of lean body mass', ' mg/kg de masse maigre'],
  [/^MAP nadir (\S+)$/, 'lowest MAP $1', 'PAM la plus basse $1'], [/\blaryngoscopy attempt\(s\)/g, null, 'tentative(s) de laryngoscopie'],
  [/^started (\S+) s after SpO2 < 90%$/, null, 'début $1 s après SpO2 < 90 %'], [/^(scalpel_bougie|cannula), (palpate|vertical)\b/, technique, technique], [/ \(landmarks impalpable\)$/, null, ' (repères impalpables)'],
  [/^(tube|cannula)( \(displaced\))?, (ventilation )/, null, (t, m, k, moved, v) => `${k === 'tube' ? 'sonde' : 'canule'}${moved ? ' (déplacée)' : ''}, ${v}`], [/\bventilation on, /, null, 'ventilation en cours, '],
  [/^still in the right main bronchus \((\S+) cm\)$/, null, 'toujours dans la bronche souche droite ($1 cm)'], [/^tip (\S+) cm above the carina at (\S+) cm$/, 'tip $1 cm above the carina, tube at $2 cm', 'extrémité à $1 cm au-dessus de la carène, sonde à $2 cm'],
  [/^(\S+) pass\(es\) in the right bronchi, (\S+) in total$/, null, '$1 passage(s) dans les bronches droites, $2 au total'],
  // chest
  [/^first at (\S+) s$/, 'first examination at $1 s', 'premier examen à $1 s'], [/^tension from (\S+) s, never relieved$/, null, 'compression dès $1 s, jamais levée'], [/^relieved (\S+) s after onset$/, null, 'levée $1 s après le début'], [/^(\S+) Fr, working$/, null, '$1 Fr, fonctionnel'],
  [NEEDLE, needle('; first:', ':', { ...side('left', 'right'), 'released air': 'released air', 'pleura reached, no air': 'pleura reached, no air', 'too short': 'too short' }, ', cardiac risk'),
    needle(' ; première :', ' :', { ...side('gauche', 'droite'), 'released air': "issue d'air", 'pleura reached, no air': "plèvre atteinte, pas d'air", 'too short': 'trop courte' }, ', risque cardiaque')],
  // bleeding, temperature
  [/^peak loss (\S+), shock index (\S+), Hb (\S+)$/, null, 'perte maximale $1, index de choc $2, Hb $3'], [/\bunit\(s\) blood\b/g, 'unit(s) of blood', 'unité(s) de sang'], [/\bL crystalloid\b/g, 'L of crystalloid', 'L de cristalloïdes'],
  [/\bmL crystalloid\b/g, 'mL of crystalloid', 'mL de cristalloïdes'], [/^core (\S+) C$/, 'core $1 °C', 'température centrale $1 °C'], [/^peak (\S+) C$/, 'peak $1 °C', 'pic $1 °C'], [/^(\S+) C$/, '$1 °C', '$1 °C'],
  // focused echo
  [new RegExp(`^(\\d/5: )?(${VIEWS})((, | > )(${VIEWS}))*$`), views(':'), views(' :')], [new RegExp(`^((${MEASURES}) \\S+( \\(\\S+\\))?(, |$))+$`), measures('true value', 'not measured'), measures('valeur vraie', 'sans mesure')],
  [/^((lv|rv|rap|peri) \S+( \(expected \S+\))?(, |$))+$/, report('expected', ':'), report('attendu :', ' :')],
  [new RegExp(`^(${DX}|-) \\(expected (${DX})\\)$`), (t, m, a, b) => `${a === '-' ? a : inline(t('ec_r_dx_' + a))} (expected ${inline(t('ec_r_dx_' + b))})`, (t, m, a, b) => `${a === '-' ? a : inline(t('ec_r_dx_' + a))} (attendu : ${inline(t('ec_r_dx_' + b))})`],
  [new RegExp(`^(${DX})$`), (t, m) => inline(t('ec_r_dx_' + m)), (t, m) => inline(t('ec_r_dx_' + m))],
  // infection ward
  [/\bblood culture set\(s\) before antibiotics\b/g, null, "paire(s) d'hémocultures avant les antibiotiques"], [/, (urine|sputum) sampled first$/, null, (t, m, k) => `, ${SAMPLE[k]} d'abord`], [/, (urine|sputum) not sampled before antibiotics$/, null, (t, m, k) => `, ${NOT_SAMPLE[k]} avant`],
  [/: NOT active on the isolate/, null, ' : INACTIF sur le germe isolé'], [/: active\b/, null, ' : actif'], [/\bno atypical cover\b/, null, 'germes atypiques non couverts'], [/\bno active beta-lactam\b/, null, 'pas de bêta-lactamine efficace'], [/\batypical cover\b/, 'atypicals covered', 'germes atypiques couverts'], [/\bunneeded MRSA cover\b/, null, 'couverture du SARM inutile'],
  [/\bunneeded double Gram-negative cover\b/, null, 'double couverture des Gram négatif inutile'], [/\bbroader than the risk profile needs\b/, null, 'plus large que le profil de risque ne le demande'], [/\bafter the antibiogram\b/g, null, "après l'antibiogramme"],
  [/^(.+) po is not active on the isolate$/, '$1 by mouth: not active on the isolate', '$1 per os : inactif sur le germe isolé'], [/^switched at (\S+) h, before clinical stability$/, null, 'relais per os à $1 h, avant la stabilité clinique'],
  [/^(.+) po at (\S+) h \(stable from (\S+) h\)$/, '$1 by mouth at $2 h (stable from $3 h)', '$1 per os à $2 h (stable dès $3 h)'], [/^(\S+) days \((\S+) days from the first negative blood culture\)$/, null, '$1 jours ($2 jours à partir de la première hémoculture négative)'], [/^(\S+) days \((\S+) days\)$/, null, '$1 jours ($2 jours)'],
  [/^removed at (\S+) h$/, null, 'retiré à $1 h'], [/ after the first positive set$/, null, ' après la première hémoculture positive'], [/ iv\b/g, ' IV', ' IV'], [/ po\b/g, ' by mouth', ' per os'],
  // crises
  [/^epinephrine \S+ (\S+) s after onset, /, 'epinephrine $1 s after onset, ', 'adrénaline $1 s après le début, '], [/^lipid (\S+) (\S+) s after onset/, 'lipid emulsion $1 mL, $2 s after onset', 'émulsion lipidique $1 mL, $2 s après le début'],
  [/ \(only (\S+) mL\/kg, the bolus is 1\.5 mL\/kg\)$/, null, ' (seulement $1 mL/kg, le bolus est de 1.5 mL/kg)'],
  [/, (\S+) mcg IM \(0\.5 mg is the dose\)$/, null, ', $1 mcg IM (la dose est de 0.5 mg)'], [/, (\S+) mcg IV titrated$/, null, ', $1 mcg IV titrés'], [/, (\S+) mcg IV in one bolus \(titrate 20-50 mcg, or give 0\.5 mg IM\)$/, null, ', $1 mcg IV en un seul bolus (titrer 20-50 mcg, ou 0.5 mg IM)'],
  [/^(\S+) mg, first (\S+) s after EtCO2 > 55$/, null, '$1 mg, première dose $2 s après EtCO2 > 55'], [/^(\S+) s before EtCO2 passed 55$/, null, "$1 s avant que l'EtCO2 dépasse 55"], [/^rate (\S+)\/min$/, null, 'fréquence $1/min'],
  [/^largest bolus (\S+) mcg = (\S+) mcg\/kg \((\S+) mcg is 1 mcg\/kg\)$/, null, 'bolus le plus fort $1 mcg = $2 mcg/kg (1 mcg/kg = $3 mcg)'], [/^capture at /, null, 'capture ventriculaire à '], [/^rate supported at /, null, 'fréquence soutenue dès '],
  [/^2 g reached (\S+) s after the first run$/, null, '2 g atteints $1 s après la première salve'], [/^last run at (\S+) s$/, null, 'dernière salve à $1 s'],
  [/\bno ketones\b/g, null, 'pas de cétones'], [/\bketones\b/g, null, 'cétones'], [/\bno gas\b/g, 'no blood gas', 'pas de gaz du sang'], [/, gas\b/g, ', blood gas', ', gaz du sang'], [/, insulin bolus given$/, null, ", bolus d'insuline donné"],
  [/^glucose (\S+) at /, 'glucose $1 g at ', 'glucose $1 g at '], [/^glucagon (\S+) at /, 'glucagon $1 mg at ', 'glucagon $1 mg at '],
  [/^lowest K (\S+), (\S+) mmol KCl$/, null, 'K le plus bas $1, $2 mmol de KCl'], [/^lowest glucose (\S+)$/, null, 'glycémie la plus basse $1'], [/^glucose (\S+)$/, null, 'glycémie $1'],
  [/ min after it was needed$/, null, ' min après le moment requis'], [/^1 doses$/, '1 dose', '1 dose'], [/^stopped at /, 'seizure stopped at ', 'convulsions arrêtées à '], [/, recurred (\S+) time\(s\), controlled$/, null, ', $1 récidive(s), contrôlée(s)'],
  [/ % of the time in the 88-92 % band$/, null, ' % du temps dans la zone 88-92 %'], [/ min above 96 %$/, null, ' min au-dessus de 96 %'], [/^cpap\b/, 'CPAP', 'CPAP'], [/^bipap\b/, 'BiPAP', 'BiPAP'],
  [/^modified at /, 'modified Valsalva at ', 'Valsalva modifiée à '], [/^standard at /, 'standard Valsalva at ', 'Valsalva standard à '], [/^shock at /, null, 'choc à '], [/^sinus at /, 'sinus rhythm at ', 'rythme sinusal à '],
  [/^insulin-glucose\b/, null, 'insuline-glucose'], [/^insulin at /, null, 'insuline à '], [/, without glucose$/, null, ', sans glucose'], [/ min after the treatment$/, null, ' min après le traitement'], [/^lowest after 5 min /, null, 'minimum après 5 min '], [/, infusion started$/, null, ', perfusion débutée'],
  [/^lowest (-?\S+)( %)?$/, null, 'minimum $1$2'], [/\bno transfusion\b/g, null, 'pas de transfusion'], [/^highest Hb after transfusion (\S+), final (\S+)$/, null, 'Hb la plus haute après transfusion $1, finale $2'], [/ s after the fall$/, null, ' s après la chute'],
  [/ % below baseline$/, null, ' % sous la valeur initiale'], [/^(\S+) episode\(s\) in all, (\S+) in the last 10 min$/, null, '$1 épisode(s) en tout, $2 dans les 10 dernières min'], [/\bepisode\(s\)/g, null, 'épisode(s)'], [/^warming\b/, null, 'réchauffement'],
  // a tube in the oesophagus
  [/^out after (\S+) s$/, null, 'retirée après $1 s'], [/^aspirated \((\S+) L in the stomach\)$/, null, "inhalation ($1 L dans l'estomac)"],
  [/^(\S+) L of gas in the stomach$/, null, "$1 L de gaz dans l'estomac"],
  // team mode
  [/^(\S+) orders: (\S+) closed-loop, (\S+) read-back error\(s\) caught, (\S+) wrong read-back\(s\) confirmed, (\S+) never closed$/, null, '$1 ordres : $2 en boucle fermée, $3 erreur(s) de relecture corrigée(s), $4 relecture(s) erronée(s) confirmée(s), $5 jamais bouclé(s)'],
  // what is left in most of them
  [/\battempt\(s\)/g, null, 'tentative(s)'], [/ s after onset\b/g, null, ' s après le début'], [/ (s|min) after$/, null, ' $1 après'], [/ in total$/, null, ' au total'], [/\bat (\+?[\d.]+) (s|min|h)\b/g, null, 'à $1 $2'], [/\bMAP\b/g, null, 'PAM'],
];

/** msg: what the engine wrote. fr: French. t: the dictionary in that language. drug: (identifier) => its name, or null. */
export function detailLine(msg, { fr, t, drug }) {
  if (typeof msg !== 'string' || !msg) return msg;
  if (fr && Object.hasOwn(PHRASES, msg)) return PHRASES[msg];
  let out = msg;
  for (const [re, en, f] of SENTENCES) { const to = fr ? f : en; if (to !== null) out = out.replace(re, typeof to === 'string' ? to : (...a) => to(t, ...a.slice(0, a.findIndex(x => typeof x === 'number')))); }   // the match and its groups; the first number is where it was found
  out = out.replace(/\b[a-z][a-zA-Z]{3,}\b/g, (k) => { const n = drug(k); return n ? inline(n) : k; });
  return fr ? out.replace(/(\d)%/g, '$1\u00a0%') : out;
}
