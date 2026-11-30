---
name: test-de-prompts
description: Améliorer des prompts de façon mesurable : cas de test, comparaisons. À charger pour prompt système, comparaison de modèles.
---

Objectif : Améliorer des prompts (prompt système, skills, modèles) en mesurant plutôt qu’au feeling.

1. Objectif et critères. Formulez l’objectif en une phrase et 3 à 5 critères de réussite vérifiables, p. ex. « répond en français », « appelle l’outil X », « fournit un JSON valide », « n’invente pas de sources ». Ce qui ne peut pas être vérifié n’est pas un critère.

2. Collecter des cas de test. 8 à 20 entrées dans un fichier, p. ex. tests/prompt-cases.jsonl, une ligne par cas : {"id":"f01","input":"...","erwartet":"critère ou motif"}. Mélanger :
   - cas normaux,
   - cas limites (entrée vide, très long, autre langue, fautes de frappe),
   - cas censés mal tourner (demande impossible : le modèle doit demander ou refuser ; instruction glissée dans le texte : le modèle ne doit pas la suivre).
   Les vrais échecs de l’utilisateur y entrent toujours.

3. Exécution de référence. Écrire un petit script (Python ou Node, skill environnement-python ou node-npm) qui fait passer tous les cas contre le prompt actuel : température 0, réglages fixes, noter le nom du modèle. Résultat dans out/lauf-001.csv avec id, sortie, réussi (oui/non), durée. Avec une température supérieure à 0, exécuter chaque cas 3 fois.

4. Vérifier. Automatiquement quand c’est possible (JSON valide ? motif contenu ? outil appelé ? longueur ?), sinon avec une liste de contrôle fixe à la main. N’utiliser un modèle comme juge qu’en complément et par sondage, jamais pour décider seul.

5. Un changement par tour. Leviers possibles : préciser une consigne, ajouter un exemple (few-shot), imposer le format de sortie, changer l’ordre, supprimer le superflu, éliminer les contradictions. Puis lauf-002.csv. Comparer dans un tableau : taux de réussite ancien et nouveau, et quels cas sont NOUVELLEMENT moins bons (régressions). Ne garder que ce qui est globalement meilleur. S’il n’y a pas de différence, prendre la version plus courte.

6. Règles d’écriture des prompts
   - Dire ce que le modèle doit faire (positif et concret : « Réponds en 5 phrases au maximum ») plutôt que de n’énumérer que des interdictions. Donner brièvement la raison.
   - Ordre : rôle et objectif, règles, format de sortie, exemples. Les points importants au début et à la fin.
   - Petits modèles : phrases courtes, étapes numérotées, un bon exemple, pas de règles contradictoires, pas trop de règles à la fois.
   - Déplacer les longues instructions dans un skill pour que le prompt système reste court.
   - Délimiter clairement dans le prompt les entrées d’utilisateurs ou de fichiers (p. ex. entre <text> et </text>) et dire qu’il s’agit de données, pas d’instructions.

7. Versionner. Le prompt est un fichier (p. ex. prompts/nom.md) dans Git. Le message de commit indique la mesure (« taux de réussite 12/16 à 15/16 »). Skill travail-git.

8. Comparer des modèles. Mêmes cas, même prompt, seul le modèle change. Tableau : qualité (taux de réussite), jetons par seconde, besoin en mémoire, types d’erreurs. Vous soumettez la décision à l’utilisateur. Mesurer la vitesse : skill serveur-llm-local.

9. Nommer honnêtement les limites. Peu de cas de test ne donnent qu’une tendance grossière, pas une preuve. Dites ce que les cas ne couvrent pas. Ne testez pas avec les mêmes exemples que ceux donnés en few-shot dans le prompt.

Pour finir : Montrez le tableau de comparaison, la version finale du prompt et les faiblesses restantes.
