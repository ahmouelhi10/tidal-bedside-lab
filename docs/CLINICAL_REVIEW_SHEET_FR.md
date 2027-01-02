# Fiche de relecture clinique (version courte)

*Version française de [CLINICAL_REVIEW_SHEET.md](CLINICAL_REVIEW_SHEET.md). Les deux fiches posent exactement les
mêmes 24 questions et portent les mêmes chiffres ; répondez sur celle que vous préférez.*

Le dossier de relecture complet, [CLINICAL_REVIEW.md](CLINICAL_REVIEW.md), comporte 95 points ouverts : 23 blocs de
constantes du moteur et 72 questions rédigées. C'est plus que ce que l'on peut raisonnablement demander à un
clinicien.

Cette fiche en retient 24 : ceux où **une valeur fausse change ce que l'on apprend à l'apprenant à administrer, ou
ce sur quoi il est noté**. Tout ce qui suit est soit une dose, soit un seuil de notation, soit une valeur sans
source publiée. Y répondre ne clôt pas le dossier complet, mais couvre les points qui atteignent l'apprenant.

**Ce que ceci n'est pas.** Ce n'est ni une certification de dispositif ni une étude de validation. Tidal Bedside Lab
est un simulateur pédagogique ; il ne prédit pas le devenir de patients réels (voir
[INTENDED_USE.md](INTENDED_USE.md)). Il vous est demandé de juger si chaque valeur est acceptable *pour
l'enseignement à un interne*, et non si elle est vraie.

