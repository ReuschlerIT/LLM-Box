---
name: office-pptx
description: Créer, modifier, vérifier PowerPoint (.pptx). À charger pour PowerPoint, pptx, présentation, diapositives, exposé, pitch deck.
---

Objectif : Créer, modifier et vérifier des présentations PowerPoint (.pptx), toujours sur une copie.

Lisez d’abord une présentation existante avec `file-reader` (textes des diapositives, notes, tableaux). Toujours travailler sur une **copie**.

- Nouvelle présentation : `scripts/pptx_from_outline.py gliederung.json ausgabe.pptx`
- Remplacer du texte dans un fichier existant : `scripts/pptx_edit.py replace ...`
- Supprimer, déplacer, copier, lister des diapositives : `scripts/pptx_edit.py delete / move / duplicate / list`
- Voir le résultat : `scripts/preview.py datei.pptx` (PNG par diapositive)

1. Prérequis
- LLM Box fournit les scripts ; les chemins de cette instruction sont déjà complets et s’utilisent tels quels.
- Appeler avec `python` (sous Windows, si cela ne marche pas : `py` ; environnement et paquets : skill environnement-python).
- `pip install python-pptx pillow` ; LibreOffice et `pdftoppm` (poppler) pour l’aperçu.

2. Nouvelle présentation en 4 étapes
a) **Planifier** : public, durée (environ 1 à 2 minutes par diapositive), un message clé par diapositive.
b) **Écrire le plan en JSON** (modèle ci-dessous).
c) **Générer :** `python scripts/pptx_from_outline.py gliederung.json praesentation.pptx`. Le script affiche des **AVERTISSEMENTS** (trop de texte, titres trop longs, images manquantes). Corriger, régénérer.
d) **Regarder :** `python scripts/preview.py praesentation.pptx` et contrôler les PNG : texte coupé ? Chevauchement ? Lisible ?

```json
{
  "title": "Quartalsbericht Q3 2026", "subtitle": "Vertrieb Nord", "author": "Anna Schneider",
  "theme": {"primary": "1F3A5F", "accent": "E07B39", "font": "Calibri"},
  "slides": [
    {"type": "bullets", "title": "Überblick",
     "items": ["Umsatz +12 %", {"text": "Neukunden", "sub": ["Nord: 14", "Süd: 9"]}],
     "notes": "Sprechertext für diese Folie"},
    {"type": "two_column", "title": "Chancen und Risiken",
     "left_title": "Chancen", "left": ["Neue Märkte"], "right_title": "Risiken", "right": ["Währung"]},
    {"type": "table", "title": "Kennzahlen", "columns": ["Region", "Umsatz"], "rows": [["Nord", "1.200"]]},
    {"type": "chart", "title": "Umsatz je Quartal", "chart": "bar",
     "categories": ["Q1", "Q2", "Q3"], "series": {"2025": [100, 120, 130], "2026": [110, 140, 160]}},
    {"type": "image", "title": "Standort", "path": "bild.png", "caption": "Abbildung: ...", "alt": "Beschreibung"},
    {"type": "section", "title": "Teil 2", "text": "Ausblick"},
    {"type": "quote", "text": "Zitat", "author": "Name"},
    {"type": "closing", "title": "Vielen Dank", "text": "Fragen?"}
  ]
}
```

Types de diapositives : `bullets`, `two_column`, `table`, `chart` (`bar`, `hbar`, `line`, `pie`, `stacked`), `image`, `section`, `quote`, `closing`. La diapositive de titre est créée à partir de `title`/`subtitle`/`author`. Les chemins d’images sont relatifs au fichier JSON. Couleurs en hexadécimal **sans** `#`.

3. Règles de conception (pourquoi : les diapositives sont lues, pas récitées)
- **5 à 6 lignes au maximum par diapositive**, chacune de moins d’environ 10 mots. Répartir davantage de texte sur deux diapositives. Le script avertit à partir d’environ 380 caractères.
- **Titre = affirmation** (« Le chiffre d’affaires a augmenté de 12 % ») plutôt que sujet (« Chiffre d’affaires »).
- **Tableaux de 8 lignes et 5 colonnes au maximum.** Sinon graphique ou annexe.
- **Des graphiques plutôt que des séries de nombres** pour montrer une évolution ou une comparaison.
- Mettre l’explication détaillée dans les **notes de l’orateur** (`"notes"`), pas sur la diapositive.
- Chaque nombre et chaque affirmation doit venir des sources de l’utilisateur. **Ne rien inventer.** Marquer ce qui manque par « [à compléter] » et poser la question.
- Des images seulement si elles existent. Pas de chemins inventés.

4. Modifier une présentation existante
```bash
python scripts/pptx_edit.py list alt.pptx                                   # diapositives avec numéro et titre
python scripts/pptx_edit.py replace alt.pptx neu.pptx "2025=>2026" "Firma A=>Firma B"
python scripts/pptx_edit.py replace alt.pptx x.pptx --dry-run "2025=>2026"  # compter seulement
python scripts/pptx_edit.py delete alt.pptx neu.pptx 3 5                    # supprimer les diapositives 3 et 5
python scripts/pptx_edit.py move alt.pptx neu.pptx 4 1                      # placer la diapositive 4 au début
python scripts/pptx_edit.py duplicate alt.pptx neu.pptx 2                   # copier la diapositive 2
```
- `replace` agit dans les zones de texte, tableaux, groupes et **notes de l’orateur**, la mise en forme est conservée. Il indique les occurrences par terme. **`0 x` = introuvable** (code de sortie 2). Ne jamais prétendre que c’est modifié si 0 est signalé.
- Ordre pour plusieurs modifications : d’abord `delete`, puis `move`, puis `replace`. Les **numéros** de diapositives changent après chaque suppression. Ensuite, exécuter `list`.
- `duplicate` pour les diapositives avec graphique/image : la copie partage l’objet avec l’original. Il vaut mieux reconstruire la diapositive.
- Modèles (.potx) ou charte d’entreprise : ouvrir avec `python-pptx` `Presentation("vorlage.pptx")`, utiliser les mises en page existantes (`prs.slide_layouts`) et remplir les espaces réservés. Le design du modèle prime sur le design par défaut de ce script.

5. python-pptx directement (cas particuliers)
```python
from pptx import Presentation
prs = Presentation("alt.pptx")
slide = prs.slides[1]
for sh in slide.shapes:
    if sh.has_text_frame: print(sh.name, sh.text_frame.text)
slide.notes_slide.notes_text_frame.text = "Neue Notiz"
prs.save("neu.pptx")
```
- Positions en EMU (`Inches(1)`). Une diapositive 16:9 = 13,333 x 7,5 pouces. Les objets hors de la diapositive ne sont pas coupés mais invisibles.
- Une modification de texte via `.text =` supprime la mise en forme des runs. Pour des remplacements, utiliser `pptx_edit.py replace`.
- Animations et transitions ne sont conservées que dans les fichiers existants, tant que les diapositives concernées ne sont pas régénérées. Les nouvelles diapositives n’en ont pas.

Pour finir : Indiquez nom du fichier, nombre de diapositives, avertissements et leur résolution, et ce qui manque encore (p. ex. images, sources des chiffres).
