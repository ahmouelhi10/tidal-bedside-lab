// Minimal i18n: English first, French complete. Missing keys fall back to English, then to the key itself.
import { detailLine } from './detail-text.js';
const EN = {
  app: 'Tidal Bedside Lab', tagline: 'Emergency & anaesthesia patient simulator',
  disclaimer: 'Education tool - not a validated medical device. Parameters marked design/unverified await clinical review.',
  scenario: 'Scenario', free_play: 'Free play (custom patient)', settings: 'Settings', free_sub: 'Build any patient and run the bay yourself: no script, no timer.', start: 'Start', restart: 'Restart', finish: 'Finish & score',
  bmi_range: 'outside the validated range 15-65', body_age: 'Age: adults only, 18 to 100 years', body_heightCm: 'Height: 140 to 210 cm', body_weightKg: 'Weight: 35 to 250 kg', body_bmi: 'BMI outside the validated range 15-65', learner: 'Learner ID (optional, pseudonym - never real patient data)', patient: 'Patient', sex: 'Sex', male: 'Male', female: 'Female', age: 'Age (y)', height: 'Height (cm)', weight: 'Weight (kg)', skin: 'Skin tone', apply: 'Apply',
  bmi: 'BMI', bmi_class: { severe_thinness: 'Severe thinness', moderate_thinness: 'Moderate thinness', mild_thinness: 'Thinness', normal: 'Normal weight', overweight: 'Overweight', obese_I: 'Obesity class I', obese_II: 'Obesity class II', obese_III: 'Obesity class III', super_obese: 'Super obesity' },
  speed: 'Speed', paused: 'Paused', sound: 'Sound', teaching: 'Teaching overlay', language: 'Language',
  tab_drugs: 'Drugs', tab_fluids: 'Fluids', tab_airway: 'Airway', tab_circ: 'CPR / Defib', tab_proc: 'Procedures', tab_orders: 'Monitor & orders', tab_guide: 'Guided', home_q: 'What do you want to do?', sec_lab: 'Physiology lab', sec_lab_sub: 'Build any patient and see how the body responds', sec_skills: 'Skills training', sec_skills_sub: 'One procedure at a time, with your own hands', sec_resus: 'Resuscitation & challenges', sec_resus_sub: 'Scored cases: cardiac arrest, airway, trauma, anaesthesia', menu_back: 'Back', grp_resus: 'Resuscitation', grp_chal: 'Clinical challenges', lab_text: 'Free play: no script and no timer. Build your patient, then give drugs, ventilate, bleed, cool or warm and watch the physiology.', lab_1: 'Any body from 18 to 100 years, 35 to 250 kg', lab_2: 'Teaching overlay shows the hidden physiology (settings)', lab_3: 'Every procedure is available from the Guided tab', skills_text: 'Pick a skill: the case starts on a patient who needs it and the procedure opens step by step. Take the right instrument from the table and use it on the patient.', pw_instr: 'instruments', pw_progress: '{d} of {n} steps', pw_table: 'Instrument table', pw_loading: 'loading the 3D models', pw_steps: 'Steps', pw_take: 'Take the right instrument from the table and use it on the patient', pw_perform: 'Perform this step', ho_use: 'Use the instrument on the patient', ho_auto: 'Do it for me', ho_tray: 'Instruments', ho_cancel: 'Cancel', ho_pick: 'Take the {tool} from the tray', ho_wrong_tool: 'Not the right instrument for this step: {tool}', free_badge: 'Free play', grade: 'Grade', points: 'points',
  br_title: 'Bronchoscopy', br_loading: 'Inserting the scope through the tube...', br_removed: 'Bronchoscope removed', br_names: 'Names', br_bend_up: 'Bend tip up', br_bend_dn: 'Bend tip down', br_roll_l: 'Rotate scope left', br_roll_r: 'Rotate scope right', br_straight: 'Straight',
  br_pad_hint: 'Rotate the scope to put the opening above or below, then bend the tip toward it and advance.', br_pad_hint_oe: 'Nothing to aim at here: advance and look. No rings, no carina and no branches means the tube is not in the trachea.', br_forward: 'Advance', br_back: 'Withdraw', br_suction: 'Suction', br_tube_depth: 'Tube at the teeth', br_pull: 'Pull the tube back 1 cm', br_push: 'Advance the tube 1 cm', br_remove: 'Remove scope',
  br_hint: 'Drag the image: sideways rotates, up/down bends the tip. Wheel or W/S moves, arrows steer, N shows names, Esc removes the scope.',
  br_hint_t: 'Slide on the image: sideways rotates, up and down bends the tip. Advance and Withdraw move the scope, the pad steers, Names labels the openings, × removes the scope.', br_sucked: 'Secretions aspirated', br_nothing: 'Nothing to aspirate here',
  br_msg_aim: 'Fork ahead: bend the tip toward the branch you want', br_msg_end: 'Segmental bronchus: the scope cannot go further', br_msg_narrow: 'Too narrow for the scope', br_msg_top: 'Top of the tube', br_in_tube: 'inside the tube', br_carina: 'Carina', br_rr: 'RR', br_secretions: 'Secretions seen: aspirate them',
  br_msg_oe_end: 'The lumen shuts around the scope: no rings, no carina, no bronchi', br_oeso_find: 'No cartilage rings, no carina: this is not the trachea',
  aw_bronch: 'Bronchoscopy through the tube', aw_depth: 'Tube depth at the teeth (cm)',
  gd_intro: 'Choose a procedure and perform it step by step. Each step acts on the patient, is timed, and is recorded in the event log.', gd_nsteps: '{n} steps', gd_back: 'Procedures', gd_step: 'Step {i} of {n}', gd_do: 'Do this step', gd_skip: 'Skip', gd_wait: 'wait {s} s more', gd_done_title: 'Procedure complete', gd_again: 'Repeat', gd_takes: 'takes about {s} s',
  gd_continue: 'Continue to the next step', gd_hold_warn: 'Done, but with a problem: read this before going on', gd_hold_early: 'Done too early: read this before going on',
  gd_after_tries: 'succeeded after {n} failed attempt(s)', gd_stay: 'Finish the guided step first: use the instrument table (or press Procedures to leave the guide).',
  gd_miss_title: 'Not right yet (attempt {n}): nothing was done to the patient', gd_miss_retry: 'Take the instrument again and retry. You stay on this step until it is right.',
  gd_miss_tool: 'this step needs: {tool}',
  gd_f_far: 'Too far from the site: {v} cm away (must be within {lim} cm of the marked spot)', gd_f_shallow: 'Not deep enough: {v} cm (at least {lim} cm)', gd_f_deep: 'Too deep: {v} cm (at most {lim} cm)',
  gd_f_short: 'Incision too short: {v} cm (at least {lim} cm)', gd_f_long: 'Incision too long: {v} cm (at most {lim} cm)', gd_f_angle: 'Wrong direction: {v}° off the line (at most {lim}°)',
  gd_f_turn: 'Turned {v}° (it must be turned about {lim}°)', gd_f_brief: 'Not held long enough: {v} s (at least {lim} s)', gd_f_other: 'The gesture was not right',
  gd_fix_place: 'How to fix it: drag the instrument onto the highlighted spot and let go there.', gd_fix_hold: 'How to fix it: drop it on the spot, then press on it and keep pressing until the timer reaches the time.',
  gd_fix_push: 'How to fix it: drop it on the spot, then press and drag down slowly; watch the depth shown next to the cursor and let go inside the range.',
  gd_fix_push_t: 'How to fix it: tap the spot, then press on it and slide your finger down slowly; watch the depth on the chip and lift inside the range.',
  gd_fix_stroke_t: 'How to fix it: tap the spot, then press and draw the cut along the line with your finger; watch the length on the chip.',
  gd_fix_stroke: 'How to fix it: drop it on the spot, then press and draw the cut along the line; watch the length shown next to the cursor.',
  gd_fix_rotate: 'How to fix it: drop it on the spot, then press and drag sideways until it shows about 90°.',
  hs_abg: 'Arterial blood gas', hs_press: 'Compress (direct pressure / tourniquet)', hs_cvc_fem: 'Femoral central line (ultrasound)',
  gd_summary: '{done} of {n} steps done correctly, {early} too early, {warn} with a problem, {skipped} skipped.',
  g_hypnotics: 'Hypnotics & sedatives', g_opioids: 'Opioids & reversal', g_nmb: 'Neuromuscular block', g_vaso: 'Vasoactive & chronotropes', g_acls: 'Antiarrhythmics & ACLS',
  bolus: 'Bolus', infusion: 'Infusion', stop: 'Stop', dose: 'Dose', rate: 'Rate', basis_lbm: 'per kg lean mass', basis_ibw: 'per kg ideal weight', basis_tbw: 'per kg total weight', basis_fixed: 'fixed dose',
  not_in_arrest: 'No benefit in cardiac arrest (AHA 2025 Class 3)',
  fl_crystalloid: 'Crystalloid', fl_volume: 'Volume (mL)', fl_minutes: 'Over (min)', fl_give: 'Give', fl_prbc: 'Packed red cells (1 unit)', fl_whole: 'Whole blood (1 unit)', fl_ffp: 'Plasma (1 unit)', fl_tourniquet: 'Haemorrhage control (tourniquet / direct pressure)', fl_bicarb: 'Sodium bicarbonate 50 mEq',
  pump_left: 'mL left', pump_end: 'NEAR END', pump_stop: 'STOPPED', vent_rr: 'RR', vent_peep: 'PEEP', vent_standby: 'STANDBY',
  aw_position: 'Position', aw_headup: 'Head-up / ramped 25-30°', aw_flat: 'Flat', aw_o2: 'Oxygen', aw_room: 'Room air', aw_nc: 'Nasal cannula 4 L/min', aw_mask: 'Face mask 10 L/min', aw_nrb: 'Non-rebreather 15 L/min', aw_fm100: 'Tight face mask, O2 100 % 15 L/min (pre-oxygenation)', aw_chin: 'Head-tilt / chin-lift', aw_jaw: 'Jaw thrust', aw_bvm_start: 'Bag-mask ventilation (10/min, O2 15 L/min)', aw_vent_stop: 'Stop assisted ventilation',
  aw_remove: 'Remove the device (extubate)', aw_remove_oral: 'Take the tube out of the mouth', aw_device: 'Airway device', aw_none: 'None', aw_opa: 'Oropharyngeal airway', aw_sga: 'Supraglottic (LMA)', aw_intubate: 'Intubate (ETT)', aw_intubate_vl: 'Intubate: videolaryngoscope', aw_intubate_dl: 'Intubate: direct laryngoscope', aw_apox: 'Apnoeic oxygenation (nasal 15 L/min)',
  aw_vent: 'Ventilation', aw_mode: 'Mode', aw_spont: 'Spontaneous', aw_ctrl: 'Controlled', aw_rate: 'Rate (/min)', aw_vt: 'Vt (mL/kg PBW)', aw_fio2: 'FiO2', aw_peep: 'PEEP (cmH2O)', aw_set: 'Set ventilator',
  cp_cpr: 'Chest compressions', cp_auto: 'Start CPR 30:2', cp_cont: 'Start continuous CPR', cp_stopcpr: 'Stop CPR', cp_switch: 'Switch compressor', cp_manual: 'Manual compression', cp_surface: 'Surface', cp_hard: 'Firm board', cp_soft: 'Soft mattress',
  cp_cprrate: 'Rate (/min)', cp_cprdepth: 'Depth (cm)',
  cp_defib: 'Defibrillator', cp_pads: 'Apply pads', cp_energy: 'Energy (J)', cp_charge: 'Charge', cp_shock: 'SHOCK', cp_mode: 'Mode', cp_async: 'Defibrillate', cp_sync: 'Synchronised', cp_charged: 'Charged - clear and shock', cp_charging: 'Charging...', cp_notcharged: 'Not charged',
  pr_needle: 'Needle decompression (tension pneumothorax)', pr_pericardio: 'Pericardiocentesis (tamponade)', pr_pci: 'Primary PCI / reperfusion', pr_lysis: 'Thrombolysis (PE / MI)', pr_hyperk: 'Treat hyperkalaemia (calcium, insulin-glucose)',
  od_monitor: 'Monitoring', od_ecg: 'ECG leads', od_spo2: 'SpO2 probe', od_nibp: 'NIBP cuff (cycle now)', od_aline: 'Arterial line', od_capno: 'Capnography', od_temp: 'Temperature probe', od_iv: 'IV access',
  od_orders: 'Orders', or_stemi: 'ST elevation V1-V4 with inferior reciprocal depression: anterior STEMI', or_trop: 'High-sensitivity troponin: sent, result pending', od_ecg12: '12-lead ECG', od_trop: 'Troponin', od_aspirin: 'Aspirin 324 mg', od_cath: 'Activate cath lab', od_ttm: 'Temperature management', od_env: 'Environment', od_ambient: 'Room temperature (°C)', od_cover: 'Warm blanket', od_warmer: 'Forced-air warmer 38 °C', od_cool: 'Passive cooling', od_set: 'Set',
  mon_hr: 'HR', mon_spo2: 'SpO2', mon_nibp: 'NIBP', mon_abp: 'ABP', mon_etco2: 'EtCO2', mon_rr: 'RR', mon_temp: 'Temp', mon_off: 'Not attached', mon_rhythm: 'Rhythm', mon_ii: 'II', mon_pleth: 'PLETH', mon_co2: 'CO2',
  tr_title: 'Trends (last 10 min)', log: 'Event log', teach_title: 'True physiology (hidden at the bedside)', shortcuts: 'Click the patient or the equipment: chest = CPR, head = airway, arm = IV, cart = defibrillator. The camera follows the action on its own. Guided = step-by-step procedures with your own hands. Keys: C compress, Space pause, 1-5 speed.',
  score_title: 'Debrief', score_total: 'Score', score_server: 'Server verification', verified: 'verified by replay', unverified: 'NOT verified (log, hash or instructor changes do not match)', lv_needtoken: 'This server only accepts changes from the instructor: enter the instructor token (API_TOKEN) in the field at the top of this console, then send again.', db_played_out: 'You ended at {at}: the remaining {rest} ran without you and are part of the score.', offline: 'offline - scored locally', learning: 'Learning objectives',
  close: 'Close', objectives: 'Objectives', time: 'Time', timeleft: 'Scenario time',
  hs_head: 'Head / airway', hs_chest: 'Chest', hs_rarm: 'Right arm (IV)', hs_larm: 'Left arm (cuff)', hs_groin: 'Groin', hs_abdomen: 'Abdomen', hs_neck: 'Neck', hs_defib: 'Crash cart / defibrillator', hs_iv: 'IV pole (fluids)', hs_monitor: 'Monitor & orders', hs_vent: 'Anaesthesia machine / ventilator', hs_meds: 'Medication cabinet', hs_o2: 'Wall oxygen / airway',
  new_case: 'New case', briefing: 'Briefing', hints: 'Markers', menu_title: 'Choose your case', menu_sub: 'Pick a scenario or build any patient, then walk into the room.', patient_builder: 'Build your patient', start_case: 'Start the case', back_to_patient: 'Back to the patient',
  alarm_arrest: 'CARDIAC ARREST', alarm_hypox: 'LOW OXYGEN SATURATION', panel_close: 'Close panel', dock_label: 'Actions', collapse: 'Hide', expand: 'Show', preview_note: 'Live preview of the patient you are building',
  ok_done: 'Done', err_generic: 'Not possible', ev_arrest: 'Cardiac arrest', ev_rosc: 'Return of spontaneous circulation', ev_shock: 'Shock delivered', ev_shock_try: 'Shock button pressed', ev_not_done: '{what}: not done ({why})', ev_intubated: 'Intubated',
  face_unresp: 'Unresponsive', face_resp: 'Responsive', pupils_pin: 'pupils pinpoint', pupils_dil: 'pupils dilated', pupils_norm: 'pupils normal', ex_pupils: 'Check pupils', pupils_react: 'reacting to light', pupils_fixed: 'not reacting to light',
  cam_head: 'Head', cam_chest: 'Chest', cam_arm: 'Arm', cam_side: 'Side', cam_top: 'Top', cam_foot: 'Foot end', cam_reset: 'Reset view',
  speed_x: '×', sim_unit: 'sim', pick_start: 'Choose a scenario or build a custom patient, then press Start.', no_webgl: 'WebGL2 is not available in this browser: the 3D view is disabled, all simulation, monitor and controls still work.', offline_note: 'Server not reachable: running locally (no verification).',
};
const FR = {
  app: 'Tidal Bedside Lab', tagline: 'Simulateur de patient pour urgences et anesthésie',
  disclaimer: "Outil pédagogique - pas un dispositif médical validé. Les paramètres marqués design/non vérifiés attendent une relecture clinique.",
  scenario: 'Scénario', free_play: 'Mode libre (patient personnalisé)', settings: 'Réglages', free_sub: 'Créez n\'importe quel patient et gérez le box vous-même : pas de scénario, pas de chrono.', start: 'Démarrer', restart: 'Recommencer', finish: 'Terminer et noter',
  bmi_range: 'hors de la plage validée 15-65', body_age: 'Âge : adultes uniquement, de 18 à 100 ans', body_heightCm: 'Taille : de 140 à 210 cm', body_weightKg: 'Poids : de 35 à 250 kg', body_bmi: 'IMC hors de la plage validée 15-65', learner: 'Identifiant apprenant (facultatif, pseudonyme - jamais de données de vrais patients)', patient: 'Patient', sex: 'Sexe', male: 'Homme', female: 'Femme', age: 'Âge (ans)', height: 'Taille (cm)', weight: 'Poids (kg)', skin: 'Teint', apply: 'Appliquer',
  bmi: 'IMC', bmi_class: { severe_thinness: 'Maigreur sévère', moderate_thinness: 'Maigreur modérée', mild_thinness: 'Maigreur', normal: 'Corpulence normale', overweight: 'Surpoids', obese_I: 'Obésité classe I', obese_II: 'Obésité classe II', obese_III: 'Obésité classe III', super_obese: 'Super-obésité' },
  speed: 'Vitesse', paused: 'Pause', sound: 'Son', teaching: 'Surcouche pédagogique', language: 'Langue',
  tab_drugs: 'Médicaments', tab_fluids: 'Remplissage', tab_airway: 'Voies aériennes', tab_circ: 'RCP / Choc', tab_proc: 'Gestes', tab_orders: 'Scope et prescriptions', tab_guide: 'Guidé', home_q: 'Que voulez-vous faire ?', sec_lab: 'Laboratoire de physiologie', sec_lab_sub: 'Créez un patient et voyez comment le corps réagit', sec_skills: 'Entraînement aux gestes', sec_skills_sub: 'Un geste à la fois, de vos propres mains', sec_resus: 'Réanimation et défis cliniques', sec_resus_sub: 'Cas notés : arrêt cardiaque, voies aériennes, trauma, anesthésie', menu_back: 'Retour', grp_resus: 'Réanimation', grp_chal: 'Défis cliniques', lab_text: 'Mode libre : ni scénario ni chrono. Créez votre patient, puis administrez, ventilez, faites saigner, refroidissez ou réchauffez et observez la physiologie.', lab_1: 'Tout adulte de 18 à 100 ans, de 35 à 250 kg', lab_2: 'La physiologie cachée est visible (réglages)', lab_3: 'Tous les gestes sont disponibles dans l\'onglet Guidé', skills_text: 'Choisissez un geste : le cas démarre sur un patient qui en a besoin et le geste s\'ouvre étape par étape. Prenez le bon instrument sur la table et utilisez-le sur le patient.', pw_instr: 'instruments', pw_progress: '{d} étapes sur {n}', pw_table: 'Table d\'instruments', pw_loading: 'chargement des modèles 3D', pw_steps: 'Étapes', pw_take: 'Prenez le bon instrument sur la table et utilisez-le sur le patient', pw_perform: 'Réaliser cette étape', ho_use: "Utiliser l'instrument sur le patient", ho_auto: 'Le faire pour moi', ho_tray: 'Instruments', ho_cancel: 'Annuler', ho_pick: 'Prenez : {tool}', ho_wrong_tool: "Ce n'est pas le bon instrument pour cette étape : {tool}", free_badge: 'Mode libre', grade: 'Note', points: 'points',
  br_title: 'Bronchoscopie', br_loading: 'Introduction du fibroscope dans la sonde...', br_removed: 'Fibroscope retiré', br_names: 'Noms', br_bend_up: 'Béquiller vers le haut', br_bend_dn: 'Béquiller vers le bas', br_roll_l: 'Tourner le fibroscope à gauche', br_roll_r: 'Tourner le fibroscope à droite', br_straight: 'Droit',
  br_pad_hint: "Tournez le fibroscope pour placer l'orifice en haut ou en bas, béquillez vers lui puis avancez.", br_pad_hint_oe: "Rien à viser ici : avancez et regardez. Ni anneaux, ni carène, ni bronches : la sonde n'est pas dans la trachée.", br_forward: 'Avancer', br_back: 'Reculer', br_suction: 'Aspiration', br_tube_depth: 'Sonde aux dents', br_pull: 'Retirer la sonde de 1 cm', br_push: 'Enfoncer la sonde de 1 cm', br_remove: 'Retirer le fibroscope',
  br_hint: "Glissez sur l'image : latéralement pour tourner, verticalement pour béquiller. Molette ou W/S pour avancer, flèches pour diriger, N pour les noms, Échap pour retirer.",
  br_hint_t: "Faites glisser le doigt sur l'image : latéralement pour tourner, verticalement pour béquiller. Avancer et Retirer déplacent le fibroscope, la croix dirige, Noms affiche les orifices, × retire le fibroscope.", br_sucked: 'Sécrétions aspirées', br_nothing: 'Rien à aspirer ici',
  br_msg_aim: 'Bifurcation : béquillez vers la bronche choisie', br_msg_end: 'Bronche segmentaire : le fibroscope ne peut aller plus loin', br_msg_narrow: 'Trop étroit pour le fibroscope', br_msg_top: 'Haut de la sonde', br_in_tube: 'dans la sonde', br_carina: 'Carène', br_rr: 'FR', br_secretions: 'Sécrétions visibles : aspirez-les',
  br_msg_oe_end: 'La lumière se ferme autour du fibroscope : ni anneaux, ni carène, ni bronches', br_oeso_find: "Pas d'anneaux cartilagineux, pas de carène : ce n'est pas la trachée",
  aw_bronch: 'Bronchoscopie par la sonde', aw_depth: 'Repère de la sonde aux dents (cm)',
  gd_intro: "Choisissez un geste et réalisez-le étape par étape. Chaque étape agit sur le patient, est chronométrée et notée dans le journal.", gd_nsteps: '{n} étapes', gd_back: 'Gestes', gd_step: 'Étape {i} sur {n}', gd_do: 'Réaliser cette étape', gd_skip: 'Passer', gd_wait: 'encore {s} s', gd_done_title: 'Geste terminé', gd_again: 'Recommencer', gd_takes: 'environ {s} s',
  gd_continue: "Passer à l'étape suivante", gd_hold_warn: 'Fait, mais avec un problème : lisez ceci avant de continuer', gd_hold_early: 'Fait trop tôt : lisez ceci avant de continuer',
  gd_after_tries: 'réussi après {n} essai(s) manqué(s)', gd_stay: "Terminez d'abord l'étape guidée : utilisez la table d'instruments (ou « Gestes » pour quitter le guide).",
  gd_miss_title: "Pas encore correct (essai {n}) : rien n'a été fait au patient", gd_miss_retry: "Reprenez l'instrument et recommencez. Vous restez sur cette étape jusqu'à ce qu'elle soit correcte.",
  gd_miss_tool: 'cette étape demande : {tool}',
  gd_f_far: 'Trop loin du site : à {v} cm (il faut être à moins de {lim} cm du point indiqué)', gd_f_shallow: 'Pas assez profond : {v} cm (au moins {lim} cm)', gd_f_deep: 'Trop profond : {v} cm (au plus {lim} cm)',
  gd_f_short: 'Incision trop courte : {v} cm (au moins {lim} cm)', gd_f_long: 'Incision trop longue : {v} cm (au plus {lim} cm)', gd_f_angle: "Mauvaise direction : {v}° d'écart (au plus {lim}°)",
  gd_f_turn: 'Tourné de {v}° (il faut tourner d’environ {lim}°)', gd_f_brief: 'Pas maintenu assez longtemps : {v} s (au moins {lim} s)', gd_f_other: "Le geste n'était pas correct",
  gd_fix_place: "Comment corriger : glissez l'instrument sur le point en surbrillance et relâchez-le là.", gd_fix_hold: "Comment corriger : posez-le sur le point, puis appuyez et maintenez jusqu'à atteindre le temps.",
  gd_fix_push: 'Comment corriger : posez-le sur le point, puis appuyez et glissez lentement vers le bas ; suivez la profondeur affichée près du curseur et relâchez dans la plage.',
  gd_fix_push_t: 'Comment corriger : touchez le point, puis appuyez et faites glisser le doigt lentement vers le bas ; suivez la profondeur affichée sur la pastille et relevez le doigt dans la plage.',
  gd_fix_stroke_t: "Comment corriger : touchez le point, puis appuyez et tracez l'incision du doigt le long de la ligne ; suivez la longueur affichée sur la pastille.",
  gd_fix_stroke: "Comment corriger : posez-le sur le point, puis appuyez et tracez l'incision le long de la ligne ; suivez la longueur affichée près du curseur.",
  gd_fix_rotate: "Comment corriger : posez-le sur le point, puis appuyez et glissez latéralement jusqu'à environ 90°.",
  hs_abg: 'Gaz du sang artériel', hs_press: 'Comprimer (compression directe / garrot)', hs_cvc_fem: 'Voie centrale fémorale (échoguidée)',
  gd_summary: "{done} étapes sur {n} réalisées correctement, {early} trop tôt, {warn} avec un problème, {skipped} passées.",
  g_hypnotics: 'Hypnotiques et sédatifs', g_opioids: 'Opioïdes et antagonistes', g_nmb: 'Curares', g_vaso: 'Vasoactifs et chronotropes', g_acls: 'Antiarythmiques et RCP',
  bolus: 'Bolus', infusion: 'Perfusion', stop: 'Arrêt', dose: 'Dose', rate: 'Débit', basis_lbm: 'par kg de masse maigre', basis_ibw: 'par kg de poids idéal', basis_tbw: 'par kg de poids réel', basis_fixed: 'dose fixe',
  not_in_arrest: "Sans bénéfice dans l'arrêt cardiaque (AHA 2025, classe 3)",
  fl_crystalloid: 'Cristalloïde', fl_volume: 'Volume (mL)', fl_minutes: 'En (min)', fl_give: 'Administrer', fl_prbc: 'Concentré de globules rouges (1 unité)', fl_whole: 'Sang total (1 unité)', fl_ffp: 'Plasma (1 unité)', fl_tourniquet: "Contrôle de l'hémorragie (garrot / compression)", fl_bicarb: 'Bicarbonate de sodium 50 mEq',
  pump_left: 'mL restants', pump_end: 'FIN PROCHE', pump_stop: 'ARRÊT', vent_rr: 'FR', vent_peep: 'PEP', vent_standby: 'EN VEILLE',
  aw_position: 'Position', aw_headup: 'Proclive / rampe 25-30°', aw_flat: 'À plat', aw_o2: 'Oxygène', aw_room: 'Air ambiant', aw_nc: 'Lunettes nasales 4 L/min', aw_mask: 'Masque facial 10 L/min', aw_nrb: 'Masque à haute concentration 15 L/min', aw_fm100: 'Masque facial étanche, O2 100 % 15 L/min (préoxygénation)', aw_chin: 'Bascule de la tête / élévation du menton', aw_jaw: 'Subluxation de la mâchoire', aw_bvm_start: 'Ventilation au ballon-masque (10/min, O2 15 L/min)', aw_vent_stop: 'Arrêter la ventilation assistée',
  aw_remove: 'Retirer le dispositif (extuber)', aw_remove_oral: 'Retirer la sonde de la bouche', aw_device: 'Dispositif de voies aériennes', aw_none: 'Aucun', aw_opa: 'Canule de Guedel', aw_sga: 'Dispositif supra-glottique (masque laryngé)', aw_intubate: 'Intuber (sonde)', aw_intubate_vl: 'Intuber : vidéolaryngoscope', aw_intubate_dl: 'Intuber : laryngoscope direct', aw_apox: 'Oxygénation apnéique (nasale 15 L/min)',
  aw_vent: 'Ventilation', aw_mode: 'Mode', aw_spont: 'Spontané', aw_ctrl: 'Contrôlé', aw_rate: 'Fréquence (/min)', aw_vt: 'Vt (mL/kg poids idéal)', aw_fio2: 'FiO2', aw_peep: 'PEP (cmH2O)', aw_set: 'Régler le ventilateur',
  cp_cpr: 'Compressions thoraciques', cp_auto: 'Démarrer la RCP 30:2', cp_cont: 'RCP continue', cp_stopcpr: 'Arrêter la RCP', cp_switch: 'Relève du masseur', cp_manual: 'Compression manuelle', cp_surface: 'Surface', cp_hard: 'Planche rigide', cp_soft: 'Matelas mou',
  cp_cprrate: 'Fréquence (/min)', cp_cprdepth: 'Profondeur (cm)',
  cp_defib: 'Défibrillateur', cp_pads: 'Poser les électrodes', cp_energy: 'Énergie (J)', cp_charge: 'Charger', cp_shock: 'CHOC', cp_mode: 'Mode', cp_async: 'Défibrillation', cp_sync: 'Synchronisé', cp_charged: 'Chargé - écartez-vous et choquez', cp_charging: 'Charge en cours...', cp_notcharged: 'Non chargé',
  pr_needle: 'Exsufflation à l\'aiguille (pneumothorax sous tension)', pr_pericardio: 'Péricardiocentèse (tamponnade)', pr_pci: 'Angioplastie primaire / reperfusion', pr_lysis: 'Thrombolyse (EP / infarctus)', pr_hyperk: "Traiter l'hyperkaliémie (calcium, insuline-glucose)",
  od_monitor: 'Surveillance', od_ecg: 'Électrodes ECG', od_spo2: 'Capteur SpO2', od_nibp: 'Brassard PNI (mesure maintenant)', od_aline: 'Cathéter artériel', od_capno: 'Capnographie', od_temp: 'Sonde de température', od_iv: 'Voie veineuse',
  od_orders: 'Prescriptions', or_stemi: 'Sus-décalage ST de V1 à V4 avec miroir inférieur : infarctus antérieur (SCA ST+)', or_trop: 'Troponine hypersensible : prélevée, résultat en attente', od_ecg12: 'ECG 12 dérivations', od_trop: 'Troponine', od_aspirin: 'Aspirine 324 mg', od_cath: 'Activer la salle de cathétérisme', od_ttm: 'Contrôle de la température', od_env: 'Environnement', od_ambient: 'Température de la salle (°C)', od_cover: 'Couverture chauffante', od_warmer: 'Air pulsé chaud 38 °C', od_cool: 'Refroidissement passif', od_set: 'Régler',
  mon_hr: 'FC', mon_spo2: 'SpO2', mon_nibp: 'PNI', mon_abp: 'PAi', mon_etco2: 'EtCO2', mon_rr: 'FR', mon_temp: 'Temp', mon_off: 'Non branché', mon_rhythm: 'Rythme', mon_ii: 'II', mon_pleth: 'PLETH', mon_co2: 'CO2',
  tr_title: 'Tendances (10 dernières min)', log: 'Journal des actions', teach_title: 'Physiologie réelle (invisible au lit du patient)', shortcuts: "Cliquez sur le patient ou le matériel : thorax = RCP, tête = voies aériennes, bras = voie veineuse, chariot = défibrillateur. La caméra suit l'action d'elle-même. Guidé = gestes étape par étape, de vos propres mains. Touches : C compression, Espace pause, 1-5 vitesse.",
  score_title: 'Débriefing', score_total: 'Score', score_server: 'Vérification serveur', verified: 'vérifié par rejeu', unverified: 'NON vérifié (journal, empreinte ou changements du formateur différents)', lv_needtoken: "Ce serveur n'accepte les changements que du formateur : saisissez le jeton formateur (API_TOKEN) dans le champ en haut de cette console, puis renvoyez.", db_played_out: 'Vous avez terminé à {at} : les {rest} restantes se sont déroulées sans vous et comptent dans le score.', offline: 'hors ligne - noté localement', learning: "Objectifs d'apprentissage",
  close: 'Fermer', objectives: 'Objectifs', time: 'Temps', timeleft: 'Durée du scénario',
  hs_head: 'Tête / voies aériennes', hs_chest: 'Thorax', hs_rarm: 'Bras droit (voie veineuse)', hs_larm: 'Bras gauche (brassard)', hs_groin: 'Aine', hs_abdomen: 'Abdomen', hs_neck: 'Cou', hs_defib: "Chariot d'urgence / défibrillateur", hs_iv: 'Potence (perfusion)', hs_monitor: 'Scope et prescriptions', hs_vent: "Respirateur d'anesthésie", hs_meds: 'Armoire à médicaments', hs_o2: 'Prise murale O2 / voies aériennes',
  new_case: 'Nouveau cas', briefing: 'Briefing', hints: 'Repères', menu_title: 'Choisissez votre cas', menu_sub: "Choisissez un scénario ou créez n'importe quel patient, puis entrez dans la salle.", patient_builder: 'Créez votre patient', start_case: 'Démarrer le cas', back_to_patient: 'Retour au patient',
  alarm_arrest: 'ARRÊT CARDIAQUE', alarm_hypox: 'SATURATION EN OXYGÈNE BASSE', panel_close: 'Fermer le panneau', dock_label: 'Actions', collapse: 'Masquer', expand: 'Afficher', preview_note: 'Aperçu en direct du patient que vous créez',
  ok_done: 'Fait', err_generic: 'Impossible', ev_arrest: 'Arrêt cardiaque', ev_rosc: 'Reprise d\'une activité circulatoire spontanée', ev_shock: 'Choc délivré', ev_shock_try: 'Bouton CHOC pressé', ev_not_done: '{what} : non effectué ({why})', ev_intubated: 'Intubé',
  face_unresp: 'Ne répond pas', face_resp: 'Répond', pupils_pin: 'pupilles en myosis serré', pupils_dil: 'pupilles dilatées', pupils_norm: 'pupilles normales', ex_pupils: 'Examiner les pupilles', pupils_react: 'réactives à la lumière', pupils_fixed: 'aréactives à la lumière',
  cam_head: 'Tête', cam_chest: 'Thorax', cam_arm: 'Bras', cam_side: 'Profil', cam_top: 'Dessus', cam_foot: 'Pieds', cam_reset: 'Vue par défaut',
  speed_x: '×', sim_unit: 'sim', pick_start: 'Choisissez un scénario ou créez un patient, puis appuyez sur Démarrer.', no_webgl: "WebGL2 n'est pas disponible dans ce navigateur : la vue 3D est désactivée, la simulation, le scope et les commandes restent fonctionnels.", offline_note: 'Serveur injoignable : exécution locale (sans vérification).',
};
const DRUG_FR = { ondansetron: 'Ondansétron', droperidol: 'Dropéridol', dexamethasone: 'Dexaméthasone', pethidine: 'Péthidine (mépéridine)', terlipressin: 'Terlipressine', ceftriaxone: 'Ceftriaxone', lorazepam: 'Lorazépam', diazepam: 'Diazépam', levetiracetam: 'Lévétiracétam', ipratropium: 'Ipratropium (nébulisé)', prednisolone: 'Prednisolone', calciumGluconate: 'Gluconate de calcium', flumazenil: 'Flumazénil', neostigmine: 'Néostigmine', potassiumChloride: 'Chlorure de potassium (sur 1 h)', glucagon: 'Glucagon', isoprenaline: 'Isoprénaline', ephedrine: 'Éphédrine', dobutamine: 'Dobutamine', salbutamol: 'Salbutamol (nébulisé)', magnesium: 'Sulfate de magnésium', dantrolene: 'Dantrolène', lipid: 'Émulsion lipidique 20 %', bupivacaine: 'Bupivacaïne', morphine: 'Morphine', esmolol: 'Esmolol', metoprolol: 'Métoprolol', labetalol: 'Labétalol', urapidil: 'Urapidil', furosemide: 'Furosémide', tranexamicAcid: 'Acide tranexamique', heparin: 'Héparine non fractionnée', hydrocortisone: 'Hydrocortisone', aspirin: 'Aspirine', glucose: 'Glucose (G30 %)', insulin: 'Insuline rapide IV', propofol: 'Propofol', etomidate: 'Étomidate', ketamine: 'Kétamine', midazolam: 'Midazolam', dexmedetomidine: 'Dexmédétomidine', remifentanil: 'Rémifentanil', fentanyl: 'Fentanyl', rocuronium: 'Rocuronium', succinylcholine: 'Succinylcholine', sugammadex: 'Sugammadex', naloxone: 'Naloxone', epinephrine: 'Adrénaline', norepinephrine: 'Noradrénaline', phenylephrine: 'Phényléphrine', vasopressin: 'Vasopressine', atropine: 'Atropine', nitroglycerin: 'Nitroglycérine', amiodarone: 'Amiodarone', lidocaine: 'Lidocaïne', adenosine: 'Adénosine', calciumChloride: 'Chlorure de calcium' };
const SCEN_FR = {
  stemi_vf: { title: 'Douleur thoracique → SCA ST+ → fibrillation ventriculaire', summary: "Homme de 58 ans, douleur thoracique constrictive depuis 40 min. Infarctus antérieur. Reconnaissez-le, traitez selon la recommandation SCA et soyez prêt : il va fibriller.", learning: ["ECG 12 dérivations dans les 10 min suivant le premier contact.", "Aspirine 162-325 mg ; oxygène seulement si SpO2 < 90 % ; nitroglycérine seulement si la pression le permet.", "Électrodes posées avant la dégradation du rythme ; choc immédiat de la FV puis cycles de 2 min.", "Après reprise : titrer l'oxygène à 90-98 %, éviter l'hypotension, activer la salle de cathétérisme."] },
  witnessed_vf: { title: 'FV devant témoin, patient scopé', summary: "Homme de 62 ans sous télémétrie : il s'effondre. Rythme : fibrillation ventriculaire. Compressions précoces et défibrillation précoce font le pronostic.", learning: ["Commencer les compressions immédiatement, poser les électrodes, choquer dès que chargé.", "Adrénaline si les premiers chocs échouent ; vasopressine et calcium/bicarbonate de routine non recommandés."] },
  opioid_pea: { title: 'Surdosage en opioïdes : arrêt respiratoire puis AESP', summary: "Femme de 34 ans retrouvée inconsciente, FR 3/min, SpO2 en baisse. Oxygénation et ventilation d'abord ; naloxone en complément. Si négligé : AESP hypoxique.", learning: ["Dans l'arrêt respiratoire aux opioïdes, la ventilation prime ; la naloxone ne remplace pas la prise en charge des voies aériennes.", "Si arrêt : RCP + adrénaline ; l'hypoxie est la cause réversible."] },
  obese_rsi: { title: 'Induction en séquence rapide, IMC 45', summary: "Homme de 41 ans (172 cm, 135 kg) pour laparotomie urgente. Préoxygénez, induisez, sécurisez les voies aériennes. L'obésité raccourcit l'apnée sûre et double la difficulté.", learning: ["Proclive 25-30°, FiO2 ~1,0 pendant au moins 3 min (ou jusqu'à FeO2 >= 0,9) ; envisager l'oxygénation apnéique.", "Doser les hypnotiques sur la masse maigre ; la désaturation est plus rapide quand l'IMC augmente.", "Après intubation : ventiler avec PEP pour recruter les atélectasies."] },
  hemorrhage: { title: 'Choc hémorragique (plaie pénétrante de la cuisse)', summary: "Homme de 28 ans, plaie fémorale hémorragique, pâle, tachycarde. Contrôlez le saignement, transfusez, réchauffez. Le temps, c'est du sang.", learning: ["Compression directe / garrot d'abord ; le contrôle de l'hémorragie précède le remplissage.", "Produits sanguins précoces ; limiter les cristalloïdes ; éviter l'hypothermie (triade létale).", "Acide tranexamique 1 g le plus tôt possible (puis 1 g sur 8 h) : il réduit la mortalité par hémorragie, et le bénéfice disparaît après 3 h. Surveillez le calcium ionisé : il chute à chaque culot cité."] },
};
const SURG_EN = {
  hs_flank: 'Lateral chest wall', sg_title: 'Surgical gestures', pr_other: 'Other procedures',
  sg_exam: 'Examine', sg_chest_exam: 'Chest examination', sg_pocus: 'Lung ultrasound (POCUS)', sg_neck_palp: 'Palpate neck', sg_neck_us: 'Neck ultrasound (30 s)',
  sg_needle_h: 'Needle decompression', sg_side: 'Side', sg_L: 'Left', sg_R: 'Right', sg_site: 'Site', sg_len: 'Catheter length', sg_do_needle: 'Insert catheter',
  site_mcl2: '2nd intercostal space, mid-clavicular', site_mal5: '5th space, mid-axillary', site_aal5: '5th space, anterior axillary',
  sg_tube_h: 'Chest drain (thoracostomy)', sg_fr: 'Drain size (Fr)', sg_do_tube: 'Insert chest drain',
  sg_fona_h: 'Front-of-neck access (CICO)', sg_tech: 'Technique', tech_scalpel_bougie: 'Scalpel-bougie-tube', tech_cannula: 'Cannula (narrow bore)', sg_appr: 'Approach', appr_palpate: 'Transverse stab on the membrane', appr_vertical: 'Vertical incision (impalpable)', sg_do_fona: 'Cut now',
  od_call_help: 'Call for help', od_declare_cico: "Declare 'cannot intubate, cannot oxygenate'",
  nd_hiss: 'Air escapes with a hiss: tension released.', nd_relieved: 'Catheter in the pleural space, air released.', nd_noair: 'Catheter reached the pleural space but there was no air on this side.', nd_short: 'The catheter did not reach the pleural space (chest wall too thick for this length).', nd_cardiac: 'Warning: long catheter on the left lateral wall - risk of cardiac injury.', nd_wrong: 'Wrong side: no tension here.',
  tube_started: 'Chest drain started', neck_palpable: 'Cricothyroid membrane: palpable.', neck_impalpable: 'Cricothyroid membrane: cannot be felt (obesity / oedema). Use ultrasound or a vertical incision.', neck_marked: 'Membrane marked by ultrasound at {d} mm depth.',
  pocus_sliding: 'Lung sliding', pocus_present: 'present', pocus_absent: 'absent', pocus_point: 'lung point seen', pocus_cwt: 'Chest wall thickness', mm: 'mm',
  f_chest_rise_absent: 'Chest: no rise with the breaths', f_gurgling_epigastric: 'Gurgling over the stomach with each breath', f_abdomen_distended: 'Abdomen distended and tympanic',
  f_chest_normal: 'Chest: symmetrical, normal', f_chest_rise_reduced_R: 'Right hemithorax rises less', f_chest_rise_reduced_L: 'Left hemithorax rises less', f_breath_sounds_reduced_R: 'Right breath sounds reduced', f_breath_sounds_reduced_L: 'Left breath sounds reduced', f_breath_sounds_absent_R: 'Right breath sounds absent', f_breath_sounds_absent_L: 'Left breath sounds absent', f_crackles_R: 'Crackles at the right base', f_crackles_L: 'Crackles at the left base',
  f_percussion_hyperresonant_R: 'Right percussion hyperresonant', f_percussion_hyperresonant_L: 'Left percussion hyperresonant', f_trachea_deviated_L: 'Trachea deviated to the left', f_trachea_deviated_R: 'Trachea deviated to the right', f_neck_veins_distended: 'Neck veins distended', f_bagging_resistance: 'Increasing resistance to bagging / airway pressure',
  f_subcutaneous_emphysema: 'Subcutaneous emphysema (crepitus)', f_drain_bubbling: 'Drain: air bubbling', f_drain_swinging: 'Drain: swinging with respiration, no more air', f_drain_no_function: 'Drain: not functioning (malpositioned or kinked)', f_catheter_in_situ_patent: 'Catheter in place, patent', f_catheter_in_situ_blocked: 'Catheter in place but BLOCKED',
  crit_surgical: 'Surgical gesture criteria',
};
const SURG_FR = {
  hs_flank: 'Paroi thoracique latérale', sg_title: 'Gestes chirurgicaux', pr_other: 'Autres gestes',
  sg_exam: 'Examiner', sg_chest_exam: 'Examen du thorax', sg_pocus: 'Échographie pulmonaire (POCUS)', sg_neck_palp: 'Palper le cou', sg_neck_us: 'Échographie du cou (30 s)',
  sg_needle_h: 'Exsufflation à l\'aiguille', sg_side: 'Côté', sg_L: 'Gauche', sg_R: 'Droit', sg_site: 'Site', sg_len: 'Longueur du cathéter', sg_do_needle: 'Piquer',
  site_mcl2: '2e espace intercostal, ligne médio-claviculaire', site_mal5: '5e espace, ligne axillaire moyenne', site_aal5: '5e espace, ligne axillaire antérieure',
  sg_tube_h: 'Drain thoracique (thoracostomie)', sg_fr: 'Calibre du drain (Fr)', sg_do_tube: 'Poser le drain',
  sg_fona_h: 'Abord du cou en urgence (CICO)', sg_tech: 'Technique', tech_scalpel_bougie: 'Bistouri-bougie-sonde', tech_cannula: 'Canule (petit calibre)', sg_appr: 'Approche', appr_palpate: 'Ponction transversale de la membrane', appr_vertical: 'Incision verticale (repères non palpables)', sg_do_fona: 'Inciser maintenant',
  od_call_help: "Appeler à l'aide", od_declare_cico: 'Déclarer « intubation et oxygénation impossibles »',
  nd_hiss: "L'air sort en sifflant : la tension est levée.", nd_relieved: "Cathéter dans l'espace pleural, air évacué.", nd_noair: "Le cathéter a atteint la plèvre mais il n'y avait pas d'air de ce côté.", nd_short: "Le cathéter n'a pas atteint l'espace pleural (paroi trop épaisse pour cette longueur).", nd_cardiac: 'Attention : cathéter long sur la paroi latérale gauche - risque de lésion cardiaque.', nd_wrong: "Mauvais côté : pas de tension ici.",
  tube_started: 'Pose du drain commencée', neck_palpable: 'Membrane cricothyroïdienne : palpable.', neck_impalpable: 'Membrane cricothyroïdienne : non palpable (obésité / œdème). Échographie ou incision verticale.', neck_marked: 'Membrane repérée à l\'échographie, profondeur {d} mm.',
  pocus_sliding: 'Glissement pleural', pocus_present: 'présent', pocus_absent: 'absent', pocus_point: 'point poumon vu', pocus_cwt: 'Épaisseur de la paroi thoracique', mm: 'mm',
  f_chest_rise_absent: 'Thorax : ne se soulève pas', f_gurgling_epigastric: 'Gargouillement épigastrique à chaque insufflation', f_abdomen_distended: 'Abdomen distendu et tympanique',
  f_chest_normal: 'Thorax : symétrique, normal', f_chest_rise_reduced_R: "L'hémithorax droit se soulève moins", f_chest_rise_reduced_L: "L'hémithorax gauche se soulève moins", f_breath_sounds_reduced_R: 'Murmure vésiculaire droit diminué', f_breath_sounds_reduced_L: 'Murmure vésiculaire gauche diminué', f_breath_sounds_absent_R: 'Murmure vésiculaire droit aboli', f_breath_sounds_absent_L: 'Murmure vésiculaire gauche aboli', f_crackles_R: 'Crépitants à la base droite', f_crackles_L: 'Crépitants à la base gauche',
  f_percussion_hyperresonant_R: 'Tympanisme à droite', f_percussion_hyperresonant_L: 'Tympanisme à gauche', f_trachea_deviated_L: 'Trachée déviée vers la gauche', f_trachea_deviated_R: 'Trachée déviée vers la droite', f_neck_veins_distended: 'Veines jugulaires turgescentes', f_bagging_resistance: 'Résistance croissante au ballon / pression des voies aériennes',
  f_subcutaneous_emphysema: 'Emphysème sous-cutané (crépitation)', f_drain_bubbling: 'Drain : bulles d\'air', f_drain_swinging: 'Drain : oscille avec la respiration, plus d\'air', f_drain_no_function: 'Drain : non fonctionnel (mal placé ou coudé)', f_catheter_in_situ_patent: 'Cathéter en place, perméable', f_catheter_in_situ_blocked: 'Cathéter en place mais BOUCHÉ',
  crit_surgical: 'Critères des gestes chirurgicaux',
};
Object.assign(EN, SURG_EN); Object.assign(FR, SURG_FR);
const SCEN_FR_SURG = {
  tube_oeso: { title: 'Désaturation après une intubation préhospitalière', summary: "Homme de 58 ans (178 cm, 85 kg), intubé par l'équipe préhospitalière après une crise convulsive et ventilé en FiO2 100 %. Leur moniteur n'avait pas de capnographe. Depuis la transmission, il y a une minute, la SpO2 baisse. Déterminez où est la sonde et agissez.", learning: ["Branchez la capnographie sur tout patient intubé que vous prenez en charge, avant tout le reste : pas de courbe, mauvais endroit. Une sonde œsophagienne peut donner quelques petites courbes de CO2 qui s'épuisent aussitôt, à partir du gaz déjà présent dans l'estomac : c'est une courbe durable qui confirme la trachée, pas une ou deux ondes (PUMA 2022).", "L'examen clinique ne permet pas d'éliminer une intubation œsophagienne : un thorax qui ne se soulève pas, un silence auscultatoire et un gargouillement épigastrique l'évoquent, mais aucun signe clinique ne l'élimine. C'est le CO2 expiré durable qui l'élimine ; si la sonde n'est pas retirée d'emblée, il faut l'éliminer activement, et la recommandation accepte quatre moyens : nouvelle laryngoscopie, fibroscopie souple, échographie et détecteur œsophagien. Au fibroscope, cela veut dire les anneaux cartilagineux et la carène ; leur absence, une lumière collabée et plissée, c'est l'œsophage.", "Si le CO2 expiré durable ne peut pas être rétabli, ou si la saturation baisse, retirez la sonde et ventilez au masque facial ou avec un dispositif supra-glottique. C'est de la laisser en place pour réfléchir que meurent ces patients.", "Chaque insufflation dans une sonde œsophagienne gonfle l'estomac, ce qui finit en régurgitation et en inhalation : une raison de plus de ne pas continuer à ventiler pendant qu'on décide."] },
  tube_desat: { title: 'Désaturation chez un patient intubé (sonde trop enfoncée)', summary: "Femme de 64 ans (160 cm, 70 kg), intubée aux urgences il y a 20 min puis transférée sur le lit. Depuis le transfert la SpO2 baisse et l'hémithorax gauche se soulève à peine. Trouvez la cause au fibroscope et corrigez-la.", learning: ["Patient ventilé qui désature : DOPE - Déplacement (œsophage, trop profond, trop haut), Obstruction (sécrétions, coudure), Pneumothorax, Équipement. D'abord FiO2 1,0, puis regarder.", "Une sonde trop enfoncée passe dans la bronche souche droite : l'hémithorax gauche bouge à peine et la SpO2 chute. Le fibroscope montre l'absence de carène ou l'orifice du lobe supérieur droit au bout de la sonde.", "Retirer la sonde jusqu'à placer l'extrémité 2 à 6 cm au-dessus de la carène (repère optimal aux dents ≈ 0,1 x taille + 4 cm) et noter le nouveau repère.", "Aspirer les sécrétions par le fibroscope, faire des passages courts et garder une FiO2 élevée pendant que le fibroscope est dans la sonde."] },
  tension_ptx: { title: 'Pneumothorax sous tension chez un polytraumatisé ventilé', summary: "Homme de 31 ans, accident de moto, traumatisme thoracique droit, intubé sur place et ventilé. Depuis son arrivée, la pression artérielle baisse, la pression des voies aériennes monte et la SpO2 diminue. Trouvez la cause et levez-la avant l'arrêt cardiaque.", learning: ["Patient traumatisé ventilé, pression des voies aériennes en hausse, PA et SpO2 en baisse : pensez d'abord au pneumothorax sous tension, n'attendez pas la radiographie.", "Décomprimez du côté du murmure aboli : cathéter long (7-8 cm) au 5e espace intercostal axillaire antérieur/moyen, ou au 2e espace médio-claviculaire. L'épaisseur de la paroi augmente avec l'IMC et un cathéter de 5 cm échoue chez environ un adulte sur trois.", "L'aiguille n'est qu'un relais : faites suivre d'un drain thoracique de gros calibre. Un cathéter bouché laisse la tension revenir.", "Une tension à droite compromet la circulation plus tôt qu'une tension à gauche."] },
  cico: { title: "Intubation et oxygénation impossibles (IMC 36)", summary: "Femme de 56 ans (165 cm, 98 kg) pour laparotomie urgente, tout juste induite et curarisée. La laryngoscopie va échouer, le masque et le dispositif supraglottique ne ventilent pas, la SpO2 chute. Déclarez-le et réalisez un abord du cou en urgence.", learning: ["Plan A-B-C-D (DAS 2025) : plan A, vidéolaryngoscope, trois tentatives et une de plus seulement par un opérateur plus expérimenté ; plan B, trois tentatives au plus avec un dispositif supraglottique de deuxième génération ; plan C, une dernière tentative au masque, avec canules et à deux personnes ; puis déclarez la CICO à voix haute et passez au cou - ne vous acharnez pas sur la bouche pendant que la SpO2 baisse.", "Bistouri (n° 10), bougie, sonde de 6,0 mm : extension maximale du cou, curarisation complète, aspiration prête ; ponction à travers la membrane cricothyroïdienne, rotation de la lame, glisser la bougie, descendre la sonde sur la bougie, puis confirmer à la capnographie. Repères non palpables : d'abord une incision verticale médiane, dissection mousse, puis la membrane. En cas d'échec : sonde plus petite, agrandir l'incision, changer de position ou d'opérateur.", "La palpation retrouve la membrane chez seulement 4 femmes obèses sur 10 : repérez-la à l'échographie avant l'induction si vous attendez une voie aérienne difficile.", "Une canule étroite exige une source haute pression et une voie d'expiration ; avec une obstruction haute complète elle expose au barotraumatisme (pneumothorax sous tension)."] },
};
Object.assign(SCEN_FR, SCEN_FR_SURG);
let lang = 'en';
export const getLang = () => lang;
export function setLang(l) { lang = l === 'fr' ? 'fr' : 'en'; try { localStorage.setItem('tbl.lang', lang); } catch { /* storage may be unavailable */ } document.documentElement.lang = lang; document.title = `${t('app')} - ${t('tagline')}`; }
export function initLang() { let l = 'en'; try { l = localStorage.getItem('tbl.lang') || ((navigator.language || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en'); } catch { /* ignore */ } setLang(l); }
// Start screen with eight sections, patient chooser, progress and instructor mode
Object.assign(EN, {
  sec_skills_sub: 'Practise one clinical procedure at a time', sec_resus: 'Resuscitation', sec_resus_sub: 'Cardiac arrest training: the cause matters',
  sec_chal: 'Clinical challenges', sec_chal_sub: 'Stabilise and diagnose complete patients',
  sec_inf: 'Infectiology', sec_inf_sub: 'Ward cases over days: cultures, antibiograms, stewardship',
  sec_echo: 'Focused echocardiography', sec_echo_sub: 'Views, measurements and the ICU echo, step by step',
  sec_prog: 'My progress', sec_prog_sub: 'Level, skill profile, history and achievements',
  sec_inst: 'Instructor mode', sec_inst_sub: 'Free teaching with every instructor control',
  soon: 'Coming soon', soon_sources: 'Evidence it will be built on',
  resus_text: 'Scored cardiac arrest cases. You can change the patient: sex, body shape, age and size change the physiology.',
  chal_text: 'Scored cases on complete patients: airway, trauma, anaesthesia. Each case comes with its own patient; you may change it.',
  inf_plan: 'Ward patients followed over several simulated days: you take cultures, read the Gram stain and the antibiogram, start empirical treatment, then narrow, switch to oral or stop it.',
  inf_items: ['Cultures and Gram stain at the right time, before antibiotics when it is safe', 'Antibiograms read with clinical breakpoints (S / I / R)', 'Empirical choice, de-escalation, duration and stewardship scoring'],
  inf_sources: ['EUCAST clinical breakpoint tables v16.1 (2026) and their dosage sheet', 'Surviving Sepsis Campaign guidelines 2026 (Prescott et al., Intensive Care Med 2026)', 'IDSA/SHEA guideline on antibiotic stewardship programmes (Barlam et al., Clin Infect Dis 2016)', 'Community-acquired pneumonia: ATS/IDSA 2019 (Metlay et al.), its ATS update of 2025 (Jones et al.) and SPILF/SPLF 2025 (Dinh et al.)', 'IDSA/ESCMID 2026 consensus on S. aureus bacteraemia; IDSA 2026 guidance on resistant Gram-negative infections', 'BALANCE trial (7 vs 14 days for bloodstream infection, N Engl J Med 2025)', 'Not used: the WHO AWaRe antibiotic book (2022) - its full text could not be retrieved, so no AWaRe category is shown or scored'],
  echo_plan: 'Focused cardiac ultrasound on the simulated patient: find each view, measure, and answer the bedside question (pump, filling, pericardium, right heart).',
  echo_items: ['Parasternal long and short axis, apical four-chamber, subcostal and IVC views', 'Measurements: LVEF estimate, TAPSE, IVC diameter and collapse, pericardial effusion', 'ICU echo protocol step by step, linked to the live haemodynamics'],
  echo_sources: ['International evidence-based recommendations for focused cardiac ultrasound (Via et al., J Am Soc Echocardiogr 2014)', 'ASE/EACVI recommendations for cardiac chamber quantification (Lang et al., 2015)', 'ASE guidelines for the echocardiographic assessment of the right heart (Mukherjee et al., 2025)', 'IVC size and right atrial pressure under mechanical ventilation (Jue et al., J Am Soc Echocardiogr 1992)', 'ASE recommendations for LV diastolic function (Nagueh et al., 2025)'],
  who_patient: 'Who is the patient?', body_shape: 'Body shape',
  shape_under: 'Underweight', shape_normal: 'Normal', shape_over: 'Overweight', shape_obese: 'Obese', shape_morbid: 'Severe obesity',
  area_resus: 'Resuscitation', area_chal: 'Challenges', area_skills: 'Skills', area_lab: 'Physiology lab',
  prog_level: 'Level {n}', prog_xp: '{xp} XP · {next} to the next level', prog_profile: 'Skill profile', prog_cases: '{n} done',
  prog_meanbest: 'mean {m} · best {b}', prog_ach: 'Achievements', prog_hist: 'History', prog_empty: 'Nothing yet: finish a case or a guided procedure.',
  a2hs_hint: 'For a full-screen view, add Tidal Lab to your Home Screen: Share, then Add to Home Screen.',
  rev_title: 'Practise again', rev_again: 'Last time {p}: worth another go', rev_refresh: '{p}, {d} days ago: time for a refresher', rev_go: 'Start', rev_due: '{n} to practise again',
  prog_local: 'Kept in this browser only. Scores come from the case debrief (server-verified when online) and from guided procedures.',
  prog_export: 'Export (JSON)', prog_clear: 'Clear history', prog_clear_q: 'Delete your whole progress history in this browser? This cannot be undone.',
  ach_first: 'First case', ach_first_d: 'Finish any case or guided procedure',
  ach_five: 'Getting going', ach_five_d: 'Finish 5 cases or procedures',
  ach_twenty: 'Regular', ach_twenty_d: 'Finish 20 cases or procedures',
  ach_excellent: 'Excellent', ach_excellent_d: 'Score 90% or more',
  ach_resus80: 'Life saver', ach_resus80_d: 'Score 80% or more in a resuscitation case',
  ach_allskills: 'All skills', ach_allskills_d: 'Complete every guided procedure with at least 60%',
  ach_allchal: 'Every challenge', ach_allchal_d: 'Attempt every clinical challenge',
  ach_verified: 'Verified', ach_verified_d: 'A score replayed and confirmed by the server',
  ach_bodies: 'Every body', ach_bodies_d: 'Treat 4 different patient types (sex and body shape)',
  inst_text: 'Run any case or free play with the hidden physiology shown. Choose the patient, then start.',
  inst_pick: 'Pick a case below (or none for free play).',
  inst_sessions: 'Learner sessions on this server', inst_token: 'Needs the server started with API_TOKEN; paste the token here (kept for this page only).',
  inst_load: 'Load', inst_disabled: 'The server has no API_TOKEN: the session list is disabled.', inst_badtoken: 'Wrong token.', inst_none: 'No sessions yet.',
});
Object.assign(FR, {
  sec_skills_sub: 'Un geste clinique à la fois', sec_resus: 'Réanimation', sec_resus_sub: "Arrêt cardiaque : la cause compte",
  sec_chal: 'Défis cliniques', sec_chal_sub: 'Stabiliser et diagnostiquer des patients complets',
  sec_inf: 'Infectiologie', sec_inf_sub: 'Patients de service sur plusieurs jours : prélèvements, antibiogrammes, bon usage',
  sec_echo: 'Échocardiographie ciblée', sec_echo_sub: "Coupes, mesures et l'écho de réanimation, pas à pas",
  sec_prog: 'Ma progression', sec_prog_sub: 'Niveau, profil de compétences, historique et succès',
  sec_inst: 'Mode formateur', sec_inst_sub: 'Enseignement libre avec toutes les commandes du formateur',
  soon: 'Bientôt', soon_sources: "Données sur lesquelles il s'appuiera",
  resus_text: "Cas notés d'arrêt cardiaque. Vous pouvez modifier le patient : sexe, morphologie, âge et taille changent la physiologie.",
  chal_text: 'Cas notés sur des patients complets : voies aériennes, trauma, anesthésie. Chaque cas a son propre patient ; vous pouvez le modifier.',
  inf_plan: "Patients suivis sur plusieurs jours simulés : prélèvements, lecture du Gram et de l'antibiogramme, traitement probabiliste, puis désescalade, relais oral ou arrêt.",
  inf_items: ['Prélèvements et Gram au bon moment, avant les antibiotiques quand c\'est possible', 'Antibiogrammes lus avec les concentrations critiques (S / I / R)', 'Choix probabiliste, désescalade, durée et score de bon usage'],
  inf_sources: ['Tables de concentrations critiques EUCAST v16.1 (2026) et leur feuille de posologies', 'Recommandations Surviving Sepsis Campaign 2026 (Prescott et al., Intensive Care Med 2026)', 'Recommandation IDSA/SHEA sur les programmes de bon usage (Barlam et al., Clin Infect Dis 2016)', 'Pneumonie communautaire : ATS/IDSA 2019 (Metlay et al.), sa mise à jour ATS 2025 (Jones et al.) et SPILF/SPLF 2025 (Dinh et al.)', 'Consensus IDSA/ESCMID 2026 sur la bactériémie à S. aureus ; recommandations IDSA 2026 sur les Gram négatif résistants', 'Essai BALANCE (7 contre 14 jours pour les bactériémies, N Engl J Med 2025)', "Non utilisé : le livre AWaRe de l'OMS (2022), dont le texte intégral n'a pas pu être consulté ; aucune catégorie AWaRe n'est affichée ni notée"],
  echo_plan: "Échographie cardiaque ciblée sur le patient simulé : trouver chaque coupe, mesurer et répondre à la question clinique (pompe, remplissage, péricarde, cœur droit).",
  echo_items: ['Coupes parasternales grand et petit axe, apicale 4 cavités, sous-costale et VCI', 'Mesures : FEVG estimée, TAPSE, diamètre et collapsus de la VCI, épanchement péricardique', "Protocole d'écho de réanimation pas à pas, relié à l'hémodynamique en direct"],
  echo_sources: ['Recommandations internationales fondées sur les preuves pour l\'échographie cardiaque ciblée (Via et al., J Am Soc Echocardiogr 2014)', 'Recommandations ASE/EACVI de quantification des cavités (Lang et al., 2015)', 'Recommandations ASE sur l\'évaluation du cœur droit (Mukherjee et al., 2025)', 'Taille de la VCI et pression de l\'oreillette droite sous ventilation mécanique (Jue et al., J Am Soc Echocardiogr 1992)', 'Recommandations ASE sur la fonction diastolique du VG (Nagueh et al., 2025)'],
  who_patient: 'Qui est le patient ?', body_shape: 'Morphologie',
  shape_under: 'Maigreur', shape_normal: 'Normale', shape_over: 'Surpoids', shape_obese: 'Obésité', shape_morbid: 'Obésité sévère',
  area_resus: 'Réanimation', area_chal: 'Défis', area_skills: 'Gestes', area_lab: 'Labo de physiologie',
  prog_level: 'Niveau {n}', prog_xp: '{xp} XP · {next} avant le niveau suivant', prog_profile: 'Profil de compétences', prog_cases: '{n} faits',
  prog_meanbest: 'moyenne {m} · meilleur {b}', prog_ach: 'Succès', prog_hist: 'Historique', prog_empty: 'Rien pour l\'instant : terminez un cas ou un geste guidé.',
  a2hs_hint: 'Pour un affichage plein écran, ajoutez Tidal Lab à l\'écran d\'accueil : Partager, puis Sur l\'écran d\'accueil.',
  rev_title: 'À refaire', rev_again: 'Dernière fois {p} : à retenter', rev_refresh: '{p}, il y a {d} jours : petit rappel', rev_go: 'Commencer', rev_due: '{n} à refaire',
  prog_local: 'Conservé dans ce navigateur uniquement. Les scores viennent du débriefing (vérifié par le serveur en ligne) et des gestes guidés.',
  prog_export: 'Exporter (JSON)', prog_clear: 'Effacer l\'historique', prog_clear_q: 'Supprimer tout votre historique de progression dans ce navigateur ? Action irréversible.',
  ach_first: 'Premier cas', ach_first_d: 'Terminer un cas ou un geste guidé',
  ach_five: 'C\'est parti', ach_five_d: 'Terminer 5 cas ou gestes',
  ach_twenty: 'Habitué', ach_twenty_d: 'Terminer 20 cas ou gestes',
  ach_excellent: 'Excellent', ach_excellent_d: 'Obtenir 90 % ou plus',
  ach_resus80: 'Sauveteur', ach_resus80_d: 'Obtenir 80 % ou plus en réanimation',
  ach_allskills: 'Tous les gestes', ach_allskills_d: 'Réussir chaque geste guidé avec au moins 60 %',
  ach_allchal: 'Tous les défis', ach_allchal_d: 'Tenter chaque défi clinique',
  ach_verified: 'Vérifié', ach_verified_d: 'Un score rejoué et confirmé par le serveur',
  ach_bodies: 'Tous les patients', ach_bodies_d: 'Soigner 4 types de patients différents (sexe et morphologie)',
  inst_text: 'Lancez n\'importe quel cas ou le mode libre avec la physiologie cachée visible. Choisissez le patient, puis démarrez.',
  inst_pick: 'Choisissez un cas ci-dessous (ou aucun pour le mode libre).',
  inst_sessions: 'Sessions des apprenants sur ce serveur', inst_token: 'Nécessite un serveur lancé avec API_TOKEN ; collez le jeton ici (gardé pour cette page uniquement).',
  inst_load: 'Charger', inst_disabled: "Le serveur n'a pas d'API_TOKEN : la liste des sessions est désactivée.", inst_badtoken: 'Jeton incorrect.', inst_none: 'Aucune session pour l\'instant.',
});

// Focused echocardiography (echo.js): the exercise window, report choices, guideline reminders
Object.assign(EN, {
  echo_text: 'A patient, a probe and five views. Place the probe on the chest, find PLAX, PSAX, apical four-chamber, subcostal and IVC, measure, then report what limits the circulation.',
  soon_sources_echo: 'Evidence (normal values and cut-offs)', area_echo: 'Echo',
  ec_title: 'Focused echocardiography', ec_close: 'Close the echo', ec_open: 'Focused echo (probe)', ec_image: 'Ultrasound image',
  ec_hint: 'Drag on the chest to move the probe · Q / E turn · W / S tilt · arrows slide · F freeze · Enter saves the clip',
  ec_freeze: 'Freeze', ec_live: 'Live', ec_cine: 'Cine loop', ec_mmode: 'M-mode', ec_sniff: 'Sniff', ec_sniff_t: 'Ask the patient to sniff (IVC collapse)', ec_save: 'Save clip',
  ec_rotate: 'Marker', ec_rot_l: 'Turn anticlockwise', ec_rot_r: 'Turn clockwise', ec_tilt: 'Tilt', ec_windows: 'Windows', ec_w_para: 'Parasternal', ec_w_apex: 'Apical', ec_w_sub: 'Subcostal',
  ec_place: 'Place the probe on the chest', ec_adjust: 'Partial view ({q} %): slide, turn or tilt', ec_no_window: 'No acoustic window: ribs and lung', ec_no_image: 'No usable image to save',
  ec_saved: 'Clip saved: {v} ({q} %)', ec_saved_poor: 'Clip saved but not diagnostic ({q} %): improve the view', ec_sniff_no: 'Not possible: the patient cannot sniff (ventilated or unconscious)', ec_sniff_go: 'The patient sniffs',
  ec_cal: 'Caliper', ec_cal_first: 'Freeze, then click the first point', ec_cal_second: 'Click the second point', ec_cal_help: 'Freeze the image (or the M-mode trace), click two points, then record the distance as a measurement. Use the cine slider to pick end-diastole (just after the R wave).',
  ec_ef_eye: 'Eyeball EF', ec_ef_rec: 'Record EF estimate', ec_recorded: 'Recorded', ec_none: 'nothing yet', ec_norms: 'Reference values',
  ec_m_lvef: 'LVEF', ec_m_lvedd: 'LV end-diastolic diameter', ec_m_tapse: 'TAPSE', ec_m_rv_basal: 'RV basal diameter', ec_m_effusion: 'Effusion (diastole)', ec_m_ivc_max: 'IVC maximum', ec_m_ivc_min: 'IVC minimum (sniff)',
  ec_n_ef: 'LVEF (Lang 2015): men 52-72 %, women 54-74 %; mildly reduced 41-51 % (men) / 41-53 % (women), moderately 30-40 %, severely < 30 %.',
  ec_n_tapse: 'TAPSE <= 17 mm: RV systolic dysfunction (ASE 2025).',
  ec_n_rv: 'RV basal diameter >= 41 mm or mid diameter >= 35 mm: dilated RV (ASE 2025).',
  ec_n_ivc: 'IVC <= 21 mm collapsing >= 50 % with a sniff: RA about 3 mmHg; > 21 mm collapsing < 50 %: about 15 mmHg; otherwise 8 mmHg (ASE 2025).',
  ec_n_vent: 'Under positive-pressure ventilation IVC collapse cannot estimate RA pressure (ASE 2025); an IVC <= 12 mm suggests RA <= 10 mmHg (Jue 1992).',
  ec_tab_proto: 'Protocol', ec_tab_meas: 'Measure', ec_tab_rep: 'Report', ec_tab_pt: 'Patient', ec_rr: 'RR', ec_pt_m: 'Man', ec_pt_f: 'Woman', ec_pt_y: 'y', ec_pt_vitals: 'Vital signs', ec_pt_start: 'echo start', ec_pt_now: 'now', ec_pt_labs: 'Laboratory', ec_pt_nolab: 'No result yet: order one below (blood gas 3 min, central lab 45 min).', ec_pt_nomon: 'The monitor is not connected: no vital signs.', rz_label: 'Drag to resize (double-click resets)',
  ec_proto_note: 'Systematic FoCUS protocol (Via 2014): five views, each target seen in at least two views when possible. Probe positions are teaching guides.',
  ec_v_plax: 'Parasternal long axis', ec_v_psax: 'Parasternal short axis', ec_v_a4c: 'Apical four-chamber', ec_v_subcostal: 'Subcostal four-chamber', ec_v_ivc: 'Subcostal IVC',
  ec_how_plax: 'Left of the sternum, 3rd-4th intercostal space; marker toward the right shoulder (about 315°), beam almost perpendicular.',
  ec_how_psax: 'Same window; turn 90° clockwise so the marker points to the left shoulder (about 45°).',
  ec_how_a4c: 'Apex: 5th intercostal space between the mid-clavicular and anterior axillary lines; marker to the patient\'s left (90°), aim toward the right shoulder (tilt about 35°).',
  ec_how_subcostal: 'Just below the xiphoid; marker to the patient\'s left (90°), probe flattened under the ribs (tilt about 65°).',
  ec_how_ivc: 'From the subcostal view turn the marker toward the head (0°) and follow the IVC into the right atrium (tilt about 45°).',
  ec_how_rep: 'Grade LV function, RV size, RA pressure from the IVC and the pericardium, then name the mechanism.',
  ec_look_plax: 'Look: LV size and function (eyeball the EF), effusion behind the posterior wall.',
  ec_look_psax: 'Look: a round LV contracting evenly; a D-shaped septum means RV pressure overload.',
  ec_look_a4c: 'Look: RV versus LV size, RV basal diameter; M-mode through the lateral tricuspid annulus for TAPSE.',
  ec_look_subcostal: 'Look: effusion between liver and RV; right atrial collapse in systole, RV collapse in diastole.',
  ec_look_ivc: 'Look: IVC diameter just before the right atrium at end-expiration, and its collapse with a sniff (M-mode).',
  ec_r_lv: 'LV systolic function', ec_r_rv: 'Right ventricle', ec_r_rap: 'RA pressure from the IVC', ec_r_peri: 'Pericardium', ec_r_dx: 'Mechanism',
  ec_r_lv_hyperkinetic: 'Hyperkinetic', ec_r_lv_normokinetic: 'Normokinetic', ec_r_lv_hypokinetic: 'Hypokinetic', ec_r_lv_severely_hypokinetic: 'Severely hypokinetic',
  ec_r_rv_normal: 'Normal size and function', ec_r_rv_dilated: 'Dilated / dysfunctional',
  ec_r_rap_3: 'About 3 mmHg (0-5)', ec_r_rap_8: 'About 8 mmHg (5-10)', ec_r_rap_15: 'About 15 mmHg (10-20)', ec_r_rap_na: 'Not assessable (ventilated)',
  ec_r_peri_none: 'No effusion', ec_r_peri_effusion: 'Effusion, no tamponade signs', ec_r_peri_tamponade: 'Effusion with tamponade signs',
  ec_r_dx_normal: 'No shock pattern', ec_r_dx_hypovolaemia: 'Hypovolaemia', ec_r_dx_lv_failure: 'LV systolic failure', ec_r_dx_tamponade: 'Cardiac tamponade', ec_r_dx_rv_failure: 'RV failure (pressure overload)',
  ec_r_submit: 'Save the report', ec_r_incomplete: 'Answer every line first.', ec_r_saved: 'Echo report saved', ec_r_done: 'Report saved.', ec_finish: 'Finish and see the score', ec_bp: 'BP',
});
Object.assign(FR, {
  echo_text: "Un patient, une sonde et cinq coupes. Posez la sonde sur le thorax, trouvez la parasternale grand axe et petit axe, l'apicale 4 cavités, la sous-costale et la VCI, mesurez, puis concluez sur ce qui limite la circulation.",
  soon_sources_echo: 'Sources (valeurs normales et seuils)', area_echo: 'Écho',
  ec_title: 'Échocardiographie ciblée', ec_close: "Fermer l'écho", ec_open: 'Écho ciblée (sonde)', ec_image: 'Image échographique',
  ec_hint: 'Glissez sur le thorax pour déplacer la sonde · Q / E tourner · W / S incliner · flèches glisser · F figer · Entrée enregistre la boucle',
  ec_freeze: 'Figer', ec_live: 'Direct', ec_cine: 'Boucle ciné', ec_mmode: 'Mode TM', ec_sniff: 'Sniff', ec_sniff_t: 'Demander au patient de renifler (collapsus de la VCI)', ec_save: 'Enregistrer',
  ec_rotate: 'Repère', ec_rot_l: 'Tourner (anti-horaire)', ec_rot_r: 'Tourner (horaire)', ec_tilt: 'Inclinaison', ec_windows: 'Fenêtres', ec_w_para: 'Parasternale', ec_w_apex: 'Apicale', ec_w_sub: 'Sous-costale',
  ec_place: 'Posez la sonde sur le thorax', ec_adjust: 'Coupe partielle ({q} %) : glissez, tournez ou inclinez', ec_no_window: "Pas de fenêtre acoustique : côtes et poumon", ec_no_image: "Pas d'image exploitable à enregistrer",
  ec_saved: 'Boucle enregistrée : {v} ({q} %)', ec_saved_poor: 'Boucle enregistrée mais non diagnostique ({q} %) : améliorez la coupe', ec_sniff_no: 'Impossible : le patient ne peut pas renifler (ventilé ou inconscient)', ec_sniff_go: 'Le patient renifle',
  ec_cal: 'Compas', ec_cal_first: 'Figez, puis cliquez le premier point', ec_cal_second: 'Cliquez le second point', ec_cal_help: "Figez l'image (ou le tracé TM), cliquez deux points, puis enregistrez la distance comme mesure. Le curseur ciné permet de choisir la télédiastole (juste après l'onde R).",
  ec_ef_eye: 'FEVG visuelle', ec_ef_rec: "Enregistrer l'estimation", ec_recorded: 'Mesures enregistrées', ec_none: 'rien pour l\'instant', ec_norms: 'Valeurs de référence',
  ec_m_lvef: 'FEVG', ec_m_lvedd: 'Diamètre télédiastolique du VG', ec_m_tapse: 'TAPSE', ec_m_rv_basal: 'Diamètre basal du VD', ec_m_effusion: 'Épanchement (diastole)', ec_m_ivc_max: 'VCI maximale', ec_m_ivc_min: 'VCI minimale (sniff)',
  ec_n_ef: 'FEVG (Lang 2015) : hommes 52-72 %, femmes 54-74 % ; légèrement altérée 41-51 % (hommes) / 41-53 % (femmes), modérément 30-40 %, sévèrement < 30 %.',
  ec_n_tapse: 'TAPSE <= 17 mm : dysfonction systolique du VD (ASE 2025).',
  ec_n_rv: 'Diamètre basal du VD >= 41 mm ou médian >= 35 mm : VD dilaté (ASE 2025).',
  ec_n_ivc: 'VCI <= 21 mm avec collapsus >= 50 % au sniff : POD environ 3 mmHg ; > 21 mm avec collapsus < 50 % : environ 15 mmHg ; sinon 8 mmHg (ASE 2025).',
  ec_n_vent: 'En ventilation en pression positive, le collapsus de la VCI ne permet pas d\'estimer la POD (ASE 2025) ; une VCI <= 12 mm évoque une POD <= 10 mmHg (Jue 1992).',
  ec_tab_proto: 'Protocole', ec_tab_meas: 'Mesures', ec_tab_rep: 'Compte rendu', ec_tab_pt: 'Patient', ec_rr: 'FR', ec_pt_m: 'Homme', ec_pt_f: 'Femme', ec_pt_y: 'ans', ec_pt_vitals: 'Constantes', ec_pt_start: 'début écho', ec_pt_now: 'maintenant', ec_pt_labs: 'Biologie', ec_pt_nolab: 'Aucun résultat : prescrivez ci-dessous (gaz du sang 3 min, laboratoire central 45 min).', ec_pt_nomon: "Le scope n'est pas branché : pas de constantes.", rz_label: 'Glisser pour redimensionner (double-clic : taille par défaut)',
  ec_proto_note: "Protocole FoCUS systématique (Via 2014) : cinq coupes, chaque cible vue dans au moins deux coupes si possible. Les positions de sonde sont des repères pédagogiques.",
  ec_v_plax: 'Parasternale grand axe', ec_v_psax: 'Parasternale petit axe', ec_v_a4c: 'Apicale 4 cavités', ec_v_subcostal: 'Sous-costale 4 cavités', ec_v_ivc: 'Sous-costale VCI',
  ec_how_plax: 'À gauche du sternum, 3e-4e espace intercostal ; repère vers l\'épaule droite (environ 315°), faisceau presque perpendiculaire.',
  ec_how_psax: 'Même fenêtre ; tournez de 90° dans le sens horaire, repère vers l\'épaule gauche (environ 45°).',
  ec_how_a4c: "Apex : 5e espace intercostal entre ligne médioclaviculaire et axillaire antérieure ; repère vers la gauche du patient (90°), visez l'épaule droite (inclinaison environ 35°).",
  ec_how_subcostal: "Juste sous l'appendice xiphoïde ; repère vers la gauche du patient (90°), sonde à plat sous les côtes (inclinaison environ 65°).",
  ec_how_ivc: "Depuis la sous-costale, tournez le repère vers la tête (0°) et suivez la VCI jusqu'à l'oreillette droite (inclinaison environ 45°).",
  ec_how_rep: 'Gradez la fonction du VG, la taille du VD, la POD par la VCI et le péricarde, puis nommez le mécanisme.',
  ec_look_plax: "À voir : taille et fonction du VG (FEVG visuelle), épanchement en arrière de la paroi postérieure.",
  ec_look_psax: 'À voir : VG rond se contractant de façon homogène ; un septum en D signe une surcharge de pression du VD.',
  ec_look_a4c: "À voir : taille du VD par rapport au VG, diamètre basal du VD ; mode TM sur l'anneau tricuspide latéral pour le TAPSE.",
  ec_look_subcostal: "À voir : épanchement entre foie et VD ; collapsus de l'oreillette droite en systole, du VD en diastole.",
  ec_look_ivc: "À voir : diamètre de la VCI juste avant l'oreillette droite en fin d'expiration, et son collapsus au sniff (mode TM).",
  ec_r_lv: 'Fonction systolique du VG', ec_r_rv: 'Ventricule droit', ec_r_rap: 'POD estimée par la VCI', ec_r_peri: 'Péricarde', ec_r_dx: 'Mécanisme',
  ec_r_lv_hyperkinetic: 'Hyperkinétique', ec_r_lv_normokinetic: 'Normokinétique', ec_r_lv_hypokinetic: 'Hypokinétique', ec_r_lv_severely_hypokinetic: 'Sévèrement hypokinétique',
  ec_r_rv_normal: 'Taille et fonction normales', ec_r_rv_dilated: 'Dilaté / dysfonctionnel',
  ec_r_rap_3: 'Environ 3 mmHg (0-5)', ec_r_rap_8: 'Environ 8 mmHg (5-10)', ec_r_rap_15: 'Environ 15 mmHg (10-20)', ec_r_rap_na: 'Non évaluable (ventilé)',
  ec_r_peri_none: "Pas d'épanchement", ec_r_peri_effusion: 'Épanchement sans signe de tamponnade', ec_r_peri_tamponade: 'Épanchement avec signes de tamponnade',
  ec_r_dx_normal: 'Pas de profil de choc', ec_r_dx_hypovolaemia: 'Hypovolémie', ec_r_dx_lv_failure: 'Défaillance systolique du VG', ec_r_dx_tamponade: 'Tamponnade', ec_r_dx_rv_failure: 'Défaillance du VD (surcharge de pression)',
  ec_r_submit: 'Enregistrer le compte rendu', ec_r_incomplete: "Répondez d'abord à chaque ligne.", ec_r_saved: "Compte rendu d'écho enregistré", ec_r_done: 'Compte rendu enregistré.', ec_finish: 'Terminer et voir le score', ec_bp: 'PA',
});
/** Key points shared by the four echo cases (ECHO_LEARN in scenarios.js). */
const ECHO_LEARN_FR = ["L'écho ciblée est qualitative ou semi-quantitative : classez le VG en hyperkinétique, normokinétique, hypokinétique ou sévèrement hypokinétique, et regardez chaque cible dans au moins deux coupes (Via 2014).",
  "VCI (ventilation spontanée) : <= 21 mm et collapsus >= 50 % au sniff = POD environ 3 mmHg ; > 21 mm et collapsus < 50 % = environ 15 mmHg ; sinon 8 mmHg (ASE 2025). En ventilation en pression positive, le collapsus ne permet pas d'estimer la POD."];
Object.assign(SCEN_FR, {
  echo_hypovolaemia: { title: 'Écho ciblée : hypotension après une hémorragie digestive', summary: "Homme de 46 ans, deux hématémèses ce matin. Pâle, tachycarde, en ventilation spontanée. Faites une écho ciblée : cinq coupes, des mesures, et dites pourquoi il est en choc.", learning: ["Profil hypovolémique : ventricules petits et hyperkinétiques, VCI petite (< 10 mm) et compliante chez un patient en ventilation spontanée (Via 2014).", ...ECHO_LEARN_FR] },
  echo_lv_failure: { title: 'Écho ciblée : essoufflée, mains froides', summary: "Femme de 68 ans aux antécédents d'infarctus antérieur, essoufflée et froide. Trouvez les cinq coupes, estimez la fraction d'éjection et dites ce qui limite sa circulation.", learning: ["FEVG selon Lang 2015 : normale 54-74 % chez la femme (52-72 % chez l'homme), légèrement altérée 41-53 (41-51), modérément 30-40, sévèrement < 30 %.", ...ECHO_LEARN_FR] },
  echo_tamponade: { title: 'Écho ciblée : tachycardie et turgescence jugulaire', summary: "Homme de 55 ans suivi pour un cancer du poumon, de plus en plus essoufflé depuis une semaine, tachycarde avec turgescence jugulaire. Regardez le péricarde et le cœur droit, mesurez et décidez.", learning: ["Tamponnade en 2D : collapsus systolique de l'oreillette droite et collapsus diastolique du ventricule droit (Via 2014).", "Le traitement est le drainage (péricardiocentèse), pas davantage de remplissage.", ...ECHO_LEARN_FR] },
  echo_rv: { title: 'Écho ciblée : dyspnée brutale après une chirurgie', summary: "Homme de 61 ans, J6 d'une prothèse de hanche, brutalement essoufflé et tachycarde. Regardez le ventricule droit aussi attentivement que le gauche, mesurez le TAPSE et décidez.", learning: ["Surcharge de pression aiguë du VD : diamètre basal >= 41 mm, TAPSE <= 17 mm (ASE 2025), septum aplati (VG en D) et VG sous-rempli, hyperkinétique.", ...ECHO_LEARN_FR] },
});

// ---------------------------------------------------------------- infectiology ward (src/web/ward.js)
const ABX_EN = { amoxicillin: 'Amoxicillin', amoxiclav: 'Amoxicillin-clavulanate', flucloxacillin: 'Flucloxacillin', piptazo: 'Piperacillin-tazobactam', cefazolin: 'Cefazolin', cefuroxime: 'Cefuroxime', ceftriaxone: 'Ceftriaxone', cefotaxime: 'Cefotaxime', ceftazidime: 'Ceftazidime', cefepime: 'Cefepime', ertapenem: 'Ertapenem', meropenem: 'Meropenem', ciprofloxacin: 'Ciprofloxacin', levofloxacin: 'Levofloxacin', moxifloxacin: 'Moxifloxacin', gentamicin: 'Gentamicin', amikacin: 'Amikacin', tmpsmx: 'Trimethoprim-sulfamethoxazole', vancomycin: 'Vancomycin', clarithromycin: 'Clarithromycin', ampicillin: 'Ampicillin', benzylpenicillin: 'Benzylpenicillin', cefoxitin: 'Cefoxitin', clindamycin: 'Clindamycin', linezolid: 'Linezolid', daptomycin: 'Daptomycin', rifampicin: 'Rifampicin' };
const ABX_FR = { amoxicillin: 'Amoxicilline', amoxiclav: 'Amoxicilline-acide clavulanique', flucloxacillin: 'Flucloxacilline', piptazo: 'Pipéracilline-tazobactam', cefazolin: 'Céfazoline', cefuroxime: 'Céfuroxime', ceftriaxone: 'Ceftriaxone', cefotaxime: 'Céfotaxime', ceftazidime: 'Ceftazidime', cefepime: 'Céfépime', ertapenem: 'Ertapénem', meropenem: 'Méropénem', ciprofloxacin: 'Ciprofloxacine', levofloxacin: 'Lévofloxacine', moxifloxacin: 'Moxifloxacine', gentamicin: 'Gentamicine', amikacin: 'Amikacine', tmpsmx: 'Triméthoprime-sulfaméthoxazole', vancomycin: 'Vancomycine', clarithromycin: 'Clarithromycine', ampicillin: 'Ampicilline', benzylpenicillin: 'Benzylpénicilline', cefoxitin: 'Céfoxitine', clindamycin: 'Clindamycine', linezolid: 'Linézolide', daptomycin: 'Daptomycine', rifampicin: 'Rifampicine' };
const INF_EN = {
  ...Object.fromEntries(Object.entries(ABX_EN).map(([k, v]) => ['abx_' + k, v])),
  bp_amoxiclav_iv: 'Amoxicillin-clavulanate iv', bp_amoxiclav_po: 'Amoxicillin-clavulanate oral', bp_amoxicillin_po: 'Amoxicillin oral', bp_cefuroxime_iv: 'Cefuroxime iv', bp_cefoxitin: 'Cefoxitin (methicillin screen)',
  tab_ward: 'Ward', area_inf: 'Infectiology', kind_ACLS: 'ACLS', kind_Anaesthesia: 'Anaesthesia', kind_Emergency: 'Emergency', kind_Trauma: 'Trauma', kind_Echo: 'Echo', kind_Infectiology: 'Infectiology', inf_text: 'Ward patients followed over several simulated days. Take cultures, start treatment, read the Gram stain and the antibiogram against the EUCAST breakpoints, then narrow, switch to oral and stop on time. Each case is scored on stewardship. The patient chooser sets the body: weight-based doses and fluid volumes follow it.',
  wd_none: 'This case has no ward course.', wd_clock: 'Day {d}, {hh}:00', wd_hours: 'hour {h} since admission', wd_advance: 'Advance time', wd_morning: 'Next morning 08:00',
  wd_patient: '{sex}, {age} y, {h} cm, {w} kg (BMI {bmi}, ideal body weight {ibw} kg)',
  wd_obs: 'Observations', wd_temp: 'Temperature', wd_hr: 'Heart rate', wd_rr: 'Resp. rate', wd_bp: 'Blood pressure', wd_spo2: 'SpO2 (air)', wd_mental: 'Mental status', wd_alert: 'alert', wd_confused: 'confused', wd_eating: 'Eating', wd_yes: 'yes', wd_no: 'no', wd_when: 'When',
  wd_stab_hint: 'Green = within the clinical stability criteria (T <= 37.8 C, HR <= 100, RR <= 24, SBP >= 90, SpO2 >= 90 %, alert, eating; IDSA/ATS 2007).',
  wd_labs_at: 'Labs ({when}):', wd_labs_line: 'WBC {wbc} G/L · CRP {crp} mg/L · procalcitonin {pct} ng/mL · lactate {lac} mmol/L · creatinine {cr} umol/L · CrCl {crcl} mL/min',
  wd_micro: 'Microbiology', wd_s_blood: 'Blood culture set', wd_s_urine: 'Urine culture', wd_s_sputum: 'Sputum culture', wd_s_uag: 'Urinary antigens (pneumococcus, Legionella)', wd_no_samples: 'No sample taken yet.', wd_on_abx: 'taken on antibiotics',
  wd_r_pending: 'pending', wd_r_bc_pos: 'positive: {gram}', wd_r_id: 'identified: {org}', wd_r_ast: 'antibiogram available', wd_r_bc_neg_prelim: 'no growth so far', wd_r_bc_neg_final: 'no growth at 5 days',
  wd_r_uag_pos: 'pneumococcal antigen POSITIVE, Legionella antigen negative', wd_r_uag_neg: 'pneumococcal and Legionella antigens negative', wd_r_stain: 'Gram stain: {gram}', wd_r_stain_neg: 'Gram stain: no organisms seen', wd_r_cult_neg: 'culture negative',
  wd_g_gnr: 'Gram-negative rods', wd_g_gpc_clusters: 'Gram-positive cocci in clusters', wd_g_gpdc: 'Gram-positive diplococci',
  wd_ast_title: 'Antibiogram: {org} (EUCAST v{v} breakpoints, mg/L)', wd_quiz: 'Read it myself (hide S/I/R)', wd_agent: 'Agent', wd_cat: 'Category', wd_inferred: 'inferred', wd_screen: 'screen',
  wd_sir_def: 'S: susceptible at the standard dose. I: susceptible at increased exposure (high dose). R: resistant. "(I)" in the S column: never S, only I at the high dose. Brackets (): use only with other active therapy. Inferred rows follow the EUCAST notes (cefoxitin for staphylococci, the penicillin screen for pneumococci).',
  wd_quiz_score: 'Your reading: {ok}/{n} correct.',
  wd_rx: 'Prescriptions', wd_iv: 'IV', wd_po: 'oral', wd_std: 'standard dose', wd_high: 'high dose', wd_prescribe: 'Prescribe', wd_eucast_dose: 'EUCAST dosing', wd_mg_range: '{a}-{b} mg for {w} kg', wd_loading: 'loading dose {mg} mg (25 mg/kg of {w} kg, max 3 g)',
  wd_crcl: 'Creatinine clearance (Cockcroft-Gault, actual weight): {v} mL/min. Adjust renally cleared agents to the product label.', wd_crcl_none: 'Order labs to see the renal function.',
  wd_no_rx: 'No antibiotic prescribed.', wd_since: 'since {when} ({d} days)', wd_stop: 'Stop', wd_past: 'Stopped', wd_days: 'days', wd_active_days: 'Days of active therapy so far: {d}',
  wd_orders: 'Orders', wd_o_labs: 'Blood tests (FBC, CRP, PCT, creatinine)', wd_o_lactate: 'Lactate', wd_o_fluids: 'Crystalloid 30 mL/kg = {ml} mL', wd_o_fluids30: 'Crystalloid 30 mL/kg = {ml} mL', wd_o_cxr: 'Chest X-ray', wd_o_renal_us: 'Renal ultrasound', wd_o_tte: 'Echocardiogram (TTE)', wd_o_remove_line: 'Remove the central line',
  wd_f_tte_normal: 'no vegetation, normal valves', wd_f_us_normal: 'no obstruction, no abscess', wd_f_us_catheter: 'no obstruction; catheter in the bladder', wd_f_cxr_normal: 'no consolidation', wd_f_cxr_rll_rml: 'right lower and middle lobe consolidation', wd_given: 'given',
  wd_end_hint: 'End the case once the course is finished (antibiotics stopped): duration and outcome are scored then.', wd_end: 'End the case and see the score',
  wd_log_adv: 'Ward: +{h} h ({when})', wd_log_sample: 'Sample: {k}', wd_log_rx: 'Prescribed {d} {r}', wd_log_stop: 'Stopped {d}',
};
const INF_FR = {
  ...Object.fromEntries(Object.entries(ABX_FR).map(([k, v]) => ['abx_' + k, v])),
  bp_amoxiclav_iv: 'Amoxicilline-acide clavulanique IV', bp_amoxiclav_po: 'Amoxicilline-acide clavulanique orale', bp_amoxicillin_po: 'Amoxicilline orale', bp_cefuroxime_iv: 'Céfuroxime IV', bp_cefoxitin: 'Céfoxitine (dépistage méticilline)',
  tab_ward: 'Service', area_inf: 'Infectiologie', kind_ACLS: 'Arrêt cardiaque', kind_Anaesthesia: 'Anesthésie', kind_Emergency: 'Urgences', kind_Trauma: 'Trauma', kind_Echo: 'Écho', kind_Infectiology: 'Infectiologie', inf_text: "Patients de service suivis sur plusieurs jours simulés. Prélevez, traitez, lisez le Gram et l'antibiogramme avec les concentrations critiques EUCAST, puis désescaladez, passez à la voie orale et arrêtez à temps. Chaque cas est noté sur le bon usage. Le choix du patient fixe le corps : les doses au poids et les volumes de remplissage en dépendent.",
  wd_none: "Ce cas n'a pas de suivi en service.", wd_clock: 'Jour {d}, {hh} h', wd_hours: "heure {h} depuis l'admission", wd_advance: 'Avancer le temps', wd_morning: 'Lendemain 8 h',
  wd_patient: '{sex}, {age} ans, {h} cm, {w} kg (IMC {bmi}, poids idéal {ibw} kg)',
  wd_obs: 'Surveillance', wd_temp: 'Température', wd_hr: 'Fréquence cardiaque', wd_rr: 'Fréq. respiratoire', wd_bp: 'Pression artérielle', wd_spo2: 'SpO2 (air)', wd_mental: 'Conscience', wd_alert: 'normale', wd_confused: 'confus', wd_eating: "S'alimente", wd_yes: 'oui', wd_no: 'non', wd_when: 'Heure',
  wd_stab_hint: 'Vert = dans les critères de stabilité clinique (T <= 37,8 °C, FC <= 100, FR <= 24, PAS >= 90, SpO2 >= 90 %, conscience normale, alimentation ; IDSA/ATS 2007).',
  wd_labs_at: 'Biologie ({when}) :', wd_labs_line: 'Leucocytes {wbc} G/L · CRP {crp} mg/L · procalcitonine {pct} ng/mL · lactate {lac} mmol/L · créatinine {cr} µmol/L · clairance {crcl} mL/min',
  wd_micro: 'Microbiologie', wd_s_blood: "Paire d'hémocultures", wd_s_urine: 'ECBU', wd_s_sputum: 'Examen des crachats', wd_s_uag: 'Antigénuries (pneumocoque, Legionella)', wd_no_samples: 'Aucun prélèvement.', wd_on_abx: 'prélevé sous antibiotique',
  wd_r_pending: 'en cours', wd_r_bc_pos: 'positive : {gram}', wd_r_id: 'identification : {org}', wd_r_ast: 'antibiogramme disponible', wd_r_bc_neg_prelim: 'stérile à ce jour', wd_r_bc_neg_final: 'stérile à 5 jours',
  wd_r_uag_pos: 'antigène pneumococcique POSITIF, antigène Legionella négatif', wd_r_uag_neg: 'antigènes pneumococcique et Legionella négatifs', wd_r_stain: 'Gram : {gram}', wd_r_stain_neg: 'Gram : pas de germe', wd_r_cult_neg: 'culture négative',
  wd_g_gnr: 'bacilles à Gram négatif', wd_g_gpc_clusters: 'cocci à Gram positif en amas', wd_g_gpdc: 'diplocoques à Gram positif',
  wd_ast_title: 'Antibiogramme : {org} (concentrations critiques EUCAST v{v}, mg/L)', wd_quiz: 'Lire moi-même (masquer S/I/R)', wd_agent: 'Antibiotique', wd_cat: 'Catégorie', wd_inferred: 'déduit', wd_screen: 'dépistage',
  wd_sir_def: "S : sensible à dose standard. I : sensible à forte exposition (forte dose). R : résistant. « (I) » dans la colonne S : jamais S, seulement I à forte dose. Parenthèses () : seulement associé à un autre traitement actif. Les lignes déduites suivent les notes EUCAST (céfoxitine pour les staphylocoques, dépistage pénicilline pour le pneumocoque).",
  wd_quiz_score: 'Votre lecture : {ok}/{n} justes.',
  wd_rx: 'Prescriptions', wd_iv: 'IV', wd_po: 'orale', wd_std: 'dose standard', wd_high: 'forte dose', wd_prescribe: 'Prescrire', wd_eucast_dose: 'Posologie EUCAST', wd_mg_range: '{a}-{b} mg pour {w} kg', wd_loading: 'dose de charge {mg} mg (25 mg/kg de {w} kg, max 3 g)',
  wd_crcl: 'Clairance de la créatinine (Cockcroft-Gault, poids réel) : {v} mL/min. Adapter les molécules à élimination rénale selon le RCP.', wd_crcl_none: 'Demandez une biologie pour voir la fonction rénale.',
  wd_no_rx: 'Aucun antibiotique prescrit.', wd_since: 'depuis {when} ({d} jours)', wd_stop: 'Arrêter', wd_past: 'Arrêtés', wd_days: 'jours', wd_active_days: 'Jours de traitement actif : {d}',
  wd_orders: 'Examens et gestes', wd_o_labs: 'Bilan sanguin (NFS, CRP, PCT, créatinine)', wd_o_lactate: 'Lactate', wd_o_fluids: 'Cristalloïde 30 mL/kg = {ml} mL', wd_o_fluids30: 'Cristalloïde 30 mL/kg = {ml} mL', wd_o_cxr: 'Radiographie thoracique', wd_o_renal_us: 'Échographie rénale', wd_o_tte: 'Échocardiographie (ETT)', wd_o_remove_line: 'Retirer le cathéter central',
  wd_f_tte_normal: 'pas de végétation, valves normales', wd_f_us_normal: "pas d'obstacle, pas d'abcès", wd_f_us_catheter: "pas d'obstacle ; sonde dans la vessie", wd_f_cxr_normal: 'pas de condensation', wd_f_cxr_rll_rml: 'condensation des lobes inférieur et moyen droits', wd_given: 'administré',
  wd_end_hint: "Terminez le cas une fois le traitement fini (antibiotiques arrêtés) : la durée et l'évolution sont notées à ce moment.", wd_end: 'Terminer le cas et voir le score',
  wd_log_adv: 'Service : +{h} h ({when})', wd_log_sample: 'Prélèvement : {k}', wd_log_rx: 'Prescrit : {d} {r}', wd_log_stop: 'Arrêté : {d}',
};
Object.assign(EN, INF_EN); Object.assign(FR, INF_FR);
Object.assign(SCEN_FR, {
  inf_pyelo: { title: 'Pyélonéphrite avec bactériémie', summary: "Femme de 46 ans, brûlures mictionnelles depuis deux jours, maintenant 38,5 °C, frissons et douleur lombaire droite. Tachycarde, pression artérielle limite. Prélevez, traitez, lisez l'antibiogramme et décidez de la durée.",
    learning: ["Hémocultures et ECBU avant la première dose, puis antibiotique dans l'heure si le sepsis est probable (Surviving Sepsis 2026).", "Lisez l'antibiogramme avec les concentrations critiques EUCAST : S = dose standard, I = sensible à forte exposition (dose plus forte), R = résistant. Les E. coli résistants à l'amoxicilline (pénicillinase) sont fréquents.", "Une fois stable et alimentée, relais oral par une molécule active sur la souche (ici une fluoroquinolone ; le cotrimoxazole est R).", "Sept jours de traitement actif suffisent pour la plupart des bactériémies à Gram négatif qui s'améliorent (essai BALANCE)."] },
  inf_cap: { title: 'Pneumonie communautaire grave', summary: 'Homme de 72 ans, toux et fièvre depuis trois jours, maintenant dyspnéique (FR 30, SpO2 88 % en air), un peu confus. Radiographie en attente. Traitez une pneumonie grave, trouvez le germe et désescaladez.',
    learning: ['PAC grave : hémocultures et crachats avant traitement ; bêta-lactamine plus macrolide (ou plus fluoroquinolone respiratoire) pour le pneumocoque et les germes atypiques (ATS/IDSA 2019). Une fluoroquinolone seule est réservée aux allergies (SPILF/SPLF 2025).',
      "Grave veut dire un critère majeur (choc septique sous vasopresseur, ou ventilation mécanique) ou au moins 3 critères mineurs (ATS/IDSA 2019). Ce patient en a 3 : fréquence respiratoire à 30, confusion et plus d'un lobe atteint à la radiographie.",
      "La gravité décide aussi du corticoïde. Dans la PAC grave, l'ATS 2025 en suggère un et la SPILF/SPLF 2025 recommande l'hydrocortisone, 200 mg par jour, débutée dans les 24 h, en soins critiques. Aucun en cas de grippe, ni quand la PAC n'est pas grave. Ce cas ne le note pas.",
      "CMI de la pénicilline <= 0,06 mg/L = dépistage EUCAST négatif : toutes les bêta-lactamines ayant une concentration critique sont S, l'amoxicilline seule suffit.", "La lévofloxacine n'est que I sur le pneumocoque (S <= 0,001) : il faut la forte dose. Le macrolide est R et l'antigène Legionella négatif : arrêtez-le.", "PAC grave : au moins 5 jours et jusqu'à la stabilité clinique (ATS 2025). Quand elle n'est pas grave, 3 jours peuvent suffire si le patient est alors stable. Relais oral dès que stable et alimenté."] },
  inf_sab: { title: 'Bactériémie à Staphylococcus aureus sur cathéter central', summary: "Homme de 61 ans, J5 d'une chirurgie colique, nutrition par cathéter central : frissons, 38,3 °C, orifice rouge. Prélevez, couvrez, trouvez la porte d'entrée et prenez en charge la bactériémie correctement.",
    learning: ["Bactériémie nosocomiale sur cathéter central, risque de SARM élevé : couvrez le SARM (vancomycine, dose de charge au poids réel) jusqu'à l'antibiogramme. On couvre une bactérie résistante précise quand son risque est élevé, pas quand il est faible (Surviving Sepsis 2026).", 'CMI de la céfoxitine <= 4 mg/L : sensible à la méticilline. EUCAST rend alors la flucloxacilline S et la céfazoline I (forte dose seulement pour S. aureus). Remplacez la vancomycine par la bêta-lactamine.', 'Retirez le cathéter infecté, refaites des hémocultures 48 h après la première positive et faites une échocardiographie (IDSA/ESCMID 2026).', 'Comptez les 14 jours à partir de la première hémoculture négative, et non de la première dose ; la bactériémie persiste tant que le cathéter reste en place.'] },
  inf_esbl: { title: 'Choc septique urinaire : E. coli BLSE', summary: 'Femme de 78 ans (52 kg), en EHPAD, sonde urinaire à demeure, E. coli BLSE dans un ECBU il y a quatre mois. Fièvre, confusion, PA 73/44, extrémités froides. Réanimez, couvrez la souche résistante, puis ciblez.',
    learning: ["Choc septique : antibiotique dans l'heure, lactate et au moins 30 mL/kg de cristalloïde dans les 3 premières heures (Surviving Sepsis 2026) ; le volume dépend de son poids.", "Risque élevé de bactérie multirésistante (E. coli BLSE il y a quatre mois) : un probabiliste actif sur elle, par exemple un carbapénème (Surviving Sepsis 2026). Une seconde molécule anti-Gram négatif n'a de place que tant que la sensibilité est inconnue.", "BLSE : céphalosporines de 3e génération R. Carbapénème pour la bactériémie ; la pipéracilline-tazobactam n'est pas un choix préférentiel même si la CMI est S (recommandations IDSA BMR). Arrêtez la seconde molécule une fois l'antibiogramme connu.", "Aucune molécule orale active (fluoroquinolone et cotrimoxazole R) : restez IV ; 7 jours suffisent si elle s'améliore (BALANCE)."] },
});
Object.assign(EN, { dr_running: 'running', dr_start: 'Start' });
Object.assign(FR, { dr_running: 'en cours', dr_start: 'Démarrer' });

Object.assign(EN, {
  eff_title: 'Effects observed', eff_empty: 'Give a drug or an intervention: what the monitor shows changing appears here at +30 s, +1, +3 and +5 min.',
  eff_none: 'no measurable change on the monitor', eff_unmon: 'monitor not connected: connect it to see the effect',
  eff_apnoea: 'apnoea (RR {from} → 0)', eff_rhythm: 'rhythm', eff_before: 'already under way before',
  eff_at_h: '+{h} h', vl_temp: 'T°', vl_lactate: 'Lactate',
  eff_empty_ward: 'Start an antibiotic, order fluids or control the source: what this stay’s chart shows changing appears here at +4, +8 and +24 h.', rs_title: 'Resume the case?', rs_text: '“{title}” was under way ({at}) when the page was closed or reloaded.', rs_resume: 'Resume', rs_new: 'Start over', rs_done: 'Case resumed at {at}, paused: press Space or play to continue.', rs_failed: 'The saved case could not be rebuilt: start it again.', dose_big: '{x} times the usual dose ({usual} {unit}): press again to give it anyway.', cpr_pulse_warn: 'This patient has a pulse: chest compressions are for cardiac arrest only.', db_wait: 'The debrief of the case you just ended is on its way: wait for it before starting another case.', eff_arrest: 'Cardiac arrest in this interval; the changes follow the arrest, not necessarily this action:', eff_others: 'with {n} other action(s) since',
  vl_hr: 'HR', vl_map: 'MAP', vl_spo2: 'SpO₂', vl_etco2: 'EtCO₂', vl_rr: 'RR',
  mon_attach: 'Connect the monitor', mon_attach_sub: 'ECG · SpO₂ · BP cuff (every 2.5 min) · capnography', mon_attached: 'Monitor connected',
});
Object.assign(FR, {
  eff_title: 'Effets observés', eff_empty: "Donnez un médicament ou faites un geste : ce que le scope montre changer s'affiche ici à +30 s, +1, +3 et +5 min.",
  eff_none: 'aucun changement mesurable au scope', eff_unmon: "scope non branché : branchez-le pour voir l'effet",
  eff_apnoea: 'apnée (FR {from} → 0)', eff_rhythm: 'rythme', eff_before: 'déjà en cours avant',
  eff_at_h: '+{h} h', vl_temp: 'T°', vl_lactate: 'Lactates',
  eff_empty_ward: "Débutez une antibiothérapie, prescrivez un remplissage ou contrôlez la source : ce que le dossier de ce séjour montre changer s'affiche ici à +4, +8 et +24 h.", rs_title: 'Reprendre le cas ?', rs_text: '« {title} » était en cours ({at}) quand la page a été fermée ou rechargée.', rs_resume: 'Reprendre', rs_new: 'Recommencer', rs_done: 'Cas repris à {at}, en pause : appuyez sur Espace ou lecture pour continuer.', rs_failed: "Le cas enregistré n'a pas pu être reconstruit : relancez-le.", dose_big: '{x} fois la dose habituelle ({usual} {unit}) : appuyez de nouveau pour la donner quand même.', cpr_pulse_warn: "Ce patient a un pouls : le massage cardiaque est réservé à l'arrêt cardiaque.", db_wait: 'Le débriefing du cas que vous venez de terminer arrive : attendez-le avant de démarrer un autre cas.', eff_arrest: "Arrêt cardiaque pendant cet intervalle ; les changements suivent l'arrêt, pas forcément ce geste :", eff_others: 'avec {n} autre(s) action(s) depuis',
  vl_hr: 'FC', vl_map: 'PAM', vl_spo2: 'SpO₂', vl_etco2: 'EtCO₂', vl_rr: 'FR',
  mon_attach: 'Brancher le scope', mon_attach_sub: 'ECG · SpO₂ · PNI (toutes les 2,5 min) · capnographie', mon_attached: 'Scope branché',
});

Object.assign(EN, { log_btn: 'Log' });
Object.assign(FR, { log_btn: 'Journal' });

Object.assign(EN, { dt_computing: 'timing for this patient…', dt_monitor: 'On the monitor', dt_none: 'no visible change within 5 min in this stable patient', dt_peak: 'peak at the site of action', dt_model: 'model:', dt_design: 'simplified model, unverified' });
Object.assign(FR, { dt_computing: 'délai pour ce patient…', dt_monitor: 'Au scope', dt_none: 'pas de changement visible en 5 min chez ce patient stable', dt_peak: "pic au site d'action", dt_model: 'modèle :', dt_design: 'modèle simplifié, non vérifié' });

Object.assign(EN, { cd_onset: 'visible on the monitor in', cd_visible: 'effect visible', cd_novisible: 'no visible change expected', cd_peak: 'peak in', cd_peak_now: 'peak effect reached' });
Object.assign(FR, { cd_onset: 'effet au scope dans', cd_visible: 'effet visible', cd_novisible: 'pas de changement visible attendu', cd_peak: 'pic dans', cd_peak_now: 'effet maximal atteint' });

Object.assign(EN, { mech_title: 'Respiratory mechanics', mech_off: 'Shown during controlled ventilation (bag or ventilator).', mech_curves: 'Pressure, flow and volume curves', mech_peepi: 'Intrinsic PEEP', mech_mpaw: 'Mean Paw', mech_flow: 'Flow',
  mech_tip_ppeak: 'Peak airway pressure: elastic + resistive pressure at end-inspiration', mech_tip_pplat: 'Plateau pressure (end-inspiratory hold): keep <= 30 cmH2O', mech_tip_dp: 'Driving pressure = Pplat - total PEEP: keep <= 15 cmH2O', mech_tip_peep: 'Set PEEP', mech_tip_peepi: 'Intrinsic PEEP from incomplete exhalation (gas trapping)', mech_tip_mpaw: 'Mean airway pressure over the cycle', mech_tip_crs: 'Static compliance of the respiratory system = VT / driving pressure', mech_tip_rrs: 'Inspiratory resistance including the tube', mech_tip_flow: 'Constant inspiratory flow' });
Object.assign(FR, { mech_title: 'Mécanique ventilatoire', mech_off: 'Affichée en ventilation contrôlée (ballon ou respirateur).', mech_curves: 'Courbes de pression, débit et volume', mech_peepi: 'PEP intrinsèque', mech_mpaw: 'Paw moyenne', mech_flow: 'Débit',
  mech_tip_ppeak: "Pression de crête : pression élastique + résistive en fin d'insufflation", mech_tip_pplat: 'Pression de plateau (pause télé-inspiratoire) : garder <= 30 cmH2O', mech_tip_dp: 'Pression motrice = Pplat - PEP totale : garder <= 15 cmH2O', mech_tip_peep: 'PEP réglée', mech_tip_peepi: 'PEP intrinsèque par expiration incomplète (trappage)', mech_tip_mpaw: 'Pression moyenne des voies aériennes sur le cycle', mech_tip_crs: 'Compliance statique du système respiratoire = VT / pression motrice', mech_tip_rrs: 'Résistance inspiratoire, sonde comprise', mech_tip_flow: 'Débit inspiratoire constant' });

Object.assign(EN, { lab_title: 'Laboratory', lab_abg: 'Arterial blood gas', lab_lactate: 'Lactate', lab_cbc: 'Blood count (Hb)', lab_chem: 'Electrolytes, glucose', lab_coag: 'Coagulation (INR, aPTT, fibrinogen)', lab_plt: 'Platelets', lab_aptt: 'aPTT', lab_fib: 'Fibrinogen', fl_plt: 'Platelets (1 adult dose)', fl_cryo: 'Cryoprecipitate (pool)', lab_ion: 'ionised', lab_glu: 'Glucose', lab_sampled: 'sampled at', lab_ref: 'ref.', lab_be: 'Base excess', lab_lact: 'Lactate', lab_none: 'No result yet: order a test (point-of-care gas with electrolytes 3 min, central lab 45 min).', lab_back: 'Result back' });
Object.assign(FR, { lab_title: 'Biologie', lab_abg: 'Gaz du sang artériel', lab_lactate: 'Lactates', lab_cbc: 'NFS (Hb)', lab_chem: 'Ionogramme, glycémie', lab_coag: 'Hémostase (INR, TCA, fibrinogène)', lab_plt: 'Plaquettes', lab_aptt: 'TCA', lab_fib: 'Fibrinogène', fl_plt: 'Plaquettes (1 dose adulte)', fl_cryo: 'Cryoprécipité (pool)', lab_ion: 'ionisé', lab_glu: 'Glycémie', lab_sampled: 'prélevé à', lab_ref: 'norme', lab_be: 'Excès de base', lab_lact: 'Lactates', lab_none: 'Aucun résultat : prescrivez un examen (gaz au lit avec ionogramme 3 min, laboratoire central 45 min).', lab_back: 'Résultat disponible' });

Object.assign(EN, { tl_title: 'Case timeline', tl_building: 'Replaying the case…', tl_note: 'True values replayed from your actions by the engine (the monitor showed only what was connected). Purple lines are your actions; red ones were refused.', tl_hover: 'Hover over the curves to read the values and actions at each moment.',
  rec_proof: 'Save replay file', rec_proof_t: 'The whole case in one file: the body, the seed and every action, with the server\'s verdict. Anyone can replay it to check the score. It does not prove who played.',
  rec_print: 'Print the competency record', rec_export: 'Export (JSON)', rec_title: 'Competency record — Tidal Bedside Lab', rec_learner: 'Learner', rec_case: 'Case', rec_patient: 'Patient', rec_date: 'Date', rec_duration: 'Duration', rec_score: 'Score', rec_verified: 'Verification', rec_not_verified: 'not verified by the server', rec_session: 'Session', rec_criteria: 'Criteria', rec_criterion: 'Criterion', rec_detail: 'Detail', rec_times: 'Time to key actions', rec_years: 'y',
  rec_k_monitoring: 'Monitoring connected', rec_k_ivAccess: 'IV access', rec_k_oxygen: 'Oxygen / ventilation', rec_k_firstDrug: 'First drug', rec_k_airwaySecured: 'Airway secured', rec_k_cprStart: 'CPR started', rec_k_firstShock: 'First shock', rec_k_firstLab: 'First laboratory test',
  rec_w_cultures: 'Blood cultures taken', rec_w_firstAbx: 'First antibiotic', rec_w_lactate: 'Lactate measured', rec_w_fluids: 'Fluid bolus', rec_w_source: 'Source control', rec_w_stopped: 'Antibiotic stopped or narrowed',
  tl_ward_note: 'The course of the stay, as it was recorded on the ward chart every 4 h. Purple marks: what you ordered, at the hour you ordered it.' });
Object.assign(FR, { tl_title: 'Chronologie du cas', tl_building: 'Rejeu du cas…', tl_note: "Valeurs réelles rejouées à partir de vos actions par le moteur (le scope n'affichait que ce qui était branché). Traits violets : vos actions ; rouges : refusées.", tl_hover: 'Survolez les courbes pour lire les valeurs et les actions à chaque instant.',
  rec_proof: 'Fichier à rejouer', rec_proof_t: "Tout le cas dans un fichier : le patient, la graine et chaque action, avec le verdict du serveur. N'importe qui peut le rejouer pour vérifier le score. Il ne prouve pas qui a joué.",
  rec_print: 'Imprimer le relevé de compétences', rec_export: 'Exporter (JSON)', rec_title: 'Relevé de compétences — Tidal Bedside Lab', rec_learner: 'Apprenant', rec_case: 'Cas', rec_patient: 'Patient', rec_date: 'Date', rec_duration: 'Durée', rec_score: 'Score', rec_verified: 'Vérification', rec_not_verified: 'non vérifié par le serveur', rec_session: 'Session', rec_criteria: 'Critères', rec_criterion: 'Critère', rec_detail: 'Détail', rec_times: 'Délais des actions clés', rec_years: 'ans',
  rec_k_monitoring: 'Scope branché', rec_k_ivAccess: 'Voie veineuse', rec_k_oxygen: 'Oxygène / ventilation', rec_k_firstDrug: 'Premier médicament', rec_k_airwaySecured: 'Voies aériennes sécurisées', rec_k_cprStart: 'RCP débutée', rec_k_firstShock: 'Premier choc', rec_k_firstLab: 'Premier examen biologique',
  rec_w_cultures: 'Hémocultures prélevées', rec_w_firstAbx: 'Première antibiothérapie', rec_w_lactate: 'Lactate mesuré', rec_w_fluids: 'Remplissage vasculaire', rec_w_source: 'Contrôle de la source', rec_w_stopped: 'Antibiotique arrêté ou désescaladé',
  tl_ward_note: "L'évolution du séjour, telle qu'elle a été notée dans le dossier toutes les 4 h. Traits violets : vos prescriptions, à l'heure où vous les avez faites." });

Object.assign(EN, {
  pb_title: 'Pre-brief', pb_go: 'I am ready: start the case', pb_skip: 'Do not show the pre-brief again',
  pb_h_fiction: 'A simulation', pb_fiction: 'The patient is not real, but act as you would at a real bedside. Some things cannot be simulated perfectly; when that happens, say what you would do.',
  pb_h_safety: 'A safe place to make mistakes', pb_safety: 'Mistakes are expected: they are what the debrief is for. The score is there to help you learn, not to judge you.',
  pb_h_orientation: 'Your tools', pb_orientation: 'Actions are in the icon bar (drugs, airway, CPR, procedures, orders). The monitor is at the top right. ❚❚ (or the Space key) pauses, Log lists what you did. The clock starts when you are ready.',
  pb_h_objectives: 'Objectives of this case',
  db_self_title: 'Before the score: how did it go?', db_self_note: 'Rate yourself honestly first. Comparing your estimate with the result is one of the most useful parts of a debrief.',
  db_self_pct: 'Your estimated score', db_self_ants: 'Non-technical skills (ANTS)', db_ants_scale: '1 poor · 2 marginal · 3 acceptable · 4 good',
  db_ants_1: 'Poor', db_ants_2: 'Marginal', db_ants_3: 'Acceptable', db_ants_4: 'Good',
  db_a_task: 'Task management', db_a_team: 'Team working', db_a_sa: 'Situation awareness', db_a_dm: 'Decision making',
  db_self_go: 'See my debrief', db_self_skip: 'Skip',
  db_ph_reactions: 'Reactions', db_ph_description: 'Description', db_ph_analysis: 'Analysis', db_ph_summary: 'Summary', db_next: 'Next',
  db_react_lead: 'Start with how you feel: letting the emotion out first makes the rest of the debrief more useful.', db_react_q: 'How did that feel? What is the first thing on your mind?',
  db_desc_q: 'In one or two sentences: what was the main problem, and what did you do about it?',
  db_sum_q: 'Two things you will do the same way, or differently, next time.', db_write: 'Write here (kept in your record)…',
  db_rec_reactions: 'Reactions', db_rec_description: 'Description', db_rec_takeaways: 'Take-aways',
  db_moments: 'Points to discuss', db_criteria: 'Scoring criteria', db_none: 'No critical moment found in the curves.',
  db_cal_title: 'Your estimate against the result', db_cal_accurate: 'You estimated {s} %, the score is {a} %: an accurate self-assessment.',
  db_cal_over: 'You estimated {s} %, the score is {a} %: {d} points above. The points to discuss below show where.', db_cal_under: 'You estimated {s} %, the score is {a} %: {d} points below. You did better than you thought.',
  db_act: 'First action after that: {a} at {at}.', db_noact: 'No action followed.',
  db_m_arrest: 'No perfusing rhythm from {t} for {dur}.', db_m_hypoxaemia: 'SpO₂ below 90 % from {t} for {dur} (lowest {v} %).', db_m_hypotension: 'MAP below 65 mmHg from {t} for {dur} (lowest {v}).',
  db_m_tachycardia: 'Heart rate above 150 from {t} for {dur} (up to {v}).', db_m_bradycardia: 'Heart rate below 40 from {t} for {dur} (down to {v}).',
  db_m_no_monitoring: 'The monitor was never connected.', db_m_late_monitoring: 'The monitor was connected only at {dur}.', db_m_rejected: '{v} action(s) were not possible (first at {t}).',
  db_q_arrest: 'I saw the rhythm stop perfusing at {t}. Every minute without good compressions lowers the chance of survival. What were you seeing and prioritising then?',
  db_q_hypoxaemia: 'I noticed the saturation stayed low for {dur}, and I was worried about the brain and the heart. How were you reading the situation at that point?',
  db_q_hypotension: 'I noticed the pressure stayed under 65 for {dur}; below that the organs are poorly perfused. What was your plan for the circulation then?',
  db_q_tachycardia: 'The heart rate stayed very fast for {dur}. What did you think was driving it?', db_q_bradycardia: 'The heart rate was very slow for {dur}. What did you consider doing about it?',
  db_h: 'hour {h}', db_m_lactate: 'Lactate above 2 mmol/L from {t} for {dur} (peak {v}).',
  db_q_lactate: 'I noticed the lactate stayed above 2 for {dur}, which can mean the tissues are short of blood flow. What were you watching to tell whether your treatment was working?',
  db_q_no_monitoring: 'Without a monitor, how were you following how the patient was doing?', db_q_late_monitoring: 'What made you wait before connecting the monitor?',
  db_q_rejected: 'Some actions were not possible at that moment. What were you trying to achieve?',
});
Object.assign(FR, {
  pb_title: 'Pré-briefing', pb_go: 'Je suis prêt : commencer le cas', pb_skip: 'Ne plus afficher le pré-briefing',
  pb_h_fiction: 'Une simulation', pb_fiction: "Le patient n'est pas réel, mais agissez comme au lit d'un vrai patient. Certaines choses ne peuvent pas être parfaitement simulées : dans ce cas, dites ce que vous feriez.",
  pb_h_safety: "Un lieu où l'on peut se tromper", pb_safety: "Les erreurs sont attendues : c'est à cela que sert le débriefing. Le score est là pour vous aider à apprendre, pas pour vous juger.",
  pb_h_orientation: 'Vos outils', pb_orientation: "Les actions sont dans la barre d'icônes (médicaments, voies aériennes, RCP, gestes, prescriptions). Le scope est en haut à droite. ❚❚ (ou la touche Espace) met en pause, le Journal liste vos actions. Le chrono démarre quand vous êtes prêt.",
  pb_h_objectives: 'Objectifs du cas',
  db_self_title: "Avant le score : comment ça s'est passé ?", db_self_note: "Évaluez-vous d'abord honnêtement. Comparer votre estimation au résultat est l'un des moments les plus utiles du débriefing.",
  db_self_pct: 'Votre score estimé', db_self_ants: 'Compétences non techniques (ANTS)', db_ants_scale: '1 insuffisant · 2 limite · 3 acceptable · 4 bon',
  db_ants_1: 'Insuffisant', db_ants_2: 'Limite', db_ants_3: 'Acceptable', db_ants_4: 'Bon',
  db_a_task: 'Gestion des tâches', db_a_team: "Travail d'équipe", db_a_sa: 'Conscience de la situation', db_a_dm: 'Prise de décision',
  db_self_go: 'Voir mon débriefing', db_self_skip: 'Passer',
  db_ph_reactions: 'Réactions', db_ph_description: 'Description', db_ph_analysis: 'Analyse', db_ph_summary: 'Synthèse', db_next: 'Suivant',
  db_react_lead: "Commencez par ce que vous ressentez : exprimer l'émotion d'abord rend la suite du débriefing plus utile.", db_react_q: "Comment l'avez-vous vécu ? Quelle est la première chose qui vous vient ?",
  db_desc_q: 'En une ou deux phrases : quel était le problème principal, et qu’avez-vous fait ?',
  db_sum_q: 'Deux choses que vous referez de la même façon, ou autrement, la prochaine fois.', db_write: 'Écrivez ici (conservé dans votre dossier)…',
  db_rec_reactions: 'Réactions', db_rec_description: 'Description', db_rec_takeaways: 'À retenir',
  db_moments: 'Points à discuter', db_criteria: 'Critères de notation', db_none: 'Aucun moment critique trouvé dans les courbes.',
  db_cal_title: 'Votre estimation face au résultat', db_cal_accurate: 'Vous estimiez {s} %, le score est de {a} % : une auto-évaluation juste.',
  db_cal_over: 'Vous estimiez {s} %, le score est de {a} % : {d} points au-dessus. Les points à discuter ci-dessous montrent où.', db_cal_under: "Vous estimiez {s} %, le score est de {a} % : {d} points en dessous. Vous avez fait mieux que vous ne le pensiez.",
  db_act: 'Première action ensuite : {a} à {at}.', db_noact: 'Aucune action ensuite.',
  db_m_arrest: 'Pas de rythme perfusant à partir de {t} pendant {dur}.', db_m_hypoxaemia: 'SpO₂ sous 90 % à partir de {t} pendant {dur} (minimum {v} %).', db_m_hypotension: 'PAM sous 65 mmHg à partir de {t} pendant {dur} (minimum {v}).',
  db_m_tachycardia: 'Fréquence cardiaque au-dessus de 150 à partir de {t} pendant {dur} (jusqu’à {v}).', db_m_bradycardia: 'Fréquence cardiaque sous 40 à partir de {t} pendant {dur} (jusqu’à {v}).',
  db_m_no_monitoring: "Le scope n'a jamais été branché.", db_m_late_monitoring: "Le scope n'a été branché qu'à {dur}.", db_m_rejected: "{v} action(s) n'étaient pas possibles (la première à {t}).",
  db_q_arrest: "J'ai vu le rythme cesser d'être perfusant à {t}. Chaque minute sans compressions efficaces réduit les chances de survie. Que voyiez-vous et quelle était votre priorité à ce moment-là ?",
  db_q_hypoxaemia: "J'ai remarqué que la saturation est restée basse pendant {dur}, et je m'inquiétais pour le cerveau et le cœur. Comment lisiez-vous la situation à ce moment-là ?",
  db_q_hypotension: "J'ai remarqué que la pression est restée sous 65 pendant {dur} ; en dessous, les organes sont mal perfusés. Quel était votre plan pour la circulation ?",
  db_q_tachycardia: 'La fréquence cardiaque est restée très rapide pendant {dur}. Selon vous, qu’est-ce qui l’entretenait ?', db_q_bradycardia: 'La fréquence cardiaque a été très lente pendant {dur}. Qu’avez-vous envisagé de faire ?',
  db_h: 'H{h}', db_m_lactate: 'Lactate au-dessus de 2 mmol/L à partir de {t} pendant {dur} (maximum {v}).',
  db_q_lactate: "J'ai remarqué que le lactate est resté au-dessus de 2 pendant {dur}, ce qui peut traduire une mauvaise perfusion des tissus. Que surveilliez-vous pour savoir si votre traitement agissait ?",
  db_q_no_monitoring: 'Sans scope, comment suiviez-vous l’état du patient ?', db_q_late_monitoring: "Qu'est-ce qui vous a fait attendre avant de brancher le scope ?",
  db_q_rejected: "Certaines actions n'étaient pas possibles à ce moment-là. Que cherchiez-vous à faire ?",
});
Object.assign(EN, {
  lv_chip: 'Instructor code {code}', lv_chip_t: 'Give this code to an instructor to follow and steer the case live (click to copy)', lv_watched: '{n} instructor(s) following this case live', lv_copied: 'Code {code} copied',
  lv_join_title: 'Follow a case live', lv_join_t: 'Type the code shown at the top of the learner’s screen (on a phone: in the ☰ menu). You will see the true physiology and their actions, and can change the case.', lv_join: 'Follow', lv_code: 'Case code',
  lv_title: 'Live instructor console', lv_connecting: 'connecting…', lv_online: 'learner online', lv_learner_off: 'learner offline', lv_nocase: 'no live case with this code', lv_offline: 'The learner is not connected: the change was not delivered.',
  lv_rhythm: 'Rhythm', lv_events: 'Events', lv_vf: 'VF', lv_pea: 'PEA', lv_asys: 'Asystole', lv_svt: 'SVT', lv_af: 'AF', lv_bleed: 'Start bleeding', lv_bleed_stop: 'Stop bleeding',
  lv_ptx: 'Tension pneumothorax', lv_side: 'Side', lv_right: 'Right', lv_left: 'Left', lv_hyperk: 'Hyperkalaemia', lv_airway: 'Airway obstruction',
  lv_marker: 'Debrief marker', lv_marker_t: 'Notes appear on the learner’s replay timeline; the learner does not see them during the case.', lv_marker_ph: 'e.g. no pulse check after the shock', lv_send: 'Mark', lv_token: 'Instructor token', lv_ack_wait: 'waiting for the learner', lv_ack_ok: 'applied', lv_ack_no: 'refused: {why}', lv_code_empty: 'Type the code shown at the top of the learner’s screen.', lv_token_t: 'This server accepts changes only with the instructor token (API_TOKEN). Kept for this page only.',
  lv_sent: 'Sent', lv_feed: 'Learner actions', lv_nofeed: 'No action yet.', lv_time: 'Time', lv_arrest: 'cardiac arrest', lv_finished: 'case finished', lv_lost: 'Blood lost', lv_anon: 'anonymous learner',
  lv_ward: 'Ward course', lv_ward_note: 'These values follow this ward chart\u2019s own course.',
  lv_shown: 'monitor: {v}', lv_not_shown: 'not on the monitor', lv_truth_only: 'true value (lab)', lv_by: 'Instructor',
  lv_w_vf: 'VF', lv_w_pea: 'PEA', lv_w_asystole: 'asystole', lv_w_svt: 'SVT', lv_w_af: 'AF', lv_w_bleed: 'bleeding', lv_w_bleed_stop: 'bleeding stopped', lv_w_tension_ptx: 'tension pneumothorax', lv_w_hyperkalaemia: 'hyperkalaemia', lv_w_airway_obstruction: 'airway obstruction', lv_w_marker: 'marker',
});
Object.assign(FR, {
  lv_chip: 'Code formateur {code}', lv_chip_t: 'Donnez ce code à un formateur pour suivre et piloter le cas en direct (clic pour copier)', lv_watched: '{n} formateur(s) suivent ce cas en direct', lv_copied: 'Code {code} copié',
  lv_join_title: 'Suivre un cas en direct', lv_join_t: "Saisissez le code affiché en haut de l'écran de l'apprenant (sur téléphone : dans le menu ☰). Vous verrez la physiologie réelle et ses actions, et pourrez modifier le cas.", lv_join: 'Suivre', lv_code: 'Code du cas',
  lv_title: 'Console formateur en direct', lv_connecting: 'connexion…', lv_online: 'apprenant connecté', lv_learner_off: 'apprenant déconnecté', lv_nocase: 'aucun cas en direct avec ce code', lv_offline: "L'apprenant n'est pas connecté : la modification n'a pas été transmise.",
  lv_rhythm: 'Rythme', lv_events: 'Événements', lv_vf: 'FV', lv_pea: 'AESP', lv_asys: 'Asystolie', lv_svt: 'TSV', lv_af: 'FA', lv_bleed: 'Déclencher une hémorragie', lv_bleed_stop: "Arrêter l'hémorragie",
  lv_ptx: 'Pneumothorax compressif', lv_side: 'Côté', lv_right: 'Droit', lv_left: 'Gauche', lv_hyperk: 'Hyperkaliémie', lv_airway: 'Obstruction des voies aériennes',
  lv_marker: 'Repère de débriefing', lv_marker_t: "Les repères apparaissent sur la chronologie rejouée de l'apprenant ; il ne les voit pas pendant le cas.", lv_marker_ph: 'ex. pas de contrôle du pouls après le choc', lv_send: 'Marquer', lv_token: 'Jeton formateur', lv_ack_wait: "en attente de l'apprenant", lv_ack_ok: 'appliqué', lv_ack_no: 'refusé : {why}', lv_code_empty: "Saisissez le code affiché en haut de l'écran de l'apprenant.", lv_token_t: "Ce serveur n'accepte les changements qu'avec le jeton formateur (API_TOKEN). Gardé pour cette page uniquement.",
  lv_sent: 'Envoyé', lv_feed: "Actions de l'apprenant", lv_nofeed: 'Aucune action pour le moment.', lv_time: 'Temps', lv_arrest: 'arrêt cardiaque', lv_finished: 'cas terminé', lv_lost: 'Sang perdu', lv_anon: 'apprenant anonyme',
  lv_ward: 'Séjour en service', lv_ward_note: 'Ces valeurs suivent le dossier de ce séjour.',
  lv_shown: 'scope : {v}', lv_not_shown: 'pas sur le scope', lv_truth_only: 'valeur réelle (biologie)', lv_by: 'Formateur',
  lv_w_vf: 'FV', lv_w_pea: 'AESP', lv_w_asystole: 'asystolie', lv_w_svt: 'TSV', lv_w_af: 'FA', lv_w_bleed: 'hémorragie', lv_w_bleed_stop: 'hémorragie arrêtée', lv_w_tension_ptx: 'pneumothorax compressif', lv_w_hyperkalaemia: 'hyperkaliémie', lv_w_airway_obstruction: 'obstruction des voies aériennes', lv_w_marker: 'repère',
});
Object.assign(EN, {
  tm_mode: 'Lead a team (closed-loop orders)', tm_mode_t: 'Orders go to a nurse or the defibrillator operator, who reads them back; confirm or correct before it is done. Read-backs are sometimes wrong.',
  tm_role_nurse: 'Nurse', tm_role_defib: 'Defibrillator operator', tm_you_said: 'You ordered: {what}',
  tm_rb_nurse: '“{what}: I give it now, is that right?”', tm_rb_defib: '“Charged: {what}. Everyone clear? Shocking on your call.”',
  tm_confirm: 'Confirm', tm_order: 'Order', tm_correct: 'Correct it', tm_corrected: 'Order repeated correctly',
  sbar_title: 'Handover (SBAR)', sbar_t: 'Hand the patient over to the next team in four short lines.', sbar_s: 'Situation', sbar_b: 'Background', sbar_a: 'Assessment', sbar_r: 'Recommendation',
});
Object.assign(FR, {
  tm_mode: 'Diriger une équipe (ordres en boucle fermée)', tm_mode_t: "Les ordres vont à une infirmière ou à l'opérateur du défibrillateur, qui les répète ; confirmez ou corrigez avant l'exécution. La répétition est parfois fausse.",
  tm_role_nurse: 'Infirmière', tm_role_defib: 'Opérateur du défibrillateur', tm_you_said: 'Vous avez demandé : {what}',
  tm_rb_nurse: '« {what} : je l’administre maintenant, c’est bien ça ? »', tm_rb_defib: '« Chargé : {what}. Tout le monde s’écarte ? Je choque à votre signal. »',
  tm_confirm: 'Confirmer', tm_order: 'Ordre', tm_correct: 'Corriger', tm_corrected: 'Ordre répété correctement',
  sbar_title: 'Transmission (SBAR)', sbar_t: "Transmettez le patient à l'équipe suivante en quatre lignes courtes.", sbar_s: 'Situation', sbar_b: 'Contexte (Background)', sbar_a: 'Évaluation (Assessment)', sbar_r: 'Recommandation',
});
Object.assign(EN, {
  g_crisis: 'Crisis drugs', g_cardio: 'Cardiovascular', g_metab: 'Metabolic and haemostasis', g_regional: 'Regional anaesthesia', route_im: 'IM', route_regional: 'nerve block', route_iv: 'IV',
  px_title: 'Access and invasive monitoring', px_io: 'Intraosseous access', px_aline: 'Arterial line (radial)', px_cvc: 'Central venous line', px_site: 'Site', px_site_ijv: 'internal jugular', px_site_scv: 'subclavian', px_site_fem: 'femoral', px_us: 'ultrasound-guided', px_ng: 'Nasogastric tube', px_uc: 'Urinary catheter',
  pc_title: 'Transcutaneous pacing', pc_rate: 'Rate (/min)', pc_ma: 'Current (mA)', pc_start: 'Pace', pc_help: 'Pads on first. Increase the current until each spike is followed by a QRS and a pulse (capture, often around {th} mA). Sedate and give analgesia: pacing is painful.', pc_off: 'Pacing off', pc_capture: 'Capture: paced at {r}/min', pc_nocapture: 'No capture: increase the current',
  sc_risk: 'Risk scores', sc_pe_likely: 'PE most likely (Wells)', sc_risk_help: 'From the case history and the monitor. PERC only applies when your clinical suspicion is already low; CHA2DS2-VA only in atrial fibrillation.', sc_wells_likely: 'PE likely: imaging', sc_wells_unlikely: 'PE unlikely: D-dimer first', sc_perc_neg: 'negative', sc_perc_age: 'age >= 50', sc_perc_hr: 'HR >= 100', sc_perc_spo2: 'SpO2 < 95 %', sc_perc_legSwelling: 'leg swelling', sc_perc_haemoptysis: 'haemoptysis', sc_perc_surgery: 'recent surgery', sc_perc_priorVte: 'previous VTE', sc_perc_hormones: 'hormones', sc_va_hi: 'anticoagulation recommended', sc_va_mid: 'anticoagulation to consider', sc_va_lo: 'no anticoagulation for stroke risk',
  od_ecg12: '12-lead ECG', sc_title: 'Scores and invasive readings', sc_si: 'Shock index', sc_uo: 'Urine output',
  e12_rhythm_sinus_brady: 'sinus bradycardia', e12_rhythm_sinus_tach: 'sinus tachycardia', e12_rhythm_af: 'atrial fibrillation', e12_rhythm_svt: 'supraventricular tachycardia', e12_rhythm_vt_pulse: 'ventricular tachycardia', e12_rhythm_av_block3: 'complete heart block', e12_rhythm_vf: 'ventricular fibrillation', e12_rhythm_vt_pulseless: 'pulseless ventricular tachycardia', e12_rhythm_torsades: 'torsades de pointes', e12_rhythm_pea: 'organised activity without a pulse', e12_rhythm_asystole: 'asystole',
  lv_tdp: 'Torsades de pointes', lv_w_torsades: 'torsades de pointes',
  fl_kind: 'Fluid', fl_balanced: 'Balanced crystalloid', fl_saline: 'Saline 0.9 %',
  va_title: 'Inhaled anaesthetics', va_set: 'Set vaporiser', va_agent: 'Agent', va_sevoflurane: 'Sevoflurane', va_isoflurane: 'Isoflurane', va_desflurane: 'Desflurane', va_n2o: 'Nitrous oxide (%)', va_n2o_set: 'Set N₂O', va_dial: 'Vaporiser (%)', va_off: 'Vaporiser off', va_mask: 'Face mask on the circuit', va_help: 'Reaches the patient through the ventilator or bag, a supraglottic airway, a tube, or a sealed face mask on the circuit. One agent in the vaporiser; MAC values add and fall with age. Desflurane and isoflurane irritate the airway through a mask. Nitrous oxide limits the oxygen you can give: give 100 % oxygen when you stop it.', va_read: 'FI {fi} % · end-tidal {et} % · total {mac} MAC (MAC at this age {age} %)',
  px_vagal_mod: 'Modified Valsalva', px_vagal_std: 'Standard Valsalva', px_vagal_t: 'Strain against a closed glottis for 15 s, then lie flat with the legs raised (REVERT)', lab_cbg: 'Capillary glucose',
  fl_saline3: 'Saline 3 % (hypertonic)', fl_glucose5: 'Glucose 5 %', px_endoscopy: 'Endoscopy with band ligation', px_endo_ok: 'Varices banded: bleeding controlled', px_endo_fail: 'Bleeding not controlled: try again', px_endo_none: 'No variceal bleeding found',
  lv_ecgx: '12-lead patterns', lv_ecg_wpw: 'WPW', lv_ecg_lvh: 'LV hypertrophy', lv_ecg_lahb: 'Left anterior hemiblock', lv_ecg_nstemi: 'NSTEMI', lv_ecg_pericarditis: 'Pericarditis', lv_ecg_wellens: 'Wellens', lv_ecg_bigeminy: 'Bigeminy', lv_ecg_clear: 'Clear patterns',
  lv_w_ecg_wpw: 'WPW pattern', lv_w_ecg_lvh: 'LV hypertrophy', lv_w_ecg_lahb: 'left anterior hemiblock', lv_w_ecg_nstemi: 'NSTEMI pattern', lv_w_ecg_pericarditis: 'pericarditis pattern', lv_w_ecg_wellens: 'Wellens pattern', lv_w_ecg_bigeminy: 'ventricular bigeminy', lv_w_ecg_clear: 'ECG patterns cleared',
  e12_nstemi: 'ST depression with T inversion in the lateral leads (NSTEMI: check troponin)', e12_pericarditis: 'diffuse concave ST elevation with PR depression, ST depression in aVR (pericarditis)', e12_wpw: 'short PR, delta wave, wide QRS (pre-excitation, WPW)', e12_lvh: 'left ventricular hypertrophy (Sokolow-Lyon > 3.5 mV) with lateral strain', e12_lahb: 'left axis deviation: left anterior hemiblock', e12_wellens: 'deep symmetric T inversion in V2-V3 (Wellens: critical LAD stenosis)', e12_bigeminy: 'ventricular bigeminy',
  g_pacu: 'Recovery room', px_regional: 'Regional anaesthesia', px_regional_help: 'Spinal: hyperbaric bupivacaine 0.5 % (hip fracture: 10 mg or less). Epidural: aspirate, then a test dose (lidocaine 60 mg with epinephrine 15 mcg), then top-ups of bupivacaine 0.5 %.',
  px_spinal: 'Give spinal', px_spinal_dose: 'Hyperbaric bupivacaine 0.5 %', px_epi_test: 'Epidural test dose', px_epi_test_t: 'Lidocaine 60 mg with epinephrine 15 mcg: heart rate up >= 10/min in a minute = intravascular; fast leg block = intrathecal',
  px_epi_topup: 'Epidural top-up', px_epi_vol: 'Bupivacaine 0.5 %', px_assess: 'Check block height (cold, leg movement)', px_block: 'Sensory block {s} · Bromage {b}/3', px_noblock: 'No sensory or motor block',
  sc_apfel: 'Apfel (PONV)', sc_block: 'Block', sg_nausea: 'Nauseated', sg_vomit: 'Vomiting', sg_shiver: 'Shivering', sg_breath: 'Hands tingling, short of breath',
  lv_ponv: 'Nausea / vomiting', lv_w_ponv: 'nausea and vomiting', lv_high_spinal: 'Total spinal', lv_w_high_spinal: 'total spinal',
  ca_rule: 'elemental calcium · {ml} mL of the 10 % solution ({c} mmol/mL)',
  lvl_advanced: 'Advanced', mon_apnea: 'APNEA', tp_core: 'Core temp', tp_lost: 'Blood lost', tp_crcl: 'CrCl', aria_stage: '3D patient bedside view', aria_monitor: 'Patient monitor',
  lvl_title: 'Your level', lvl_q: 'Choose your level: it sets how much help you get during the case.', lvl_change: 'Change', lvl_beginner: 'Beginner', lvl_intermediate: 'Intermediate', lvl_expert: 'Expert',
  lvl_beginner_d: 'A coach shows what to do next, a checklist of the case that ticks as you go, and the key points. Guided procedures explain each step.',
  lvl_intermediate_d: 'A senior doctor gives a hint when you ask (3 per case) and speaks up if nothing happens for 2 minutes.',
  lvl_expert_d: 'No help: you manage the case alone, as in an exam.',
  say_patient: 'Patient:',
  cq_title: 'CPR quality', cq_depth: 'Depth', cq_rate: 'Rate', cq_recoil: 'Recoil', cq_ccf: 'Hands-on', cq_pause: 'Hands off {s} s', cq_switch: 'Switch in {s}', cq_switch_now: 'Switch compressor now',
  cq_tip_harder: 'Push harder: 5-6 cm', cq_tip_softer: 'Not so deep: 6 cm at most', cq_tip_faster: 'Faster: 100-120/min', cq_tip_slower: 'Slower: 100-120/min', cq_tip_recoil: 'Let the chest come all the way back up', cq_tip_switch: 'Two minutes: change the compressor', cq_tip_resume: 'Resume compressions: pauses under 10 s',
  dh_wait_nmb: 'Wait: the muscle relaxant is working ({pct} %), then intubate', dh_wait_preox: 'Wait: pre-oxygenation, end-tidal O2 {pct} % (target 90 %), {s} s at most', dh_wait_busy: 'Wait: under way ({s} s), {x}',
  dh_next: 'Next:', dh_senior: 'Senior:', dh_where: 'open {tab}', dh_back: 'Back to the guided step:', dh_press: 'Press here:', dh_tool: 'take this instrument and drag it onto the patient', dh_do: 'read it, then press here', dh_continue: 'Read what happened, then continue',
  co_title: 'Coach', co_next: 'Next', co_alldone: 'Everything on the checklist is done: keep the patient stable.', co_legend: '✓ done · ◐ in progress · ○ to do · ◇ to watch (keep it so) · · not yet relevant', co_points: 'Key points of this case',
  sn_title: 'Senior doctor', sn_intro: 'I am here if you need me. Ask when you are stuck.', sn_hint: 'Have you thought about this: {x}?', sn_auto: 'Nothing has happened for a while. What about: {x}?', sn_none: 'You have done what I would have done. Keep watching the patient.',
  sn_ask: 'Ask the senior ({n} left)', sn_noask: 'No more hints for this case',
  pw_why: 'Why?', pw_drag: 'drag “{tool}” from the instrument table below onto the marked spot on the patient (or press “Do it for me”).', pw_howto: 'What to do:', pw_press: 'press “Perform this step”.', pw_effects: 'This step will:',
  db_hints: '{n} senior hint(s) used', db_coached: 'played with the coach', db_nohelp: 'played without help',
  lv_seizure: 'Generalised seizure', lv_w_seizure: 'generalised seizure', sg_seizure: 'Generalised tonic-clonic seizure',
  niv_title: 'NIV and high-flow oxygen', niv_help: 'For a spontaneously breathing patient through a tight mask (CPAP / BiPAP) or nasal cannulae (high flow). BiPAP for hypercapnic failure (COPD, pH < 7.35); CPAP for pulmonary oedema; high flow for hypoxaemia.', niv_mode: 'Mode', niv_bipap: 'BiPAP', niv_cpap: 'CPAP', niv_hfno: 'High-flow nasal oxygen', niv_flow: 'Flow (L/min)', niv_start: 'Start / change', niv_off: 'Stop NIV / high flow',
  aw_v24: 'Venturi 24 %', aw_v28: 'Venturi 28 %', g_neuro: 'Seizures', lab_osm: 'Osmolality', lab_ket: 'Capillary ketones', lab_ketones: 'Capillary ketones',
  lv_wenck: 'AV block 2 (Wenckebach)', lv_lbbb: 'Left bundle branch block', lv_rbbb: 'Right bundle branch block', lv_bbb_off: 'No bundle branch block', lv_w_wenckebach: 'Wenckebach AV block', lv_w_lbbb: 'left bundle branch block', lv_w_rbbb: 'right bundle branch block', lv_w_bbb_off: 'bundle branch block removed',
  e12_rhythm_av_block2w: 'second-degree AV block, Mobitz I (Wenckebach): PR lengthens until a P is not conducted', e12_lbbb: 'left bundle branch block (QRS >= 120 ms, broad notched R in I, aVL, V5-V6, QS in V1-V3, discordant ST-T)', e12_rbbb: 'right bundle branch block (QRS >= 120 ms, rsR\' in V1-V2, wide S in I and V6)',
  lv_flutter: 'Atrial flutter', lv_avb1: 'AV block 1', lv_avb2: 'AV block 2 (Mobitz II)', lv_w_flutter: 'atrial flutter', lv_w_avblock1: 'first-degree AV block', lv_w_avblock2: 'Mobitz II AV block',
  e12_rhythm_flutter: 'atrial flutter (sawtooth waves, 2:1)', e12_rhythm_av_block1: 'first-degree AV block (PR > 200 ms)', e12_rhythm_av_block2: 'second-degree AV block, Mobitz II 2:1', lab_ag: 'Anion gap', sc_tof: 'TOF', sc_tof_ready: 'ratio >= 0.9: extubation possible', sc_curb: 'CRB-65 / CURB-65', sc_curb_t: '0-1 home · 2 admit · ≥ 3 severe',
  e12_help: '25 mm/s, 10 mm/mV. Read it yourself first, then open the reading.', e12_reading: 'Reading', e12_rate: 'Rate', e12_normal: 'no abnormality',
  e12_stemi_anterior: 'anterior ST elevation (V1-V4) with inferior reciprocal depression', e12_stemi_inferior: 'inferior ST elevation (II, III, aVF)', e12_stemi_lateral: 'lateral ST elevation', e12_peaked_t: 'peaked T waves', e12_wide_qrs: 'wide QRS', e12_sine_wave: 'sine-wave pattern', e12_u_waves: 'U waves', e12_long_qt: 'long QTc', e12_paced: 'paced rhythm: a spike before every wide QRS (capture)', e12_pace_no_capture: 'pacing spikes that no QRS follows: no capture, increase the current', e12_swipe: 'The sheet is wider than the screen: swipe it sideways to see every lead.',
  fl_mtp: 'Massive transfusion pack (RBC + plasma + platelets)', fl_mtp_t: 'One unit each, 1:1:1 (European trauma guideline)',
  lab_cardiac: 'Cardiac (hs-troponin T, NT-proBNP, D-dimer)', lab_dd: 'D-dimer', lab_creat: 'Creatinine', lab_urea: 'Urea', lab_renal: 'Renal (creatinine, urea)',
  lv_oeso: 'Oesophageal intubation', lv_brady: 'Sinus bradycardia', lv_avb3: 'Complete heart block', lv_ana: 'Anaphylaxis', lv_bronch: 'Bronchospasm', lv_mh: 'Malignant hyperthermia', lv_hypo: 'Hypoglycaemia',
  lv_w_oesophageal: 'oesophageal intubation', lv_w_brady: 'bradycardia', lv_w_avblock3: 'complete heart block', lv_w_anaphylaxis: 'anaphylaxis', lv_w_bronchospasm: 'bronchospasm', lv_w_mh: 'malignant hyperthermia', lv_w_hypoglycaemia: 'hypoglycaemia',
});
Object.assign(FR, {
  g_crisis: 'Médicaments de crise', g_cardio: 'Cardiovasculaire', g_metab: 'Métabolisme et hémostase', g_regional: 'Anesthésie locorégionale', route_im: 'IM', route_regional: 'bloc nerveux', route_iv: 'IV',
  px_title: 'Abords et monitorage invasif', px_io: 'Voie intra-osseuse', px_aline: 'Cathéter artériel (radial)', px_cvc: 'Voie veineuse centrale', px_site: 'Site', px_site_ijv: 'jugulaire interne', px_site_scv: 'sous-clavière', px_site_fem: 'fémorale', px_us: 'échoguidé', px_ng: 'Sonde nasogastrique', px_uc: 'Sonde urinaire',
  pc_title: 'Entraînement électrosystolique externe', pc_rate: 'Fréquence (/min)', pc_ma: 'Intensité (mA)', pc_start: 'Stimuler', pc_help: "Électrodes d'abord. Augmentez l'intensité jusqu'à ce que chaque spicule soit suivi d'un QRS et d'un pouls (capture, souvent vers {th} mA). Sédation et analgésie : la stimulation est douloureuse.", pc_off: 'Stimulation arrêtée', pc_capture: 'Capture : stimulé à {r}/min', pc_nocapture: "Pas de capture : augmentez l'intensité",
  sc_risk: 'Scores de risque', sc_pe_likely: 'EP la plus probable (Wells)', sc_risk_help: "D'après l'anamnèse du cas et le moniteur. PERC ne s'applique que si votre suspicion clinique est déjà faible ; CHA2DS2-VA seulement en fibrillation atriale.", sc_wells_likely: 'EP probable : imagerie', sc_wells_unlikely: "EP peu probable : D-dimères d'abord", sc_perc_neg: 'négatif', sc_perc_age: 'âge >= 50', sc_perc_hr: 'FC >= 100', sc_perc_spo2: 'SpO2 < 95 %', sc_perc_legSwelling: 'œdème du mollet', sc_perc_haemoptysis: 'hémoptysie', sc_perc_surgery: 'chirurgie récente', sc_perc_priorVte: 'antécédent de MTEV', sc_perc_hormones: 'hormones', sc_va_hi: 'anticoagulation recommandée', sc_va_mid: 'anticoagulation à envisager', sc_va_lo: "pas d'anticoagulation pour le risque d'AVC",
  od_ecg12: 'ECG 12 dérivations', sc_title: 'Scores et mesures invasives', sc_si: 'Index de choc', sc_uo: 'Diurèse',
  e12_rhythm_sinus_brady: 'bradycardie sinusale', e12_rhythm_sinus_tach: 'tachycardie sinusale', e12_rhythm_af: 'fibrillation atriale', e12_rhythm_svt: 'tachycardie supraventriculaire', e12_rhythm_vt_pulse: 'tachycardie ventriculaire', e12_rhythm_av_block3: 'BAV complet', e12_rhythm_vf: 'fibrillation ventriculaire', e12_rhythm_vt_pulseless: 'TV sans pouls', e12_rhythm_torsades: 'torsades de pointes', e12_rhythm_pea: 'activité organisée sans pouls', e12_rhythm_asystole: 'asystolie',
  lv_tdp: 'Torsades de pointes', lv_w_torsades: 'torsades de pointes',
  fl_kind: 'Soluté', fl_balanced: 'Cristalloïde balancé', fl_saline: 'NaCl 0,9 %',
  va_title: 'Anesthésiques inhalés', va_set: 'Régler l’évaporateur', va_agent: 'Agent', va_sevoflurane: 'Sévoflurane', va_isoflurane: 'Isoflurane', va_desflurane: 'Desflurane', va_n2o: 'Protoxyde d’azote (%)', va_n2o_set: 'Régler le N₂O', va_dial: 'Évaporateur (%)', va_off: 'Fermer l’évaporateur', va_mask: 'Masque facial sur le circuit', va_help: 'Arrive au patient par le respirateur ou le ballon, un dispositif supraglottique, une sonde, ou un masque facial étanche sur le circuit. Un seul agent dans l’évaporateur ; les MAC s’additionnent et baissent avec l’âge. Desflurane et isoflurane irritent les voies aériennes au masque. Le protoxyde limite l’oxygène délivrable : donnez 100 % d’oxygène à l’arrêt.', va_read: 'FI {fi} % · expiré {et} % · total {mac} MAC (MAC à cet âge {age} %)',
  px_vagal_mod: 'Valsalva modifiée', px_vagal_std: 'Valsalva standard', px_vagal_t: 'Effort à glotte fermée 15 s, puis allongé jambes surélevées (REVERT)', lab_cbg: 'Glycémie capillaire',
  fl_saline3: 'NaCl 3 % (hypertonique)', fl_glucose5: 'Glucosé 5 %', px_endoscopy: 'Endoscopie avec ligature élastique', px_endo_ok: 'Varices ligaturées : hémorragie contrôlée', px_endo_fail: 'Hémorragie non contrôlée : recommencer', px_endo_none: 'Pas d’hémorragie variqueuse',
  lv_ecgx: 'Aspects ECG 12 dérivations', lv_ecg_wpw: 'WPW', lv_ecg_lvh: 'HVG', lv_ecg_lahb: 'Hémibloc antérieur gauche', lv_ecg_nstemi: 'NSTEMI', lv_ecg_pericarditis: 'Péricardite', lv_ecg_wellens: 'Wellens', lv_ecg_bigeminy: 'Bigéminisme', lv_ecg_clear: 'Effacer les aspects',
  lv_w_ecg_wpw: 'aspect de WPW', lv_w_ecg_lvh: 'HVG', lv_w_ecg_lahb: 'hémibloc antérieur gauche', lv_w_ecg_nstemi: 'aspect de NSTEMI', lv_w_ecg_pericarditis: 'aspect de péricardite', lv_w_ecg_wellens: 'aspect de Wellens', lv_w_ecg_bigeminy: 'bigéminisme ventriculaire', lv_w_ecg_clear: 'aspects ECG effacés',
  e12_nstemi: 'sous-décalage ST avec T négatives en latéral (NSTEMI : doser la troponine)', e12_pericarditis: 'sus-décalage ST diffus concave avec sous-décalage du PR, miroir en aVR (péricardite)', e12_wpw: 'PR court, onde delta, QRS larges (pré-excitation, WPW)', e12_lvh: 'hypertrophie ventriculaire gauche (Sokolow-Lyon > 3,5 mV) avec surcharge latérale', e12_lahb: 'axe gauche : hémibloc antérieur gauche', e12_wellens: 'ondes T négatives profondes et symétriques en V2-V3 (Wellens : sténose critique de l’IVA)', e12_bigeminy: 'bigéminisme ventriculaire',
  g_pacu: 'Salle de réveil', px_regional: 'Anesthésie locorégionale', px_regional_help: 'Rachianesthésie : bupivacaïne hyperbare 0,5 % (fracture du col : 10 mg ou moins). Péridurale : aspirer, dose test (lidocaïne 60 mg adrénalinée 15 µg), puis réinjections de bupivacaïne 0,5 %.',
  px_spinal: 'Rachianesthésie', px_spinal_dose: 'Bupivacaïne hyperbare 0,5 %', px_epi_test: 'Dose test péridurale', px_epi_test_t: 'Lidocaïne 60 mg adrénalinée 15 µg : FC +10/min en une minute = intravasculaire ; bloc moteur rapide = intrathécal',
  px_epi_topup: 'Réinjection péridurale', px_epi_vol: 'Bupivacaïne 0,5 %', px_assess: 'Tester le niveau du bloc (froid, mobilité)', px_block: 'Bloc sensitif {s} · Bromage {b}/3', px_noblock: 'Pas de bloc sensitif ni moteur',
  sc_apfel: 'Apfel (NVPO)', sc_block: 'Bloc', sg_nausea: 'Nauséeuse', sg_vomit: 'Vomissements', sg_shiver: 'Frissons', sg_breath: 'Fourmillements des mains, dyspnée',
  lv_ponv: 'Nausées / vomissements', lv_w_ponv: 'nausées et vomissements', lv_high_spinal: 'Rachianesthésie totale', lv_w_high_spinal: 'rachianesthésie totale',
  ca_rule: 'calcium élément · {ml} mL de solution à 10 % ({c} mmol/mL)',
  lvl_advanced: 'Avancé', mon_apnea: 'APNÉE', tp_core: 'Temp centrale', tp_lost: 'Sang perdu', tp_crcl: 'ClCr', aria_stage: 'Vue 3D du patient au lit', aria_monitor: 'Moniteur du patient',
  lvl_title: 'Votre niveau', lvl_q: "Choisissez votre niveau : il règle l'aide que vous recevez pendant le cas.", lvl_change: 'Changer', lvl_beginner: 'Débutant', lvl_intermediate: 'Intermédiaire', lvl_expert: 'Expert',
  lvl_beginner_d: 'Un coach indique quoi faire ensuite, une liste du cas qui se coche au fur et à mesure, et les points clés. Les gestes guidés expliquent chaque étape.',
  lvl_intermediate_d: 'Un médecin senior donne un indice quand vous le demandez (3 par cas) et intervient si rien ne se passe pendant 2 minutes.',
  lvl_expert_d: 'Sans aide : vous gérez le cas seul, comme à un examen.',
  say_patient: 'Patient :',
  cq_title: 'Qualité de la RCP', cq_depth: 'Profondeur', cq_rate: 'Fréquence', cq_recoil: 'Relâchement', cq_ccf: 'Fraction', cq_pause: 'Mains levées {s} s', cq_switch: 'Relais dans {s}', cq_switch_now: 'Changez de masseur',
  cq_tip_harder: 'Appuyez plus fort : 5-6 cm', cq_tip_softer: 'Moins profond : 6 cm au plus', cq_tip_faster: 'Plus vite : 100-120/min', cq_tip_slower: 'Moins vite : 100-120/min', cq_tip_recoil: 'Laissez le thorax remonter complètement', cq_tip_switch: 'Deux minutes : changez de masseur', cq_tip_resume: 'Reprenez les compressions : pauses de moins de 10 s',
  dh_wait_nmb: 'Attendez : le curare agit ({pct} %), puis intubez', dh_wait_preox: 'Attendez : préoxygénation, FeO2 {pct} % (cible 90 %), {s} s au plus', dh_wait_busy: 'Attendez : en cours ({s} s), {x}',
  dh_next: 'Ensuite :', dh_senior: 'Senior :', dh_where: 'ouvrez {tab}', dh_back: "Retour à l'étape guidée :", dh_press: 'Appuyez ici :', dh_tool: 'prenez cet instrument et glissez-le sur le patient', dh_do: 'lisez-la, puis appuyez ici', dh_continue: 'Lisez ce qui s’est passé, puis continuez',
  co_title: 'Coach', co_next: 'Ensuite', co_alldone: 'Tout est fait sur la liste : gardez le patient stable.', co_legend: '✓ fait · ◐ en cours · ○ à faire · ◇ à surveiller (le garder ainsi) · · pas encore pertinent', co_points: 'Points clés du cas',
  sn_title: 'Médecin senior', sn_intro: 'Je suis là si besoin. Demandez quand vous bloquez.', sn_hint: 'Avez-vous pensé à ceci : {x} ?', sn_auto: 'Il ne se passe rien depuis un moment. Et si : {x} ?', sn_none: 'Vous avez fait ce que j’aurais fait. Continuez à surveiller le patient.',
  sn_ask: 'Demander au senior ({n} restants)', sn_noask: 'Plus d’indice pour ce cas',
  pw_why: 'Pourquoi ?', pw_drag: 'faites glisser « {tool} » depuis la table d’instruments ci-dessous vers la zone indiquée sur le patient (ou « Le faire pour moi »).', pw_howto: 'Que faire :', pw_press: 'appuyez sur « Réaliser cette étape ».', pw_effects: 'Cette étape va :',
  db_hints: '{n} indice(s) du senior utilisé(s)', db_coached: 'joué avec le coach', db_nohelp: 'joué sans aide',
  lv_seizure: 'Crise généralisée', lv_w_seizure: 'crise généralisée', sg_seizure: 'Crise tonico-clonique généralisée',
  niv_title: 'VNI et oxygène à haut débit', niv_help: 'Pour un patient en ventilation spontanée, par masque étanche (CPAP / VNI à deux niveaux) ou canules nasales (haut débit). VNI pour l’insuffisance hypercapnique (BPCO, pH < 7,35) ; CPAP pour l’œdème pulmonaire ; haut débit pour l’hypoxémie.', niv_mode: 'Mode', niv_bipap: 'VNI (BiPAP)', niv_cpap: 'CPAP', niv_hfno: 'Oxygène nasal à haut débit', niv_flow: 'Débit (L/min)', niv_start: 'Démarrer / modifier', niv_off: 'Arrêter VNI / haut débit',
  aw_v24: 'Venturi 24 %', aw_v28: 'Venturi 28 %', g_neuro: 'Convulsions', lab_osm: 'Osmolalité', lab_ket: 'Cétonémie capillaire', lab_ketones: 'Cétonémie capillaire',
  lv_wenck: 'BAV 2 (Wenckebach)', lv_lbbb: 'Bloc de branche gauche', lv_rbbb: 'Bloc de branche droit', lv_bbb_off: 'Pas de bloc de branche', lv_w_wenckebach: 'BAV de Wenckebach', lv_w_lbbb: 'bloc de branche gauche', lv_w_rbbb: 'bloc de branche droit', lv_w_bbb_off: 'bloc de branche retiré',
  e12_rhythm_av_block2w: 'BAV du deuxième degré Mobitz I (Wenckebach) : allongement progressif du PR jusqu’à une onde P bloquée', e12_lbbb: 'bloc de branche gauche (QRS >= 120 ms, R large crochetée en DI, aVL, V5-V6, QS en V1-V3, ST-T discordant)', e12_rbbb: 'bloc de branche droit (QRS >= 120 ms, rsR\' en V1-V2, S large en DI et V6)',
  lv_flutter: 'Flutter atrial', lv_avb1: 'BAV 1', lv_avb2: 'BAV 2 (Mobitz II)', lv_w_flutter: 'flutter atrial', lv_w_avblock1: 'BAV du premier degré', lv_w_avblock2: 'BAV Mobitz II',
  e12_rhythm_flutter: 'flutter atrial (ondes en dents de scie, 2:1)', e12_rhythm_av_block1: 'BAV du premier degré (PR > 200 ms)', e12_rhythm_av_block2: 'BAV du deuxième degré Mobitz II 2:1', lab_ag: 'Trou anionique', sc_tof: 'TOF', sc_tof_ready: 'rapport >= 0,9 : extubation possible', sc_curb: 'CRB-65 / CURB-65', sc_curb_t: '0-1 domicile · 2 hôpital · ≥ 3 grave',
  e12_help: "25 mm/s, 10 mm/mV. Lisez-le d'abord vous-même, puis ouvrez l'interprétation.", e12_reading: 'Interprétation', e12_rate: 'Fréquence', e12_normal: 'aucune anomalie',
  e12_stemi_anterior: 'sus-décalage ST antérieur (V1-V4) avec miroir inférieur', e12_stemi_inferior: 'sus-décalage ST inférieur (DII, DIII, aVF)', e12_stemi_lateral: 'sus-décalage ST latéral', e12_peaked_t: 'ondes T pointues', e12_wide_qrs: 'QRS larges', e12_sine_wave: 'aspect sinusoïdal', e12_u_waves: 'ondes U', e12_long_qt: 'QTc long', e12_paced: 'rythme électro-entraîné : un spike avant chaque QRS large (capture)', e12_pace_no_capture: 'spikes sans QRS derrière : pas de capture, augmenter l\'intensité', e12_swipe: 'La feuille est plus large que l\'écran : faites-la glisser pour voir toutes les dérivations.',
  fl_mtp: 'Pack de transfusion massive (CGR + plasma + plaquettes)', fl_mtp_t: 'Une unité de chaque, 1:1:1 (recommandation européenne trauma)',
  lab_cardiac: 'Cardiaque (troponine hs T, NT-proBNP, D-dimères)', lab_dd: 'D-dimères', lab_creat: 'Créatinine', lab_urea: 'Urée', lab_renal: 'Rénal (créatinine, urée)',
  lv_oeso: 'Intubation œsophagienne', lv_brady: 'Bradycardie sinusale', lv_avb3: 'BAV complet', lv_ana: 'Anaphylaxie', lv_bronch: 'Bronchospasme', lv_mh: 'Hyperthermie maligne', lv_hypo: 'Hypoglycémie',
  lv_w_oesophageal: 'intubation œsophagienne', lv_w_brady: 'bradycardie', lv_w_avblock3: 'BAV complet', lv_w_anaphylaxis: 'anaphylaxie', lv_w_bronchospasm: 'bronchospasme', lv_w_mh: 'hyperthermie maligne', lv_w_hypoglycaemia: 'hypoglycémie',
});
export function t(key, vars) {
  const dict = lang === 'fr' ? FR : EN;
  let v = dict[key] ?? EN[key] ?? key;
  if (typeof v === 'string' && vars) v = v.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : ''));
  return v;
}
/** A rhythm of the engine in the reader's words: the monitor, the log, the arrest alert and the instructor's screen never show its code. */
export const rhythmName = (key) => (key ? (lang === 'fr' ? FR : EN)[`rh_${key}`] ?? String(key).replace(/_/g, ' ') : '');
export const drugName = (k, fallback) => (lang === 'fr' ? DRUG_FR[k] : null) || fallback || k;
/** A number as the reader's language writes it: 0.5 in English, 0,5 in French. d: decimals (left out: as it stands). Every number shown on
 *  screen goes through here, so a French learner never reads a decimal point beside a French text that uses a comma. */
export const num = (x, d) => { const v = Number(x); if (x == null || x === '' || !Number.isFinite(v)) return '-'; const s = d == null ? String(x) : v.toFixed(d); return lang === 'fr' ? s.replace('.', ',') : s; };
/** "Label: value", with the space French puts before the colon (one that does not break the line). */
export const pair = (label, value) => `${label}${lang === 'fr' ? '\u00a0: ' : ': '}${value}`;
/** A dose unit in words: only "units" differs between the two languages. */
export const unitName = (u) => (u === 'units' ? t('u_units') : u);
// The 19 later cases in French (title, summary, objectives)
Object.assign(SCEN_FR, {
  anaphylaxis: { title: "Anaphylaxie à l'induction", summary: "Femme de 38 ans (165 cm, 64 kg), tout juste induite et intubée pour une cœlioscopie. Une minute après l'antibiotique et le curare, la pression chute, la pression des voies aériennes monte et le thorax rougit. Reconnaissez-la et traitez-la.", learning: ["Anaphylaxie peranesthésique : hypotension brutale, pression des voies aériennes élevée (bronchospasme), rougeur ou aucun signe cutané. Curares et antibiotiques sont les causes habituelles (NAP6).", "L'adrénaline est le traitement : 0,5 mg IM ou, sous anesthésie, bolus IV de 50 µg titrés selon l'effet, puis une perfusion si cela récidive.", "Remplissez vite : les capillaires fuient et le patient est vide.", "Antihistaminiques et corticoïdes ne font plus partie du traitement d'urgence."] },
  mh_crisis: { title: 'Hyperthermie maligne', summary: "Homme de 24 ans (180 cm, 78 kg), intubé avec succinylcholine et entretenu au sévoflurane pour une appendicectomie. Au bout de vingt minutes, l'EtCO2 monte malgré l'augmentation de la ventilation et il devient tachycarde. Trouvez la cause et traitez-la.", learning: ["Le signe le plus précoce est une hausse inexpliquée de l'EtCO2 malgré l'augmentation de la ventilation, avec une tachycardie ; la température monte plus tard.", "Arrêtez l'halogéné, hyperventilez en oxygène à 100 %, appelez à l'aide et donnez du dantrolène 2,5 mg/kg, à répéter toutes les 10 min jusqu'à contrôle.", "Refroidissez activement, traitez l'hyperkaliémie et surveillez les troubles du rythme et la rhabdomyolyse."] },
  last_block: { title: "Toxicité des anesthésiques locaux après un bloc nerveux", summary: "Femme de 70 ans (158 cm, 55 kg), bloc fémoral à la bupivacaïne pour une fracture de hanche. Peu après l'injection, elle devient confuse et ne répond plus. Traitez ce qui se passe.", learning: ["Confusion, convulsions puis troubles du rythme et collapsus peu après un anesthésique local : pensez à la toxicité systémique (LAST).", "Arrêtez l'injection, appelez à l'aide, oxygénez, traitez les convulsions et donnez l'émulsion lipidique à 20 % : 1,5 mL/kg en 1 min, puis 0,25 mL/kg/min, 12 mL/kg au maximum en tout.", "En arrêt cardiaque, adrénaline en petits bolus (1 µg/kg au plus, pas 1 mg), pas de vasopressine, et poursuivez la RCP : la récupération peut être longue."] },
  heart_block: { title: 'Bloc auriculo-ventriculaire complet avec choc', summary: "Homme de 78 ans (172 cm, 74 kg), hypertendu et diabétique de type 2, a des malaises toute la journée et il est maintenant gris et somnolent. Le scope montre un rythme très lent. Stabilisez-le.", learning: ["Une bradycardie avec choc, syncope, ischémie ou insuffisance cardiaque se traite tout de suite : atropine 500 µg (jusqu'à 3 mg), puis entraînement électrosystolique ou perfusion d'adrénaline/isoprénaline.", "L'atropine marche rarement dans un bloc complet sous-nodal : passez tôt à l'entraînement électrosystolique.", "Entraînement transcutané : électrodes, mode sentinelle, fréquence 60-70, augmentez l'intensité jusqu'à ce que chaque spicule donne un QRS ET un pouls. C'est douloureux : analgésie et sédation."] },
  torsades: { title: 'Torsades de pointes', summary: "Femme de 66 ans (162 cm, 60 kg) sous sotalol pour une fibrillation atriale et traitée pour une hypertension, diarrhée depuis trois jours. Elle est scopée aux urgences avec un pouls lent quand elle perd brutalement connaissance. Reconnaissez le rythme, traitez-le et empêchez la récidive.", learning: ["La torsade de pointes est une TV polymorphe dont l'axe des QRS tourne autour de la ligne de base, sur un QT long. Sans pouls ou prolongée : défibrillez.", "Donnez 2 g de sulfate de magnésium IV même si la magnésémie est normale ; il prévient les récidives sans raccourcir le QT.", "Corrigez la kaliémie (viser 4,5-5), arrêtez tout médicament qui allonge le QT (ici le sotalol) et évitez l'amiodarone.", "Récidives après des pauses : accélérez la fréquence par isoprénaline ou entraînement électrosystolique."] },
  dka: { title: 'Acidocétose diabétique', summary: "Femme de 22 ans (165 cm, 55 kg), diabétique de type 1, vomit depuis deux jours et a arrêté son insuline faute de manger. Elle est somnolente, respire profondément et elle est déshydratée. Confirmez le diagnostic et conduisez les quatre premières heures du traitement.", learning: ["Acidocétose : cétonémie >= 3 mmol/L (ou cétonurie 2+), glycémie > 11 mmol/L ou diabète connu, et HCO3 < 15 ou pH < 7,3.", "Le remplissage d'abord (NaCl 0,9 % 1 L la première heure), puis insuline IV à débit fixe 0,1 U/kg/h, sans bolus.", "L'insuline et la correction de l'acidose font entrer le potassium dans les cellules : ajoutez 40 mmol/L de potassium au soluté dès que K < 5,5, contrôle toutes les heures.", "Quand la glycémie passe sous 14 mmol/L, continuez l'insuline et ajoutez du glucosé 10 % à 125 mL/h : la cible est la cétonémie, pas la glycémie."] },
  status_epilepticus: { title: 'État de mal épileptique', summary: "Homme de 34 ans (178 cm, 80 kg), épileptique, à court de traitement. Les secours l'amènent encore en crise : elle a commencé il y a environ 5 minutes. Pas encore de voie veineuse. Arrêtez la crise et protégez-le.", learning: ["Une crise qui dure 5 minutes est un état de mal : traitez, n'attendez pas.", "Première ligne : une benzodiazépine, midazolam 10 mg IM sans voie veineuse ou lorazépam 4 mg IV ; une seule répétition après 5-10 min si la crise continue.", "Les benzodiazépines marchent moins bien à mesure que la crise dure. À 20 minutes, deuxième ligne : lévétiracétam 60 mg/kg (max 4,5 g), fosphénytoïne ou valproate.", "Contrôlez la glycémie, donnez de l'oxygène, protégez les voies aériennes. Toujours en crise à 40 minutes : anesthésie et intubation (état de mal réfractaire)."] },
  copd_exacerbation: { title: 'Exacerbation de BPCO', summary: "Homme de 71 ans (172 cm, 68 kg), BPCO sévère, plus essoufflé depuis trois jours avec davantage d'expectorations. Il est assis, tire sur ses muscles du cou et il est somnolent. Donnez le bon oxygène, traitez l'obstruction et décidez de l'assistance ventilatoire.", learning: ["BPCO à risque de rétention de CO2 : visez une SpO2 de 88-92 % avec un masque Venturi 24-28 % ; l'oxygène à forte concentration fait monter la PaCO2 (moins de vasoconstriction hypoxique, effet Haldane, moins de commande hypoxique).", "Traitez l'obstruction : salbutamol nébulisé (avec ipratropium), prednisolone 30-40 mg, antibiotique si l'expectoration est purulente.", "Faites un gaz du sang tôt. Si pH < 7,35 et PaCO2 > 6,5 kPa (49 mmHg) persistent après le traitement médical, débutez une VNI à deux niveaux (IPAP 15 puis 20 et plus, EPAP 4-5) et recontrôlez le gaz dans les 1-2 h."] },
  svt: { title: 'Tachycardie à QRS fins', summary: "Femme de 32 ans (165 cm, 60 kg), cœur rapide et régulier depuis 40 minutes. Elle est anxieuse mais parle, pression 112/70. Faites le diagnostic et ramenez-la en rythme sinusal sans danger.", learning: ["Tachycardie régulière à QRS fins sans signe de gravité (choc, syncope, ischémie, insuffisance cardiaque) : manœuvres vagales d'abord. La manœuvre de Valsalva modifiée (effort 15 s puis allongée jambes levées) réussit environ 2,5 fois plus que la manœuvre classique.", "Puis adénosine 6 mg en bolus rapide avec rinçage dans une grosse veine, puis 12 mg, puis 18 mg. Prévenez la patiente : quelques secondes de gêne thoracique et une pause sur le scope.", "Cardioversion synchronisée seulement si elle devient instable ou si les médicaments échouent."] },
  hyperkalaemia: { title: 'Hyperkaliémie sévère', summary: "Homme de 64 ans (175 cm, 80 kg), insuffisant rénal chronique sous IEC, se sent faible. Sa kaliémie au gaz du sang est à 7,0 mmol/L. Protégez son cœur et faites baisser le potassium.", learning: ["K >= 6,5 est sévère : ECG 12 dérivations et scope. Ondes T pointues, ondes P aplaties et QRS qui s'élargit annoncent l'arrêt.", "Le calcium d'abord si l'ECG est anormal : il protège le cœur en quelques minutes mais ne baisse pas le potassium.", "Faites entrer le potassium dans les cellules : insuline 10 U avec 25 g de glucose (baisse d'environ 0,6-1 mmol/L en 30-60 min) et salbutamol nébulisé 10-20 mg. Puis éliminez-le (dialyse, chélateurs) et arrêtez la cause.", "L'insuline peut donner une hypoglycémie pendant des heures : contrôlez la glycémie régulièrement."] },
  hypoglycaemia: { title: 'Hypoglycémie', summary: "Femme de 68 ans (160 cm, 70 kg), diabétique de type 2, sous insuline lente depuis la semaine dernière. Sa fille l'a trouvée somnolente et en sueur ; ses propos sont incohérents. Trouvez la cause et traitez-la durablement.", learning: ["Tout patient somnolent, confus ou qui convulse : contrôlez la glycémie. L'hypoglycémie est < 4 mmol/L.", "Inconsciente ou incapable d'avaler : glucose IV 15-20 g (150-200 mL de G10 % ou 75-100 mL de G20 %), ou glucagon 1 mg IM sans voie veineuse. Recontrôlez après 10-15 min.", "Avec une insuline lente ou un sulfamide, elle récidive : débutez une perfusion de glucose et continuez les contrôles."] },
  mobitz_brady: { title: 'Bradycardie sur bloc de Mobitz II', summary: "Homme de 72 ans (176 cm, 78 kg), deux malaises ce matin. Pouls lent et pression basse. Analysez le rythme, traitez-le et protégez-le de l'asystolie.", learning: ["Bradycardie avec signes de gravité (choc, syncope, ischémie, insuffisance cardiaque) : atropine 500 µg IV, à répéter jusqu'à 3 mg.", "Mobitz II, bloc complet, pause récente > 3 s ou asystolie exposent à l'asystolie : mettez en place une mesure d'attente même si l'atropine aide (entraînement électrosystolique, isoprénaline 5 µg/min ou adrénaline 2-10 µg/min) et demandez une sonde d'entraînement endocavitaire.", "Dans le Mobitz II le bloc est sous-nodal : l'atropine change peu de chose."] },
  hyponatraemia: { title: 'Hyponatrémie sévère symptomatique', summary: "Femme de 72 ans (160 cm, 62 kg) sous diurétique thiazidique depuis trois semaines. Depuis hier elle vomit et elle est confuse ; elle est maintenant très somnolente. Trouvez la cause, traitez le danger et ne corrigez pas trop.", learning: ["Une hyponatrémie avec des symptômes sévères (vomissements, somnolence profonde, convulsions, coma) est une urgence quelle qu'en soit la cause : l'œdème cérébral tue.", "Donnez 150 mL de NaCl 3 % en 20 minutes, contrôlez la natrémie, et répétez jusqu'à deux fois jusqu'à une hausse de 5 mmol/L.", "Puis arrêtez : limitez la hausse à 10 mmol/L les premières 24 heures (8 ensuite). Une correction trop rapide expose à la myélinolyse osmotique.", "Arrêtez le thiazidique. Jamais de soluté hypotonique."] },
  pulmonary_oedema: { title: 'Œdème aigu du poumon', summary: "Homme de 74 ans (172 cm, 82 kg), insuffisant cardiaque, réveillé par une détresse respiratoire. Il est assis bien droit, gris et en sueur, avec une expectoration rose mousseuse et une pression à 190/115. Soulagez-le.", learning: ["OAP hypertensif : les poumons sont inondés car le cœur gauche ne peut pas se vider contre la postcharge. Asseyez le patient.", "Les recommandations ESC 2026 parlent d'insuffisance cardiaque décompensée, et non aiguë, et ne gardent que deux phénotypes : fraction d'éjection inférieure à 50 % (altérée) ou 50 % et plus (préservée).", "CPAP ou VNI à deux niveaux tôt : elle rouvre les alvéoles inondées et diminue le travail respiratoire.", "Dérivé nitré IV si la systolique dépasse 110 mmHg (il baisse précharge et postcharge), et furosémide IV 40 mg (ou la dose habituelle).", "Pas de remplissage. Cherchez le facteur déclenchant : ischémie (ECG 12 dérivations), trouble du rythme, traitement non pris."] },
  hypertensive_emergency: { title: 'Urgence hypertensive', summary: "Homme de 58 ans (176 cm, 88 kg), a arrêté ses antihypertenseurs il y a un mois. Céphalée intense, vision floue, propos confus. Pression à 230/140. Faites-la baisser sans danger.", learning: ["Une urgence hypertensive est une pression très élevée AVEC une atteinte aiguë d'organe (cerveau, cœur, rein, rétine, aorte). Sans atteinte d'organe, ce n'est pas une urgence.", "Baissez la pression moyenne de 20-25 % sur les premières heures avec un médicament IV titrable (labétalol, urapidil, nicardipine) : le cerveau s'est adapté à la pression élevée et une baisse rapide provoque un AVC.", "Exceptions qui demandent une cible plus rapide et plus basse : dissection aortique, œdème aigu du poumon, prééclampsie.", "Surveillez la pression de façon invasive et répétez de petites doses."] },
  variceal_bleed: { title: 'Hémorragie par rupture de varices', summary: "Homme de 54 ans (178 cm, 80 kg), cirrhose alcoolique, vomit une grande quantité de sang rouge en salle d'attente. Il est pâle, en sueur et ictérique, l'abdomen distendu. Réanimez-le et arrêtez le saignement.", learning: ["Une hématémèse chez un cirrhotique est variqueuse jusqu'à preuve du contraire. Deux grosses voies veineuses, groupe et compatibilité.", "Débutez tout de suite un vasoactif, avant l'endoscopie (terlipressine 2 mg IV) : il baisse la pression portale. Antibioprophylaxie dès l'arrivée (ceftriaxone 1 g) ; un patient bien compensé (Child-Pugh A) peut n'avoir besoin que d'une cure plus courte, voire d'aucune.", "Transfusez de façon restrictive jusqu'à une hémoglobine de 7-8 g/dL et ne remplissez pas trop : plus de volume, c'est plus de pression portale et plus de saignement.", "Ligature endoscopique dans les 12 heures, dès que possible s'il est instable ; protégez les voies aériennes s'il est somnolent ou vomit du sang. L'acide tranexamique n'aide pas, et le plasma donné pour l'INR ajoute du volume et peut augmenter la pression portale."] },
  spinal_hypotension: { title: 'Hypotension après une rachianesthésie', summary: "Femme de 82 ans (155 cm, 52 kg), fracture du col du fémur, vient d'avoir une rachianesthésie avec 12,5 mg de bupivacaïne hyperbare 0,5 % pour une prothèse intermédiaire. Elle est scopée et perfusée. Prenez-la en charge pendant les 25 prochaines minutes.", learning: ["La rachianesthésie bloque le sympathique sous le niveau du bloc : artérioles et veines se dilatent. Plus le bloc est haut et la patiente âgée, plus la pression chute.", "Pour une fracture de hanche, petite dose (bupivacaïne hyperbare 10 mg ou moins) et pression à moins de 20 % de la valeur de base : traitez tôt par un vasopresseur (phényléphrine 50-100 µg, éphédrine 3-6 mg ou noradrénaline en perfusion) plutôt que par des litres de soluté.", "Un bloc à T4 ou au-dessus atteint les fibres cardio-accélératrices : le cœur ne peut pas accélérer et un retour veineux bas peut donner une bradycardie brutale. Éphédrine ou atropine, jambes surélevées.", "Les nausées après une rachianesthésie sont le plus souvent dues à l'hypotension : corrigez d'abord la pression."] },
  high_spinal: { title: 'Bloc trop étendu après une réinjection péridurale', summary: "Homme de 52 ans (178 cm, 85 kg) avec un cathéter péridural pour une prothèse de genou. Un collègue vient de réinjecter 15 mL de bupivacaïne 0,5 % sans dose test et a quitté la salle. Une minute plus tard il dit que ses mains fourmillent et qu'il respire mal. Prenez-le en charge.", learning: ["Mains qui fourmillent ou faibles, difficulté à respirer ou à parler et pression qui baisse peu après une dose péridurale : le bloc est trop haut. Un cathéter peut être ou migrer dans l'espace sous-arachnoïdien : aspirez toujours, faites une dose test et restez auprès du patient.", "Bloc étendu : appelez à l'aide, arrêtez la péridurale, oxygène, assistez la ventilation (ballon-masque puis intubation si le bloc atteint le diaphragme), vasopresseur et atropine ou adrénaline pour la bradycardie ; surélevez les jambes.", "Le patient peut être parfaitement conscient tout en étant incapable de respirer ou de bouger : parlez-lui, et sédatez une fois les voies aériennes sécurisées.", "Le bloc se lève en 1-2 heures : assistez-le jusque-là."] },
  pacu_ponv: { title: 'Salle de réveil : nausées, vomissements et frissons', summary: "Femme de 34 ans (165 cm, 62 kg), non fumeuse, a vomi après sa dernière opération ; elle arrive en salle de réveil après une cholécystectomie cœlioscopique. Elle a reçu 10 mg de morphine et aucun antiémétique. Elle est réveillée, froide et grelotte. Prenez-la en charge en salle de réveil.", learning: ["Score d'Apfel : femme, non-fumeuse, antécédent de NVPO ou mal des transports, morphiniques postopératoires. Quatre facteurs : environ 80 % de risque. Le cinquième consensus (2026) donne deux antiémétiques en prophylaxie à tout adulte quel que soit le risque, et trois ou quatre à partir de trois facteurs : elle aurait dû en recevoir trois.", "Traitement de secours avec une classe non encore donnée (ondansétron 4 mg ou dropéridol 0,625-1,25 mg). La dexaméthasone met 1-2 heures à agir : c'est une prophylaxie, pas un secours.", "Frissons postopératoires : réchauffement actif (air pulsé), oxygène (ils augmentent la consommation d'oxygène), et péthidine 25 mg IV s'ils persistent.", "Sortie de salle de réveil seulement quand la température centrale est d'au moins 36,0 °C."] },
});
// The refusals (engine: patient.js, ett.js, infection.js; client: sim.js, live.js) are English; in French they are shown translated.
const ERR_FR = {
  'patient in cardiac arrest': 'Patient en arrêt cardiaque', 'surgical airway in place': 'Abord trachéal chirurgical en place',
  'no active session': 'Aucun cas en cours', 'no pending order': 'Aucun ordre en attente', 'attempt in progress': 'Tentative en cours', 'unknown order': 'Ordre inconnu',
  'unknown drug': 'Médicament inconnu', 'unknown antibiotic': 'Antibiotique inconnu',
  'patient not relaxed: laryngospasm / bucking': 'Patient non curarisé : laryngospasme / toux sur la sonde',
  'pads first': "Posez d'abord les électrodes", 'not charged': 'Défibrillateur non chargé', 'no pads': 'Pas d\'électrodes posées',
  'no ward course in this case': "Pas de séjour en service dans ce cas", 'the event cannot be recorded': "Cette action ne peut pas être enregistrée", 'no tracheal tube': 'Pas de sonde trachéale',
  'no line to remove': 'Aucune ligne à retirer', 'no infusion for this drug': 'Pas de perfusion en cours pour ce médicament',
  'missing or non-numeric required parameter': 'Paramètre obligatoire manquant ou non numérique',
  'insert the bronchoscope first': "Introduisez d'abord le fibroscope", 'duplicate order id': "Numéro d'ordre déjà utilisé",
  'chest drain insertion in progress': 'Pose du drain thoracique en cours', 'busy with another airway procedure': 'Un autre geste sur les voies aériennes est en cours',
  'bronchoscopy needs a tracheal tube': 'La fibroscopie demande une sonde trachéale',
  'airway already secured': 'Voies aériennes déjà sécurisées',
  'a spinal has already been given': 'La rachianesthésie a déjà été faite', 'a pneumothorax is already present': 'Un pneumothorax est déjà présent',
  'a drain is already in place on this side': 'Un drain est déjà en place de ce côté',
};
const ERR_FR_RE = [
  [/^parameter (\w+) must be a finite number$/, 'Le paramètre $1 doit être un nombre'],
  [/^(\S+) is not prescribed$/, "$1 n'est pas prescrit"], [/^(\S+) is already prescribed$/, '$1 est déjà prescrit'],
  [/^(\S+) has no (\w+) form here$/, "$1 n'existe pas en forme $2 ici"], [/^unknown event (.*)$/, 'Événement inconnu $1'],
  [/^amount must be more than 0 and at most (\S+) (\S+)$/, 'La dose doit être supérieure à 0 et au plus de $1 $2'],
  [/^rate must be in \[0, (\S+)\] (\S+)$/, 'Le débit doit être compris entre 0 et $1 $2'],
  [/^(\w+) must be in \[(\S+), (\S+)\]$/, 'La valeur $1 doit être comprise entre $2 et $3'],
];
/** The line of detail under a scored criterion (the engine writes it in short English), in the current language. */
export function detailText(msg) {
  const fr = lang === 'fr', words = (k) => k.replace(/[A-Z]/g, c => ' ' + c.toLowerCase());
  return detailLine(msg, { fr, t, drug: (k) => (DRUG_FR[k] ? (fr ? DRUG_FR[k] : words(k)) : ABX_EN[k] ? t('abx_' + k) : null) });
}
/** What an order gives back at once (scenarios.js, orderResult, written in English there), in the current language. */
const RESULT = { 'ST elevation V1-V5, reciprocal inferior depression: anterior STEMI': 'or_stemi', 'high-sensitivity troponin pending (design)': 'or_trop' };
export const resultText = (msg) => (RESULT[msg] ? t(RESULT[msg]) : msg);
/** An engine refusal in the current language (unknown messages are shown as they are). */
export function errText(msg) {
  if (lang !== 'fr' || typeof msg !== 'string') return msg;
  if (ERR_FR[msg]) return ERR_FR[msg];
  for (const [re, fr] of ERR_FR_RE) if (re.test(msg)) return msg.replace(re, fr);
  return msg;
}
// short names for the drug pages (the chips at the top of the Drugs section)
Object.assign(EN, { g_hypnotics_s: 'Hypnotics', g_opioids_s: 'Opioids', g_nmb_s: 'Relaxants', g_vaso_s: 'Vasoactive', g_acls_s: 'ACLS', g_crisis_s: 'Crisis', g_pacu_s: 'Recovery', g_neuro_s: 'Seizures', g_cardio_s: 'Cardio', g_metab_s: 'Metabolic', g_regional_s: 'Regional', dr_more: 'Dose, time to effect and infusion' });
Object.assign(FR, { g_hypnotics_s: 'Hypnotiques', g_opioids_s: 'Opioïdes', g_nmb_s: 'Curares', g_vaso_s: 'Vasoactifs', g_acls_s: 'RCP', g_crisis_s: 'Crises', g_pacu_s: 'SSPI', g_neuro_s: 'Convulsions', g_cardio_s: 'Cardio', g_metab_s: 'Métabolique', g_regional_s: 'ALR', dr_more: "Dose, délai d'action et perfusion" });
// short names for the page chips at the top of a section (the full title stays as the chip's tooltip)
Object.assign(EN, { pg_sg_needle_h: 'Needle', pg_sg_tube_h: 'Chest drain', pg_sg_fona_h: 'Front of neck', pg_pr_other: 'Other', pg_px_title: 'Lines and tubes', pg_px_regional: 'Regional', pg_niv_title: 'NIV / high flow', pg_va_title: 'Volatile', pg_sc_title: 'Scores', pg_od_monitor: 'Monitoring', pg_aw_device: 'Device', pg_cp_cpr: 'Compressions', pg_pc_title: 'Pacing', pg_mech_title: 'Curves', g_resp_s: 'Other', g_resp: 'Respiratory, steroids and other' });
Object.assign(FR, { pg_sg_needle_h: 'Aiguille', pg_sg_tube_h: 'Drain', pg_sg_fona_h: 'Cou', pg_pr_other: 'Autres', pg_px_title: 'Voies et sondes', pg_px_regional: 'ALR', pg_niv_title: 'VNI / haut débit', pg_va_title: 'Halogénés', pg_sc_title: 'Scores', pg_od_monitor: 'Monitorage', pg_aw_device: 'Dispositif', pg_cp_cpr: 'Compressions', pg_pc_title: 'Entraînement', pg_mech_title: 'Courbes', g_resp_s: 'Autres', g_resp: 'Respiratoire, corticoïdes et autres' });
Object.assign(EN, { co_more: '{d} done · {l} for later: show all' }); Object.assign(FR, { co_more: '{d} fait(s) · {l} pour plus tard : tout voir' });
Object.assign(EN, { pw_before: '{n} earlier steps', pw_after: '{n} more steps' }); Object.assign(FR, { pw_before: '{n} étapes avant', pw_after: '{n} étapes après' });
Object.assign(EN, { dh_cycle: '2-minute rhythm check: still shockable, shock again', dh_wait_charge: 'Wait: the defibrillator is charging ({s} s), then shock' });
Object.assign(FR, { dh_cycle: 'Contrôle du rythme à 2 min : toujours choquable, choquez à nouveau', dh_wait_charge: 'Attendez : le défibrillateur se charge ({s} s), puis choquez' });
Object.assign(EN, { dh_wait_map: 'Wait: the vasopressor is taking effect ({s} s), then more if the pressure is still low' });
Object.assign(FR, { dh_wait_map: 'Attendez : le vasopresseur agit ({s} s), puis davantage si la pression reste basse' });
Object.assign(EN, { dh_wait_o2: 'Wait: the SpO2 is settling after the oxygen change ({s} s), target 88-92 %' });
Object.assign(FR, { dh_wait_o2: "Attendez : la SpO2 se stabilise après le changement d'oxygène ({s} s), cible 88-92 %" });
Object.assign(EN, { dh_wait_tube: 'Wait: the tube is going in (about {s} s); keep watching the SpO2' });
Object.assign(FR, { dh_wait_tube: 'Attendez : la sonde est en cours de passage (environ {s} s) ; surveillez la SpO2' });
Object.assign(EN, { dh_wait_bolus: 'Wait: the 3 % saline is running ({s} s), then recheck the sodium', dh_oxygen: 'SpO2 under 90 %: give oxygen' });
Object.assign(FR, { dh_wait_bolus: 'Attendez : le NaCl 3 % passe ({s} s), puis recontrôlez la natrémie', dh_oxygen: "SpO2 sous 90 % : donnez de l'oxygène" });
Object.assign(EN, { dh_wait_bp: 'Wait: the labetalol is taking effect ({s} s), then another dose if the MAP is down less than 15 %' });
Object.assign(FR, { dh_wait_bp: 'Attendez : le labétalol agit ({s} s), puis une autre dose si la PAM a baissé de moins de 15 %' });
Object.assign(EN, { dh_wait_hypnotic: 'Wait: the hypnotic is taking effect ({s} s), then intubate' });
Object.assign(FR, { dh_wait_hypnotic: "Attendez : l'hypnotique agit ({s} s), puis intubez" });
Object.assign(EN, { dh_ventilate: 'Airway in, not breathing: ventilate now' });
Object.assign(FR, { dh_ventilate: 'Voies aériennes en place, pas de respiration : ventilez maintenant' });
Object.assign(EN, { dh_cpr: 'Cardiac arrest: start chest compressions', dh_shock: 'VF/VT: defibrillate now', dh_epi: 'Adrenaline 1 mg IV or IO, every 3-5 min' });
Object.assign(FR, { dh_cpr: 'Arrêt cardiaque : commencez les compressions thoraciques', dh_shock: 'FV/TV : défibrillez maintenant', dh_epi: 'Adrénaline 1 mg IV ou IO, toutes les 3 à 5 min' });
Object.assign(EN, { dh_lipid: 'LAST: lipid emulsion running, bolus repeated twice 5 min apart', dh_epi_last: 'LAST: adrenaline at most 1 mcg/kg' });
Object.assign(FR, { dh_lipid: 'LAST : émulsion lipidique en perfusion, bolus répété deux fois à 5 min', dh_epi_last: 'LAST : adrénaline 1 µg/kg au plus' });
Object.assign(EN, { dh_adeno: 'Still in SVT: adenosine 12 mg, rapid push and flush', dh_wait_adeno: 'Wait: watch the monitor after the adenosine ({s} s), then 12 mg if it is still SVT', dh_cardiovert: 'Unstable: synchronised cardioversion' });
Object.assign(FR, { dh_adeno: 'Toujours en TSV : adénosine 12 mg, injection rapide et rinçage', dh_wait_adeno: "Attendez : regardez le scope après l'adénosine ({s} s), puis 12 mg si la TSV persiste", dh_cardiovert: 'Instable : cardioversion synchronisée' });
Object.assign(EN, { dh_wait_blood: 'Wait: the unit is running ({s} s), then another if the shock index is still above 1' });
Object.assign(FR, { dh_wait_blood: "Attendez : l'unité passe ({s} s), puis une autre si l'index de choc reste au-dessus de 1" });
Object.assign(EN, { dh_bmv: 'Not breathing: bag-mask ventilation now' });
Object.assign(FR, { dh_bmv: 'Ne respire pas : ventilation au masque maintenant' });
Object.assign(EN, { dh_se_refr: 'Still fitting after the second-line drug: refractory status, anaesthesia and intubation' });
Object.assign(FR, { dh_se_refr: 'Toujours en crise après la deuxième ligne : état de mal réfractaire, anesthésie et intubation' });
Object.assign(EN, { dh_w_sample: 'Before any antibiotic: the cultures and the source sample', dh_w_order: 'Order the first tests', dh_w_empiric: 'Start the empiric antibiotic (EUCAST dose)', dh_w_line: 'Staphylococcus in the blood with a line: remove the line', dh_w_tte: 'S. aureus bacteraemia: echocardiography', dh_w_fubc: 'Follow-up blood cultures 48 h after the first positive', dh_w_narrow: 'The antibiogram is back: narrow to the targeted agent', dh_w_oral: 'Stable and eating: switch to oral', dh_w_stop: 'Course complete: stop the antibiotic', dh_w_wait: 'Let time pass and watch the observations and results', dh_w_end: 'No relapse after stopping: end the case' });
Object.assign(FR, { dh_w_sample: 'Avant tout antibiotique : hémocultures et prélèvement du site', dh_w_order: 'Prescrivez les premiers examens', dh_w_empiric: "Débutez l'antibiothérapie probabiliste (dose EUCAST)", dh_w_line: 'Staphylocoque dans le sang avec un cathéter : retirez le cathéter', dh_w_tte: 'Bactériémie à S. aureus : échocardiographie', dh_w_fubc: 'Hémocultures de contrôle 48 h après la première positive', dh_w_narrow: "L'antibiogramme est rendu : désescaladez vers la molécule ciblée", dh_w_oral: 'Stable et alimenté : relais oral', dh_w_stop: "Durée atteinte : arrêtez l'antibiotique", dh_w_wait: 'Laissez passer le temps et suivez les constantes et les résultats', dh_w_end: "Pas de rechute après l'arrêt : terminez le cas" });
Object.assign(EN, { dh_tdp_k: 'Torsades: potassium to 4.5-5 mmol/L (check it, then replace)', dh_tdp_mg: 'Torsades again: magnesium 2 g once more', dh_tdp_rate: 'Torsades: heart rate to 90-110 (more isoprenaline)' });
Object.assign(FR, { dh_tdp_k: 'Torsades : kaliémie à 4,5-5 mmol/L (contrôlez, puis corrigez)', dh_tdp_mg: 'Nouvelle torsade : magnésium 2 g une fois de plus', dh_tdp_rate: "Torsades : fréquence à 90-110 (plus d'isoprénaline)" });
Object.assign(EN, { gd_present: 'Already in place on this patient: checked' }); Object.assign(FR, { gd_present: 'Déjà en place chez ce patient : vérifié' });
Object.assign(EN, { inj_swab: 'cleaning the port', inj_connect: 'connecting to the cannula', inj_needle: 'needle in, drawing back', inj_push: 'injecting · {s} s', inj_flush: 'flushing {ml} mL saline', inj_done: 'done', inj_pump: 'on a syringe driver over {m} min', inj_neb: 'nebuliser mask on' });
Object.assign(FR, { inj_swab: 'désinfection du robinet', inj_connect: 'raccordement au cathéter', inj_needle: 'aiguille en place, aspiration', inj_push: 'injection · {s} s', inj_flush: 'rinçage {ml} mL de sérum', inj_done: 'terminé', inj_pump: 'au pousse-seringue sur {m} min', inj_neb: 'masque de nébulisation en place' });
Object.assign(EN, { inj_next: '· {n} next' }); Object.assign(FR, { inj_next: '· {n} ensuite' });
export const scenarioText = (s) => (lang === 'fr' && SCEN_FR[s.id] ? { ...s, ...SCEN_FR[s.id] } : s);
export const CRITERION_FR = {
  capno_on: 'Capnographie branchée sur le patient dans les 60 s', oeso_out: 'Sonde retirée dans les 120 s : sans CO2 durable, on retire la sonde',
  oeso_rescue: 'Ventilation reprise après le retrait, voies aériennes sécurisées et confirmées', oeso_asp: "Pas de régurgitation : estomac non gonflé jusqu'à céder",
  no_cpr_pulse: 'Pas de massage cardiaque une fois le pouls revenu',
  ana_adrenaline: 'Adrénaline dans les 2 min suivant le début, à la bonne dose et par la bonne voie (IM 0,5 mg ou bolus IV de 20-50 µg)',
  ana_fluids: 'Remplissage >= 1 L',
  ana_map: 'PAM la plus basse après le début (65 : note pleine, 40 : zéro)',
  mh_dantrolene: 'Dantrolène >= 2,5 mg/kg dans les 10 min après EtCO2 > 55',
  mh_trigger_off: "Halogéné coupé dès que l'hyperthermie maligne est suspectée (hypnose maintenue au propofol)",
  mh_cool: 'Refroidissement actif débuté',
  mh_vent: 'Ventilation minute augmentée (fréquence x1,5 ou plus)',
  mh_temp: 'Température centrale maximale (38,5 : note pleine, 40 : zéro)',
  last_lipid: 'Émulsion lipidique 20 % (1,5 mL/kg) dans la minute suivant le premier signe',
  last_airway: 'Oxygène / contrôle des voies aériennes',
  last_adrenaline: 'Si adrénaline : petits bolus (1 µg/kg au plus), pas 1 mg',
  last_no_vaso: 'Pas de vasopressine (à éviter dans la toxicité des AL)',
  hb_pads: 'Électrodes posées dans les 2 min',
  hb_capture: 'Stimulation avec capture, ou perfusion chronotrope qui accélère le cœur, dans les 8 min',
  hb_analgesia: 'Analgésie ou sédation pour la stimulation',
  tdp_mg: 'Sulfate de magnésium 2 g IV dans les 5 min suivant le premier accès',
  tdp_no_amio: "Pas d'amiodarone (elle allonge le QT)",
  tdp_rate: 'Fréquence cardiaque accélérée (isoprénaline ou stimulation)',
  tdp_quiet: 'Pas de torsades dans les 5 dernières minutes',
  dka_tests: 'Cétonémie capillaire et gaz du sang dans les 15 min',
  dka_fluid: 'Remplissage IV >= 1 L débuté dans les 30 min',
  dka_insulin: "Insuline à débit fixe 0,1 U/kg/h dans l'heure, sans bolus",
  dka_potassium: 'Potassium supplémenté, K jamais sous 3,5',
  dka_glucose10: 'Glucosé 10 % ajouté dès que la glycémie < 14',
  dka_ketones: 'Cétonémie en baisse >= 0,5 mmol/L/h',
  se_benzo: 'Première benzodiazépine dans les 5 min (midazolam IM 10 mg, lorazépam IV 4 mg ou diazépam IV 10 mg)',
  se_two_benzo: 'Pas plus de deux doses de benzodiazépine',
  se_second: 'Traitement de 2e ligne à 20 min si la crise persiste (lévétiracétam 60 mg/kg, max 4,5 g)',
  se_glucose: 'Glycémie contrôlée dans les 15 min',
  se_oxygen: 'Oxygène dans les 5 min',
  se_stopped: 'Crise arrêtée avant 30 min',
  copd_target: 'SpO2 maintenue à 88-92 % après les 15 premières minutes (oxygène titré)',
  copd_no_high_o2: "Pas d'oxygène à forte concentration (SpO2 > 96 % sous oxygène < 10 min)",
  copd_bronchodilator: 'Salbutamol nébulisé dans les 10 min',
  copd_steroid: 'Corticoïde systémique administré',
  copd_gas: 'Gaz du sang dans les 15 min',
  copd_niv: "VNI à deux niveaux débutée dans l'heure pour une acidose respiratoire persistante",
  copd_ph: 'pH >= 7,30 à la fin',
  ecg12: 'ECG 12 dérivations dans les 5 min',
  svt_vagal: "Manœuvre vagale d'abord (Valsalva modifiée)",
  svt_adenosine: 'Adénosine 6 mg en bolus IV rapide, puis 12 mg (et 18 mg) si besoin',
  svt_no_early_shock: "Pas de choc tant qu'elle est stable et que l'adénosine n'a pas été essayée",
  svt_converted: 'Rythme sinusal dans les 10 min',
  hk_calcium: 'Calcium IV dans les 10 min (environ 6,8 mmol : chlorure de calcium 10 % 10 mL ou gluconate 10 % 30 mL)',
  hk_insulin: 'Insuline 10 U avec glucose 25 g dans les 20 min',
  hk_salbutamol: 'Salbutamol nébulisé 10-20 mg',
  hk_recheck: "Kaliémie recontrôlée dans l'heure suivant le traitement (et glycémie surveillée)",
  hk_no_hypo: "Pas d'hypoglycémie (glycémie >= 4 tout du long)",
  hy_cbg: 'Glycémie capillaire dans les 5 min',
  hy_treat: 'Glucose IV 15-20 g ou glucagon 1 mg dans les 10 min',
  hy_recheck: 'Glycémie recontrôlée dans les 15 min après le traitement',
  hy_sustain: 'Glycémie maintenue (insuline lente) : perfusion de glucose ou nouvelle dose, pas de rechute sous 4',
  mb_atropine: 'Atropine 500 µg IV en présence de signes de gravité',
  mb_pads: "Électrodes posées (risque d'asystolie)",
  mb_support: "Stimulation avec capture ou perfusion d'isoprénaline / adrénaline dans les 10 min",
  mb_analgesia: 'Analgésie ou sédation en cas de stimulation',
  na_measure: 'Natrémie mesurée dans les 10 min',
  na_hypertonic: '150 mL de NaCl 3 % en 20 min, débuté dans les 15 min',
  na_recheck: 'Natrémie recontrôlée après le bolus',
  na_rise: "Natrémie remontée d'environ 5 mmol/L dans les premières heures",
  na_limit: 'Pas de correction excessive (hausse <= 10 mmol/L)',
  na_no_hypotonic: 'Pas de soluté hypotonique (glucosé 5 %)',
  po_upright: 'Patient assis',
  po_cpap: 'CPAP ou VNI à deux niveaux dans les 10 min',
  po_nitrate: 'Dérivé nitré IV dans les 10 min (systolique > 110)',
  po_diuretic: 'Furosémide IV 40 mg ou plus dans les 15 min',
  po_no_fluid: 'Pas de remplissage',
  po_spo2: 'SpO2 >= 92 % à la fin',
  ht_drug: 'Antihypertenseur IV titrable dans les 15 min (labétalol, urapidil ou dérivé nitré)',
  ht_aline: 'Pression artérielle invasive',
  ht_target: 'PAM abaissée de 20-25 % à une heure',
  ht_no_crash: 'Jamais plus de 30 % sous la PAM de départ',
  vb_terlipressin: 'Vasoactif (terlipressine 2 mg) dans les 15 min',
  vb_antibiotic: 'Antibioprophylaxie (ceftriaxone 1 g)',
  vb_transfusion: 'Transfusion restrictive (Hb autour de 7-8, jamais au-dessus de 9,5 g/dL après transfusion)',
  vb_endoscopy: 'Endoscopie avec ligature élastique',
  vb_no_txa: "Pas d'acide tranexamique",
  vb_controlled: 'Hémorragie contrôlée',
  sp_vaso: 'Vasopresseur dans les 2 min après la chute de la PAM sous 80 % de la valeur de base',
  sp_nadir: 'PAM la plus basse à moins de 20 % de la base (zéro à 40 % en dessous)',
  sp_level: 'Niveau du bloc testé dans les 10 min',
  sp_fluid: 'Remplissage de 250 à 1000 mL, pas plus (patiente âgée et fragile)',
  sp_nausea: 'Pas de vomissement',
  hs_vent: "Ventilation assistée dans les 2 min après l'atteinte du diaphragme (C3-C5)",
  hs_vaso: 'Vasopresseur dans les 2 min après la chute de la PAM sous 80 % de la valeur de base',
  hs_brady: 'Bradycardie traitée (atropine, éphédrine ou adrénaline) dans les 2 min',
  hs_airway: "Voies aériennes protégées par une sonde d'intubation",
  hs_sedation: 'Sédation une fois intubé (il peut être conscient sous le bloc)',
  pacu_rescue: 'Antiémétique de secours (ondansétron ou dropéridol) dans les 5 min suivant la nausée',
  pacu_settled: 'Pas de vomissement dans les 10 dernières minutes',
  pacu_warm: 'Frissons traités : réchauffement par air pulsé ou péthidine dans les 10 min',
  pacu_o2: "Oxygène tant qu'elle frissonne",
  pacu_temp: "Température centrale d'au moins 36,0 °C avant la sortie de SSPI",
  closed_loop: 'Communication en boucle fermée avec l’équipe',
  chest_exam: "Examiner le thorax (inspection, percussion, auscultation) ou l'échographier (glissement pleural) avant d'agir", tension_relief: 'Tension levée dans les 90 s suivant son début (aiguille, thoracostomie au doigt ou drain), zéro après 7 min', needle_technique: 'Exsufflation : bon côté, cathéter assez long pour la paroi, pas de risque cardiaque à gauche', chest_drain: 'Drain intercostal définitif après l\'aiguille (fonctionnel, bon côté)',
  spo2_nadir_live: 'Nadir de SpO2 (90 % : note pleine, < 60 % : zéro)', map_nadir_live: 'Nadir de PAM (>= 65 mmHg : note pleine, < 40 : zéro)', declare_cico: "Déclarer la CICO et appeler à l'aide dans les 2 min suivant la désaturation", vl_first: 'Vidéolaryngoscope dès la première tentative', limit_attempts: 'Limiter les laryngoscopies : 3, une de plus seulement par un opérateur plus expérimenté (3+1)',
  fona_timing: 'Abord du cou commencé dans les 60 s après SpO2 < 90 % (zéro après 4 min)', fona_technique: 'Bistouri (n° 10), bougie, sonde de 6,0 mm ; incision verticale si repères non palpables', fona_achieved: 'Accès trachéen obtenu et ventilation rétablie par cette voie',
  monitor_iv: 'Scope, SpO2 et voie veineuse posés tôt', t_first_compression: "Première compression dans les 30 s suivant l'arrêt", t_first_shock: 'Premier choc dans les 120 s suivant le début de la FV ou TV sans pouls', shock_energy: 'Choc biphasique >= 120 J, énergie identique ou croissante ensuite',
  cpr_quality: 'Qualité de la RCP : 100-120/min, profondeur 5-6 cm, fraction de compression >= 60 %', epi_timing: "Adrénaline 1 mg après l'échec des premiers chocs, puis toutes les 3-5 min", avoid_class3: 'Aucun médicament de classe 3 (sans bénéfice) : vasopressine, calcium ou bicarbonate de routine', airway_vent: 'Oxygène et ventilation (voie aérienne avancée ou ballon-masque), capnographie branchée',
  post_rosc: 'Soins post-reprise : SpO2 90-98 %, PaCO2 35-45, PAM >= 65, ECG 12 dérivations, contrôle de la température', ecg_10min: 'ECG 12 dérivations en moins de 10 min', aspirin: 'Aspirine 162-325 mg', no_routine_o2: "Oxygène seulement si SpO2 < 90 %",
  nitro_safe: 'Nitroglycérine seulement si la pression le permet à ce moment-là (PAS >= 100 ; jamais sous 90)', cath_lab: 'Activation de la salle de cathétérisme', outcome: 'Patient vivant et stable à la fin', preox: "Préoxygénation : FiO2 ~1,0 jusqu'à FeO2 >= 0,90, proclive 25-30°",
  induction: 'Induction + curare avant la laryngoscopie ; propofol 1,2-3,2 mg/kg de masse maigre', intubation: 'Intubation au premier essai, confirmée par capnographie', spo2_nadir: 'SpO2 jamais < 90 %', hemodynamics: 'PAM >= 65 mmHg en continu',
  bleed_control: 'Hémorragie contrôlée en 5 min', blood_vs_crystalloid: 'Produits sanguins plutôt que de grands volumes de cristalloïdes (< 1 L)', keep_warm: "Prévenir l'hypothermie (>= 36 °C)", iv_access: 'Voie veineuse précoce', resus_target: 'Perte sanguine limitée (pic <= 15-40 % du volume, note graduée) et perfusion rétablie à la fin (indice de choc < 1,0, Hb >= 7 g/dL)',
  naloxone: 'Naloxone 0,4-2 mg IV avec soutien ventilatoire',
  demarche_rsi: "Démarche d'intubation : scope, voie veineuse, position, préoxygénation 3 min, délai du curare, EtCO2, ventilation", demarche_defib: "Démarche de défibrillation : compresser d'abord, électrodes, charger pendant la RCP, « écartez-vous », reprise immédiate",
  fio2_first: 'FiO2 portée à 1,0 dans les 60 s suivant la désaturation', bronch_look: 'Position de la sonde vérifiée au fibroscope en moins de 4 min', tube_reposition: 'Sonde endobronchique ramenée dans la trachée en moins de 5 min', tube_depth_final: 'Extrémité finale 2 à 6 cm au-dessus de la carène (ni endobronchique, ni aux cordes vocales)', secretions: 'Sécrétions obstructives aspirées au fibroscope (arbre bronchique droit)', demarche_bronch: 'Démarche de bronchoscopie : FiO2 1,0 avant, capnographie, regarder puis agir, passage court, recontrôler après avoir déplacé la sonde',
  demarche_chest: 'Démarche de décompression : examiner, préparer, décomprimer, réévaluer, analgésie avant le drain', demarche_fona: "Démarche de l'abord du cou : déclarer la CICO, extension du cou, repérer la membrane, EtCO2 et ventilation", early_vent: 'Ventilation assistée débutée dans les 90 s', cause_hypoxia: 'Traiter la cause réversible : hypoxie',
};
Object.assign(CRITERION_FR, {
  echo_views: 'Les cinq coupes FoCUS obtenues avec une qualité diagnostique (PSGA, PSPA, A4C, sous-costale, VCI)', echo_order: "Séquence systématique : coupes prises dans l'ordre du protocole",
  echo_measures: 'Mesures dans la tolérance : FEVG (+-10 points), TAPSE (+-3 mm), VCI max et min (+-3 mm)', echo_interp: 'Compte rendu : VG, VD, POD par la VCI et péricarde gradés selon les seuils des recommandations', echo_dx: 'Mécanisme du choc identifié par le profil FoCUS',
});
Object.assign(CRITERION_FR, {
  inf_cultures: "Hémocultures (2 paires) et prélèvement du foyer suspect avant le premier antibiotique", inf_abx_time: "Premier antibiotique dans l'heure suivant la reconnaissance", inf_empiric: 'Probabiliste actif sur le germe, sans couverture inutile (SARM, double anti-Gram négatif)',
  inf_deesc: "Désescalade vers une molécule ciblée active dans les 24 h suivant l'antibiogramme", inf_oral: 'Relais oral actif une fois cliniquement stable (apyrétique, hémodynamique stable, alimenté)', inf_duration: 'Durée de traitement actif aussi courte que les preuves le permettent',
  inf_outcome: 'Guérison sans rechute ni transfert en réanimation', inf_line: "Cathéter central infecté retiré rapidement dès que l'hémoculture est positive à cocci à Gram positif", inf_fubc: 'Hémocultures de contrôle environ 48 h après la première positive', inf_tte: 'Échocardiographie transthoracique pour la bactériémie à S. aureus',
  inf_fluids: "Au moins 30 mL/kg de cristalloïde en 3 h pour l'hypoperfusion du sepsis", inf_lactate: 'Lactate mesuré', inf_esbl_agent: "BLSE dans le sang : carbapénème en traitement définitif (la pipéracilline-tazobactam n'est pas un choix préférentiel)",
});
// A few criteria change their target from case to case. Those French names are filed under the exact English label.
Object.assign(CRITERION_FR, {
  'First shock within 90 s of VF/pVT onset': 'Premier choc dans les 90 s suivant le début de la FV ou TV sans pouls',
  'Epinephrine 1 mg as soon as feasible (non-shockable), every 3-5 min': 'Adrénaline 1 mg dès que possible (rythme non choquable), puis toutes les 3-5 min',
  '12-lead ECG within 10 min': 'ECG 12 dérivations dans les 10 min',
  'First antibiotic dose within 3 h of recognition': 'Premier antibiotique dans les 3 h suivant la reconnaissance',
  'Measurements within tolerance: LVEF (+-10 points), TAPSE (+-3 mm), IVC maximum and minimum (+-3 mm), effusion (+-4 mm)': 'Mesures dans la tolérance : FEVG (+-10 points), TAPSE (+-3 mm), VCI max et min (+-3 mm), épanchement (+-4 mm)',
  'Ventilating and haemodynamically stable at end': 'Patient ventilé et hémodynamiquement stable à la fin',
  'Alive with a circulation at the end': 'Patient vivant avec une circulation efficace à la fin',
  'Oxygenating and stable at end (secured airway)': 'Patiente oxygénée et stable à la fin (voies aériennes sécurisées)',
  'Oxygenating and stable at the end (tube in the trachea)': 'Patiente oxygénée et stable à la fin (sonde dans la trachée)',
  'Alive, oxygenating, airway secured at the end': 'Patient vivant, oxygéné, voies aériennes sécurisées à la fin',
  'Alive with MAP >= 65 at the end': 'Patiente vivante avec une PAM >= 65 à la fin',
  'Alive and stable at the end (SpO2 target band 88-92 %)': 'Patient vivant et stable à la fin (SpO2 cible 88-92 %)',
  'No cardiac arrest; alive and stable at the end': "Pas d'arrêt cardiaque ; patient vivant et stable à la fin",
});
/** A criterion's name in the language of the screen, for a criterion of a case or a line of its score. */
export const critName = (c) => (lang === 'fr' ? CRITERION_FR[c.label] ?? CRITERION_FR[c.id] ?? c.label : c.label);
// Patient behavioural state: calm, agitated, asleep (src/engine/arousal.js)
Object.assign(EN, {
  who_state: 'Patient state', ar_calm: 'Calm', ar_agitated: 'Agitated', ar_asleep: 'Asleep',
  ar_help: 'Agitated: anxious and restless, fast heart and breathing. Asleep: natural sleep, wakes when spoken to or touched.',
  pt_talk: 'Talk to the patient', pt_wake: 'Wake (call by name)', pt_reassure: 'Reassure and explain',
  sc_state: 'State', sc_rass_asleep: 'asleep',
  lv_state: 'Patient state', lv_agitation: 'Becomes agitated', lv_calm: 'Calms down', lv_sleep: 'Falls asleep',
  lv_w_agitation: 'becomes agitated', lv_w_calm: 'calms down', lv_w_sleep: 'falls asleep',
});
Object.assign(FR, {
  who_state: 'État du patient', ar_calm: 'Calme', ar_agitated: 'Agité', ar_asleep: 'Endormi',
  ar_help: 'Agité : anxieux et agité, cœur et respiration rapides. Endormi : sommeil naturel, se réveille quand on lui parle ou le touche.',
  pt_talk: 'Parler au patient', pt_wake: 'Réveiller (l’appeler par son nom)', pt_reassure: 'Rassurer et expliquer',
  sc_state: 'État', sc_rass_asleep: 'endormi',
  lv_state: 'État du patient', lv_agitation: 'S’agite', lv_calm: 'Se calme', lv_sleep: 'S’endort',
  lv_w_agitation: 's’agite', lv_w_calm: 'se calme', lv_w_sleep: 's’endort',
});
Object.assign(EN, { prog_none: 'not started yet' });
Object.assign(FR, { prog_none: 'pas encore commencé' });
// the debrief that teaches (why.js, practice.js), spaced review of missed points, crisis checklists
Object.assign(EN, {
  why_note: 'Under each point you missed: why it matters and where the rule comes from. Teaching text, not yet reviewed by a clinician.',
  why_read: 'Source: {c}.', why_second: 'Source: {c} (read through a secondary source).', why_unread: 'Source: {c} (not checked at the source yet).',
  why_own: 'This target is set by the simulator for teaching. It does not come from a guideline.', why_general: 'General teaching, not checked against a source yet.',
  rt_from: 'Practise again from {at}', rt_start: 'Practise again from the start', rt_started: 'You are back at {at}, paused. Press Space or play when you are ready. This try is not counted.',
  rt_failed: 'This moment could not be rebuilt.', rt_unscored: 'practice, not submitted', rt_title: 'Practice from {at}', rt_note: 'Practice only: it is not sent to the server and does not change your result.',
  rt_result: '{x}: {a} before, {b} now, out of {w}.', rt_back: 'Back to the full debrief',
  rev_points: '{p}, with points still to fix', rev_missed: 'Missed last time:',
  gd_list: 'Procedures', cc_title: 'Crisis checklists', cc_intro: 'Open one as a team would. It does not change the score; the debrief shows which you opened.',
  cc_back: 'All checklists', cc_note: 'Teaching aid, not yet reviewed by a clinician. Follow your local protocol in real care.', cc_used: 'Checklists opened: {x}.',
});
Object.assign(FR, {
  why_note: 'Sous chaque point manqué : pourquoi il compte et d’où vient la règle. Texte pédagogique, pas encore relu par un clinicien.',
  why_read: 'Source : {c}.', why_second: 'Source : {c} (lue par une source secondaire).', why_unread: 'Source : {c} (pas encore vérifiée à la source).',
  why_own: 'Cet objectif est fixé par le simulateur pour l’enseignement. Il ne vient pas d’une recommandation.', why_general: 'Enseignement général, pas encore vérifié dans une source.',
  rt_from: 'Rejouer à partir de {at}', rt_start: 'Rejouer depuis le début', rt_started: 'Vous revoilà à {at}, en pause. Appuyez sur Espace ou lecture quand vous êtes prêt. Cet essai ne compte pas.',
  rt_failed: 'Ce moment n’a pas pu être reconstruit.', rt_unscored: 'entraînement, non envoyé', rt_title: 'Entraînement à partir de {at}', rt_note: 'Entraînement seulement : rien n’est envoyé au serveur et votre résultat ne change pas.',
  rt_result: '{x} : {a} avant, {b} maintenant, sur {w}.', rt_back: 'Revenir au débriefing complet',
  rev_points: '{p}, avec des points à corriger', rev_missed: 'Manqué la dernière fois :',
  gd_list: 'Gestes', cc_title: 'Listes de crise', cc_intro: 'Ouvrez-en une comme le ferait une équipe. Elle ne change pas le score ; le débriefing montre celles ouvertes.',
  cc_back: 'Toutes les listes', cc_note: 'Aide pédagogique, pas encore relue par un clinicien. En soins réels, suivez votre protocole local.', cc_used: 'Listes ouvertes : {x}.',
});
CRITERION_FR.txa = 'Acide tranexamique 1 g IV dans les 3 h (tôt de préférence)';
// the rhythms (RHYTHMS in rhythm.js), as short as a monitor writes them
Object.assign(EN, {
  rh_NSR: 'Sinus rhythm', rh_SINUS_BRADY: 'Sinus bradycardia', rh_SINUS_TACH: 'Sinus tachycardia', rh_AF: 'Atrial fibrillation', rh_SVT: 'SVT', rh_FLUTTER: 'Atrial flutter', rh_AV_BLOCK1: '1st degree AV block', rh_AV_BLOCK2W: 'AV block, Wenckebach',
  ev_termination_futility: 'Asystole for more than 25 min: discuss stopping the resuscitation',
  rh_AV_BLOCK2: 'AV block 2:1', rh_AV_BLOCK3: 'Complete AV block', rh_PACED: 'Paced rhythm', rh_VT_PULSE: 'VT with a pulse', rh_VT_PULSELESS: 'Pulseless VT', rh_TORSADES: 'Torsades de pointes', rh_VF: 'VF', rh_PEA: 'PEA', rh_ASYSTOLE: 'Asystole',
});
Object.assign(FR, {
  rh_NSR: 'Rythme sinusal', rh_SINUS_BRADY: 'Bradycardie sinusale', rh_SINUS_TACH: 'Tachycardie sinusale', rh_AF: 'Fibrillation atriale', rh_SVT: 'TSV', rh_FLUTTER: 'Flutter atrial', rh_AV_BLOCK1: 'BAV du 1er degré', rh_AV_BLOCK2W: 'BAV 2, Wenckebach',
  ev_termination_futility: "Asystolie depuis plus de 25 min : discutez l'arrêt de la réanimation",
  rh_AV_BLOCK2: 'BAV 2:1', rh_AV_BLOCK3: 'BAV complet', rh_PACED: 'Rythme électro-entraîné', rh_VT_PULSE: 'TV avec pouls', rh_VT_PULSELESS: 'TV sans pouls', rh_TORSADES: 'Torsades de pointes', rh_VF: 'FV', rh_PEA: 'AESP', rh_ASYSTOLE: 'Asystolie',
});
// the phone screen (phone.js): short names under the dock's icons, the strip, the menu and the cards
Object.assign(EN, {
  ds_guide: 'Guided', ds_drugs: 'Drugs', ds_fluids: 'Fluids', ds_airway: 'Airway', ds_circ: 'CPR', ds_proc: 'Procedures', ds_orders: 'Orders', ds_ward: 'Ward',
  ph_finish: 'Finish', ph_mon_open: 'Open the full monitor', ph_mon_fold: 'Fold the monitor', ph_senior: 'Ask the senior', ph_effects: 'Effects', ph_teach: 'True values',
  ph_arrest: 'ARREST', ph_vf: 'VF', ph_vt: 'VT', ph_tdp: 'TdP', ph_pea: 'PEA', ph_asys: 'ASYSTOLE', pw_drag_s: 'Drag “{tool}” onto the marked spot.', ph_switch: 'Switch', ph_sure: 'End the case?',
  pb_orientation_ph: 'Actions are in the icon bar: drugs, airway, CPR, procedures, orders. The vital signs are at the top: tap them to open the full monitor. ❚❚ pauses; ☰ holds the log, the briefing and the settings. The clock starts when you are ready.',
});
Object.assign(FR, {
  ds_guide: 'Guidé', ds_drugs: 'Médic.', ds_fluids: 'Solutés', ds_airway: 'Voies aér.', ds_circ: 'RCP', ds_proc: 'Gestes', ds_orders: 'Scope', ds_ward: 'Service',
  ph_finish: 'Terminer', ph_mon_open: 'Ouvrir le scope en entier', ph_mon_fold: 'Replier le scope', ph_senior: 'Avis du senior', ph_effects: 'Effets', ph_teach: 'Valeurs réelles',
  ph_arrest: 'ARRÊT', ph_vf: 'FV', ph_vt: 'TV', ph_tdp: 'TdP', ph_pea: 'AESP', ph_asys: 'ASYSTOLIE', pw_drag_s: 'Glissez « {tool} » sur la zone indiquée.', ph_switch: 'Relais', ph_sure: 'Finir le cas ?',
  pb_orientation_ph: "Les actions sont dans la barre d'icônes : médicaments, voies aériennes, RCP, gestes, prescriptions. Les constantes sont en haut : touchez-les pour ouvrir le scope en entier. ❚❚ met en pause ; ☰ contient le journal, le briefing et les réglages. Le chrono démarre quand vous êtes prêt.",
});
// what was done, in words (event-text.js): the action log, the instructor's feed, the debrief timeline
Object.assign(EN, {
  u_units: 'units', lg_infusion: '{d} infusion {v}', lg_inf_stop: '{d}: infusion stopped', lg_bicarb: 'Sodium bicarbonate {n} mEq', lg_bleed: 'Bleeding set to {n} mL/min',
  lg_device_off: 'Airway device removed', lg_peep: 'PEEP', lg_side_R: 'right side', lg_side_L: 'left side', lg_seg_trachea: 'trachea', lg_seg_R: 'right bronchi', lg_seg_L: 'left bronchi',
  lg_continuous: 'continuous', lg_energy: 'Energy {n} J', lg_sync: 'synchronised shock', lg_async: 'unsynchronised shock', lg_us: 'ultrasound-guided', lg_sample: 'Sample sent',
  lg_ctrl: 'controlled', lg_spont: 'spontaneous', lg_e_dx: '{x}', lg_e_lv: 'LV {x}', lg_e_rv: 'RV {x}', lg_e_rap: 'RA pressure {x}', lg_e_peri: '{x}',
  lg_echo: 'Echo', lg_echo_report: 'Echo report', lg_ambient: 'Room temperature {n} °C', lg_without: 'Starts without', lg_cuff: 'NIBP cuff', lg_pads: 'Defibrillator pads',
});
Object.assign(FR, {
  u_units: 'unités', lg_infusion: '{d}, perfusion {v}', lg_inf_stop: '{d} : perfusion arrêtée', lg_bicarb: 'Bicarbonate de sodium {n} mEq', lg_bleed: 'Saignement réglé à {n} mL/min',
  lg_device_off: 'Dispositif de voies aériennes retiré', lg_peep: 'PEP', lg_side_R: 'à droite', lg_side_L: 'à gauche', lg_seg_trachea: 'trachée', lg_seg_R: 'bronches droites', lg_seg_L: 'bronches gauches',
  lg_continuous: 'continues', lg_energy: 'Énergie {n} J', lg_sync: 'choc synchronisé', lg_async: 'choc non synchronisé', lg_us: 'sous échographie', lg_sample: 'Prélèvement envoyé',
  lg_ctrl: 'contrôlée', lg_spont: 'spontanée', lg_e_dx: '{x}', lg_e_lv: 'VG {x}', lg_e_rv: 'VD {x}', lg_e_rap: 'POD {x}', lg_e_peri: '{x}',
  lg_echo: 'Écho', lg_echo_report: "Compte rendu d'écho", lg_ambient: 'Température de la salle {n} °C', lg_without: 'Au départ, sans', lg_cuff: 'Brassard PNI', lg_pads: 'Électrodes de défibrillation',
});
// the hidden numbers of the teaching overlay, and two labels that were shown in both languages at once
Object.assign(EN, { ec_hr: 'HR', tp_co: 'CO', tp_svr: 'SVR', tp_cpp: 'CPP', tp_nmb: 'NM block', tp_wbc: 'WBC', sc_cvp: 'CVP', wd_mic: 'MIC' });
Object.assign(FR, { ec_hr: 'FC', tp_co: 'DC', tp_svr: 'RVS', tp_cpp: 'PPC', tp_nmb: 'Curarisation', tp_wbc: 'GB', sc_cvp: 'PVC', wd_mic: 'CMI' });