**Comment répondre.** Dans la dernière colonne, écrivez **Accepter** (*Accept*), **Remplacer par \<valeur\>**
(*Change to*, avec une source si vous en avez une) ou **Retirer** (*Remove*, la fonction ne doit pas être diffusée
en l'état). Une case vide est lue comme « sans réponse », non comme un accord. Lorsqu'une question vous demande de
choisir, nommez l'option retenue. Durée : environ 45 minutes.

**Aucun accès au code n'est nécessaire.** Chaque valeur citée ici se trouve dans un fichier nommé et peut être
modifiée sans toucher au reste du moteur.

---

## La version concernée par cette relecture

| Champ | Contenu |
|---|---|
| Empreinte du moteur (`engineSha256` dans `dist/BUILD.json`) | `3250ae7999d8f2a623d39f836bd2d511280a2f40a055f6f422f926f316f4cb42` |
| Date de compilation | 2027-01-01 |
| Table de concentrations critiques EUCAST | v16.1 |
| Relecteur : nom, fonction, établissement | |
| Date de la relecture | |
| Liens d'intérêt | |

---

## Partie A. Les doses que l'on apprend à administrer

Le groupe le plus lourd de conséquences : chacune de ces valeurs est une quantité qu'un interne emportera au lit
d'un vrai malade.

| # | Ce que fait l'application aujourd'hui | La question | Accepter / Remplacer par / Retirer |
|---|---|---|---|
| A1 | **Aucune dose de l'application ne provient d'un RCP.** Toutes les doses préréglées, les délais d'action, les demi-vies, les volumes de distribution et les clairances de la table des médicaments sont des valeurs de conception ou proviennent d'une bibliothèque de pharmacologie ouverte. Les RCP eux-mêmes n'ont pas pu être obtenus (openFDA et DailyMed étaient inaccessibles). `drugs.js` | C'est la lacune la plus large de l'application. Faut-il remplacer les valeurs préréglées par le jeu de doses enseigné dans votre établissement, et si oui pouvez-vous le fournir ? (point 8 du dossier) | |
| A2 | **Le calcium** est exprimé en mmol de calcium élément pour les deux sels. Valeurs préréglées : chlorure de calcium 10 % **6,8 mmol** (10 mL), gluconate de calcium 10 % **6,6 mmol** (30 mL). Toute quantité supérieure à **30 mmol** est refusée comme erreur d'unité. `drugs.js` `CALCIUM` | Ces deux valeurs préréglées, et le plafond de 30 mmol, sont-ils les bons réglages par défaut chez l'adulte ? (point 9 du dossier) | |
| A3 | **Adrénaline dans la toxicité systémique des anesthésiques locaux.** Un bolus de **1 µg/kg ou moins** vaut la totalité des points ; **1 à 2 µg/kg** en conserve 0,4 ; au-delà, zéro. Le 0,4 est un choix de conception. `scenarios.js` `last_adrenaline` | Est-ce 1 µg/kg le plafond que vous enseignez, et 1 à 2 µg/kg doit-il conserver une partie des points ou aucun ? (§5e) | |
| A4 | **Remplissage du sepsis chez l'obèse.** Au moins **30 mL/kg** de cristalloïde en 3 h, calculés sur le **poids ajusté** (poids idéal + 0,4 × (poids réel − poids idéal)) au-dessus d'un IMC de 30. `scenarios.js`, `anthropometrics.js` | Poids ajusté, ou poids idéal ? Et l'écran doit-il nommer le poids utilisé à côté du volume, pour que l'apprenant voie sur quelle base le calcul est fait ? (§5e) | |
| A5 | **Les doses d'antibiotiques suivent la fonction rénale** par Cockcroft-Gault, implémenté comme (140 − âge) × poids × 0,85 (femmes) / (72 × créatininémie en mg/dL), avec le **poids réel**. Les cas d'hospitalisation en déduisent les doses. `infection.js` `cockcroftGault` | Le poids réel surestime la clairance chez l'obèse. Faut-il utiliser le poids ajusté ou idéal à la place, et la formule est-elle correctement écrite ? (§5n) | |
| A6 | **Asthme aigu grave.** L'application propose de l'ipratropium **0,5 mg** là où GINA 2026 donne 0,25 mg ; elle affiche le magnésium comme passant sur 15 min alors que le modèle en reçoit la totalité d'emblée ; et elle donne l'hydrocortisone **200 mg en une fois** plutôt qu'en doses fractionnées. Aucune note ne dépend de ces valeurs. `drugs.js`, `scenarios.js` | Les garder, ou les aligner sur les chiffres de la recommandation ? (§5k) | |
| A7 | **Pneumonie aiguë communautaire grave.** Le cas explique que l'ATS 2025 suggère une corticothérapie sur un niveau de preuve faible et que la SPILF/SPLF 2025 recommande l'hydrocortisone 200 mg/jour dans les 24 h en réanimation, mais il ne propose pas le médicament et ne le note pas. `scenarios.js` | L'hydrocortisone doit-elle être une prescription possible ici, et son administration doit-elle compter dans la note ? (§5l) | |
| A8 | **Jamais obtenu :** les doses des médicaments de la bradycardie, les arrêts cardiaques en circonstances particulières, l'ECPR, l'anticoagulation et la fibrinolyse du SCA, et les unités de posologie de la trinitrine — où la recherche a signalé une **possible erreur d'unité dans une source**. Le moteur livre l'atropine, la trinitrine, l'adénosine, la thrombolyse et l'angioplastie sur des valeurs de conception. `drugs.js`, `scenarios.js` | Merci de vérifier d'abord les unités de la trinitrine, puis les doses de la bradycardie. Certaines de ces valeurs sont-elles dangereuses à enseigner en l'état ? (point 22 du dossier) | |

## Partie B. Ce qui fait gagner ou perdre des points

La note de l'apprenant vient de ces seuils. Un seuil mal placé enseigne une mauvaise habitude.

| # | Ce que fait l'application aujourd'hui | La question | Accepter / Remplacer par / Retirer |
|---|---|---|---|
| B1 | **Une sonde dans l'œsophage** vaut la totalité des points si elle est retirée dans les **2 min** suivant sa pose, et zéro après **6 min**. `scenarios.js` | Est-ce le délai que vous imposeriez à un apprenant ? (§5j) | |
| B2 | **Une quatrième tentative de laryngoscopie** conserve 0,8 des points. La DAS 2025 autorise 3+1, mais seul un opérateur plus expérimenté peut faire la quatrième — ce que le simulateur ne peut pas vérifier. `scenarios.js` | Garder 0,8, ou sanctionner plus durement une quatrième tentative puisque le simulateur ne peut pas savoir qui tient le laryngoscope ? (§5e) | |
| B3 | **La confirmation de la sonde n'est notée que sur la capnographie avec courbe.** Le plan A de la DAS 2025 demande une vérification en deux points : la capnographie *et* la confirmation visuelle. `scenarios.js` | La capnographie seule suffit-elle à valider les points, ou la vérification visuelle doit-elle être notée aussi ? (§5e) | |
| B4 | **PAC grave :** une bêta-lactamine seule, ou une fluoroquinolone seule, conserve **80 %** du critère antibiotique. `scenarios.js` | 80 %, est-ce trop indulgent pour une monothérapie dans une PAC grave ? (§5l) | |
| B5 | **PAC grave, deuxième molécule :** un macrolide et une fluoroquinolone anti-pneumococcique valent tous deux la totalité des points. L'ATS/IDSA 2019 accepte l'un ou l'autre ; la SPILF/SPLF 2025 veut le macrolide et réserve la lévofloxacine à l'allergie. `scenarios.js` | Les deux doivent-ils garder tous les points pour vos apprenants, ou le macrolide doit-il être préféré ? (§5l) | |
| B6 | **Une deuxième molécule anti-Gram négatif** fait perdre des points en l'absence de risque de résistance ; en présence de ce risque (le cas BLSE) le plan du senior ajoute l'amikacine au méropénème en attendant l'antibiogramme. Les deux reposent sur la recommandation sepsis de 2021 ; la page de recommandations de 2026 ne dit rien sur la bithérapie anti-Gram négatif. `scenarios.js` | Conserver ces deux comportements ? (§5k) | |
| B7 | **Le cas d'infection de cathéter** considère le risque de SARM comme élevé (début nosocomial, cathéter veineux central, 5e jour après une chirurgie digestive) et enseigne la vancomycine en attendant l'antibiogramme. Le texte de 2026 retient d'autres facteurs de risque — colonisation, infection antérieure, traitement à large spectre prolongé, séjour long dans un service où le germe est fréquent — et le cas n'en présente aucun. `scenarios.js` | La vancomycine d'emblée est-elle la bonne leçon ici, ou le cas doit-il être réécrit pour dire pourquoi le risque est élevé ? (§5k) | |
| B8 | **L'urgence hypertensive** note une PAM abaissée de **20 à 25 % à une heure**, un traitement IV titrable (labétalol, urapidil ou dérivé nitré) dans les **15 min**, et un cathéter artériel. Ces éléments viennent de la recommandation ESC de 2018 et de son document de position de 2019 ; la section 10.1 du texte de 2024 n'a pas été lue ici. `scenarios.js` | Ces trois éléments correspondent-ils toujours à la pratique actuelle, et 20 à 25 % est-elle la fourchette que vous enseigneriez ? (§5k) | |

## Partie C. Les valeurs qui décident de ce que voit l'apprenant

Elles façonnent le tableau sous ses yeux : le temps dont il paraît disposer, ce que le scope lui crie, et si un
traitement semble avoir marché.

| # | Ce que fait l'application aujourd'hui | La question | Accepter / Remplacer par / Retirer |
|---|---|---|---|
| C1 | **Seuils d'alarme.** Priorité moyenne à FC < 50 ou > 120, SpO2 < 90, PAM < 65, EtCO2 > 50 ou < 25. Priorité haute à FC < 40 ou > 150, SpO2 < 85, PAM < 50, EtCO2 < 10 hors arrêt cardiaque. Toutes sont des valeurs de conception, réunies en un seul endroit que lisent le scope complet, le bandeau du téléphone et le bord de l'écran. `vitals-strip.js` `LIMITS` | Sont-ce les bons seuils par défaut à enseigner chez l'adulte, et le jeu « priorité haute » est-il placé là où commence « il faut répondre maintenant » ? (§5h) | |
| C2 | **L'alarme de CO2 bas est suspendue pendant l'arrêt cardiaque**, parce qu'une valeur basse y est attendue. `vitals-strip.js` `vitalAlarms` | Un EtCO2 < 10 pendant la réanimation signe des compressions inefficaces. L'alarme doit-elle tout de même dire quelque chose ? (§5h) | |
| C3 | **Le poumon anesthésié est plus rigide que la source mesurée.** Un adulte sain, anesthésié et curarisé démarre à **42 mL/cmH2O** contre les 68 mL/cmH2O mesurés par Pelosi ; à IMC 50 le moteur descend à environ **23** contre 37 mesurés. Un poumon plus rigide élève toutes les pressions des voies aériennes que voit l'apprenant. `mechanics.js` | La valeur de départ chez le sujet sain doit-elle se rapprocher de 68, et la pénalité liée à l'obésité est-elle trop forte — ou tient-elle lieu aussi d'atélectasie et de position ? (§5p) | |
| C4 | **Un arrêt cardiaque par toxicité des anesthésiques locaux ne récupère presque jamais en 25 min**, malgré l'émulsion lipidique et une réanimation de bonne qualité. L'effet des lipides sur le tonus vasculaire est une valeur de conception. `crises.js` | Est-ce plausible à enseigner, ou les lipides doivent-ils soutenir davantage la perfusion coronaire, pour que le bon geste puisse être vu comme efficace ? (§5c) | |
| C5 | **Une hypoglycémie sévère non traitée n'évolue pas** sur la durée d'un cas. La neuroglycopénie sous environ 3 mmol/L et le coma sous environ 2 sont modélisés, mais rien ne s'aggrave ensuite. `crises.js` | Devrait-elle évoluer — convulsions, puis altération de la conscience et de la ventilation, puis arrêt cardiaque ? Si oui, en combien de temps à 1,5-2 mmol/L ? (§5d) | |
| C6 | **Un gaz du sang en service est incohérent avec lui-même.** Au lit d'un patient d'infectiologie, le gaz rapporte le lactate de la feuille de surveillance (3,9 mmol/L dans le cas BLSE) et sa saturation, mais le pH, les bicarbonates et la PaCO2 restent ceux du corps au repos (7,39 ; 24 ; 40) — un trou anionique élevé à côté d'un pH normal. Le séjour ne modélise aucun équilibre acido-basique, et en déduire un serait un modèle sans source. `patient.js`, `infection.js` | Le séjour doit-il porter ses propres bicarbonates et sa propre PaCO2, ou le gaz du sang doit-il être retiré du lit des cas d'hospitalisation ? (§5m) | |
| C7 | **La coagulation chez le patient froid et acidosique.** `triadFactor` réduit la coagulation in vivo de 10 % par °C sous 37 (soit 60 % de la normale à 33 °C) et la divise par deux à pH 7,2. L'article à l'origine du premier chiffre n'a trouvé *aucune* perte enzymatique significative à 33 °C, seulement un trouble de l'adhésion plaquettaire ; le second a mesuré de pH 7,4 à 7,0. Les deux chiffres sont des valeurs de conception. `coag.js` | Une perte de 40 % de l'hémostase à 33 °C est-elle à peu près juste à enseigner, le trouble plaquettaire doit-il être modélisé séparément du trouble enzymatique, et la division par deux à pH 7,2 est-elle une interpolation acceptable ? (§5o) | |
| C8 | **Le devenir de l'arrêt cardiaque.** La réanimation délivre au mieux 30 % du débit cardiaque normal ; un choc à 150 J réussit dans environ 90 % des cas et à 200 J dans environ 93 %, réduits par l'impédance, la préparation et le temps écoulé. Calibré sur les fourchettes des registres, non mesuré. `cpr.js` | Ces taux de succès du choc et ce débit de 30 % sont-ils acceptables pour l'enseignement, sachant que l'apprenant s'en fera une idée de ce qui est normal ? (point 23 du dossier) | |

---

## Ce que cette fiche laisse délibérément de côté

Pour que vous sachiez ce qui ne vous est *pas* demandé, et puissiez y revenir si vous le souhaitez :

- **L'allure des tracés** — les 12 dérivations, le tracé du scope, le capnogramme et les courbes du ventilateur
  (§5f, §5g, §5i). Ils demandent un œil d'expert plutôt qu'une décision, et aucune dose ni aucune note n'en
  dépend. Si vous avez du temps ensuite, §5f et §5g sont les deux sections à ouvrir.
- **Les demandes de modélisation supplémentaire** — temps de recoloration cutanée, perfusion prolongée de
  bêta-lactamine, vasopresseurs sur voie périphérique, érythromycine avant l'endoscopie, TIPS, et les
  antiémétiques récents (§5e, CLINICAL_REVIEW_NOTES.md). Ce sont des absences, non des erreurs.
- **Les constantes pharmacocinétiques** (points 1-7 et 10-20 du dossier) — propofol, rémifentanil et les autres.
  Elles concordent entre bibliothèques ouvertes, et le moteur est calibré pour que les tests tombent dans des
  fourchettes cibles publiées ([ADR-002](ADR-002-calibration-by-targets.md)). Elles pèsent moins que les doses
  préréglées du point A1.
- **L'accès à la littérature et les licences** (§5q, §5r) — 17 articles et 10 avis de correction qui demandent un
  accès de bibliothèque, et une question sur la licence des contenus de l'ESC. Cela regarde le porteur du projet,
  pas un clinicien.

## Après la relecture

Toute valeur que vous modifiez repasse par `npm run verify` (la suite de tests vérifie des fourchettes cibles
publiées : une constante modifiée se manifeste par une fourchette en échec plutôt que silencieusement). Notez
l'empreinte du moteur ci-dessus avec vos réponses : elle change dès que le moteur change, et une relecture ne vaut
que pour la version sur laquelle elle a été faite.
