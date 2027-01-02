# Asking a clinician to review the app

The review sheet is [CLINICAL_REVIEW_SHEET.md](CLINICAL_REVIEW_SHEET.md). This file is what to say when you send it.

Two versions below, English and French. Replace `[...]` and send. Both say the same three things, which are the
three that decide whether someone agrees: **how long it takes**, **why you are asking them**, and **that nothing
has been checked by a doctor yet**. Do not soften the third one. A reviewer who does not know the numbers are
unchecked cannot give you a useful answer, and will be rightly annoyed when they find out.

---

## Before you send

- **Send the sheet as a file**, not only as a link. A busy clinician will open an attachment; fewer will sign in
  to anything or hunt through a repository.
- **Warn them the site is slow to wake.** On the free hosting plan the server sleeps when idle, so the first page
  can take 10-15 seconds. Without that warning the first impression is a broken app. Say "give it fifteen seconds
  the first time".
- **Who to ask**, in order: an anaesthetist or emergency physician who already teaches; a consultant you have met
  through your course; the head of a simulation centre. Someone who teaches is the right reader, because the
  question is "is this reasonable to teach", not "is this true in every patient".
- **Ask one person at a time** and say so. People say yes more readily to a request that is clearly theirs.
- **Do not ask them to sign anything.** The sheet records a name and a date; that is all, and it is optional.
- **Send the sheet in the reviewer's language.** Both exist and ask the same 24 questions with the same figures:
  [CLINICAL_REVIEW_SHEET.md](CLINICAL_REVIEW_SHEET.md) in English, [CLINICAL_REVIEW_SHEET_FR.md](CLINICAL_REVIEW_SHEET_FR.md)
  in French. The French one gives the three answer words in both languages, so answers map back either way.

## When they answer

1. Put their answers into section "The build this review applies to" and the three tables of the sheet.
2. Any value they change: alter it in the file named in that row, then run `npm run verify`. The tests assert
   published target bands, so a changed constant shows up as a failing band rather than silently.
3. Record the engine hash with the answers. A review is only valid for the build it was read against.
4. Where they say "Remove", the feature does not ship until it is sourced.

---

## English

**Subject:** Would you check 24 numbers in a teaching simulator? (about 45 minutes)

> Dear Dr [name],
>
> I have built a free browser-based simulator for teaching emergency and anaesthesia care to residents: cardiac
> arrest, airway management, sepsis, severe pneumonia and others. It is at https://tidal-bedside-lab.onrender.com, it costs nothing to use, and it
> holds no patient data. It is a teaching tool, not a medical device.
>
> Before anyone teaches with it, a clinician needs to check its numbers, and I am hoping that could be you.
>
> To be direct about why I am asking: the drug doses, physiological constants and scoring thresholds were
> assembled from published guidelines with AI assistance, and **no doctor has reviewed them**. Some are traceable
> to a named source; others are design values chosen to behave plausibly. Until someone qualified looks at them,
> the app tells every user that its parameters are unverified.
>
> The request is one sheet: 24 items, about 45 minutes. Each item is a number the app uses — a dose, a fluid
> volume, a threshold that earns or loses a mark — with what it does today and the question it raises. You write
> "Accept", "Change to X" or "Remove" in the last column. There is no code to read and nothing to install.
>
> You would be judging whether each number is reasonable to teach a resident, not certifying the software.
>
> If it is not for you, please just say so — and if you know someone better placed, an introduction would help me
> as much as the review would.
>
> With thanks,
> [your name]

**Short version, for a message rather than an email:**

> I have built a free teaching simulator for emergency and anaesthesia (https://tidal-bedside-lab.onrender.com). The doses and scoring thresholds
> came from published guidelines with AI assistance and no doctor has checked them yet. Would you look at 24 of
> them? It is one sheet, about 45 minutes, no code. Happy to send it over, and equally happy to hear no.

---

## Français

**Objet :** Accepteriez-vous de vérifier 24 valeurs d'un simulateur pédagogique ? (environ 45 minutes)

> Docteur [nom],
>
> J'ai développé un simulateur libre et gratuit, utilisable dans un navigateur, pour l'enseignement de l'urgence
> et de l'anesthésie aux internes : arrêt cardiaque, gestion des voies aériennes, sepsis, pneumonie grave, entre
> autres. Il est accessible à https://tidal-bedside-lab.onrender.com, son utilisation est gratuite et il ne contient aucune donnée de patient.
> C'est un outil pédagogique, pas un dispositif médical.
>
> Avant que quiconque ne s'en serve pour enseigner, un clinicien doit en vérifier les valeurs, et j'espère que
> vous accepteriez de le faire.
>
> Pour être franc sur la raison de ma demande : les posologies, les constantes physiologiques et les seuils de
> notation ont été rassemblés à partir des recommandations publiées avec l'aide d'une IA, et **aucun médecin ne
> les a relus**. Certaines sont rattachées à une source nommée ; d'autres sont des valeurs de conception, choisies
> pour produire un comportement plausible. Tant que personne de qualifié ne les a examinées, l'application indique
> à chaque utilisateur que ses paramètres ne sont pas vérifiés.
>
> La demande tient en une fiche : 24 points, environ 45 minutes. Chaque point est une valeur utilisée par
> l'application — une dose, un volume de remplissage, un seuil qui fait gagner ou perdre des points — avec ce
> qu'elle fait aujourd'hui et la question qu'elle soulève. Vous répondez dans la dernière colonne : « Accepter »,
> « Remplacer par X » ou « Retirer ». La fiche est en français ; elle existe aussi en anglais si vous la préférez
> ainsi. Il n'y a aucun code à lire et rien à installer.
>
> Il s'agit de juger si chaque valeur est raisonnable à enseigner à un interne, et non de certifier le logiciel.
>
> Si cela ne vous convient pas, dites-le-moi simplement — et si vous connaissez quelqu'un de mieux placé, une
> mise en relation me rendrait autant service que la relecture elle-même.
>
> Avec mes remerciements,
> [votre nom]

**Version courte, pour un message plutôt qu'un courriel :**

> J'ai développé un simulateur pédagogique libre pour l'urgence et l'anesthésie (https://tidal-bedside-lab.onrender.com). Les posologies et les
> seuils de notation viennent des recommandations publiées, rassemblés avec l'aide d'une IA, et aucun médecin ne
> les a encore vérifiés. Accepteriez-vous d'en examiner 24 ? C'est une fiche en français, environ 45 minutes, et
> sans aucun code.
> Je vous l'envoie volontiers, et un refus ne me posera aucun problème.
