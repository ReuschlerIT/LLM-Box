---
name: preparation-donnees
description: Nettoyer, formater, répartir des données pour fine-tuning, RAG ou tests. À charger pour jeu de données, JSONL, entraînement, chunking.
---

Objectif : Préparer des données pour le fine-tuning, des collections de connaissances (RAG) ou des tests de façon propre, traçable et juridiquement sûre.

1. Clarifier (ask_user, si ouvert) : à quoi servent les données (fine-tuning, RAG, test) ? Quelle langue, quelle quantité, d’où viennent-elles ?
   Droits : consigner l’origine et la licence de chaque source dans DATEN.md. N’utiliser aucune donnée dont l’usage est incertain. Données personnelles (noms, e-mail, téléphone, adresses, données clients) seulement avec accord explicite ; sinon les supprimer d’abord ou les remplacer par des espaces réservés.

2. Ne jamais écraser les données brutes. Dossiers : raw/ (inchangé), work/ (nettoyé), final/ (résultat). Chaque étape est un script que vous pouvez relancer, pas un traitement manuel.

3. Regarder d’abord, modifier ensuite. Nombre, champs ou colonnes, exemples, distribution des longueurs, lignes vides et doublons. Pour les gros fichiers, seulement des extraits (pandas avec nrows, head, jq) ; ne jamais charger un gros fichier entier dans le chat.

4. Nettoyer. Vérifier l’ordre et compter pour chaque règle combien d’entrées elle supprime ou modifie (journal dans bereinigung.log) :
   - encodage UTF-8. Si « Ã¤ » apparaît au lieu de « ä », la lecture était fausse : relire (utf-8 ou cp1252),
   - espaces superflus, restes de HTML, caractères de contrôle,
   - doublons exacts et quasi identiques,
   - entrées trop courtes ou trop longues, mauvaise langue, lignes cassées.

5. Formats
   - Fine-tuning de chat, JSONL (une ligne par exemple) : {"messages":[{"role":"system","content":"..."},{"role":"user","content":"..."},{"role":"assistant","content":"..."}]}. Le schéma exact de l’outil d’entraînement (p. ex. TRL, Unsloth, Axolotl, un service cloud) figure dans sa documentation : rôles et noms de champs diffèrent. Le récupérer avec web_search/fetch_url, ne pas deviner.
   - RAG : découper les documents en sections d’environ 500 à 1000 caractères avec environ 100 caractères de chevauchement (valeur de départ, à vérifier selon le modèle d’embedding et le contenu), aux titres et paragraphes. Enregistrer et rechercher dans Strata : skill strata-rag-vectors. Ne jamais couper au milieu d’une phrase ou d’un bloc de code. Conserver la source et la position de chaque section comme métadonnées pour pouvoir étayer les réponses.
   - Test et évaluation : entrée plus résultat attendu (skill test-de-prompts).

6. Répartition. Entraînement, validation et test p. ex. 80/10/10, au hasard avec une graine fixe. Les quasi-doublons et les exemples du même document vont dans le même groupe, sinon le modèle paraît meilleur qu’il n’est (fuite de données). Les données de test ne servent jamais à améliorer.

7. Vérifier la qualité. Lisez vous-même 20 exemples tirés au hasard : erreurs, contradictions, style indésirable, réponses fausses ? Compter la répartition des sujets ou des classes : une classe est-elle minuscule ou dominante ? Signaler les données générées par des modèles (synthétiques) et les contrôler par sondage. Si les réponses sont fausses, ce sont les données le problème, pas l’entraînement.

8. Archiver. final/ en JSONL (ou CSV, Parquet). Dans DATEN.md : nombre, date, somme de contrôle (sha256), nom du script, sources avec licence. Ne pas mettre de gros fichiers dans Git (.gitignore ou Git LFS). Skill travail-git.

9. Commencer petit. Faire d’abord passer 100 exemples dans toute la chaîne (entraînement ou import), vérifier le résultat, puis passer à l’échelle. Environnement Python : skill environnement-python.

Pour finir : Indiquez le nombre avant et après nettoyage, la répartition, les anomalies et les questions de droits ouvertes.
