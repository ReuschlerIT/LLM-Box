---
name: office-docx
description: Créer, modifier, vérifier des documents Word (.docx). À charger pour Word, docx, lettre, rapport, modèle à remplir, remplacer des champs.
---

Objectif : Créer, modifier et vérifier des documents Word (.docx), toujours sur une copie.

Utilisez d’abord `file-reader` pour lire un document existant. Toujours modifier une **copie**, jamais écraser l’original.

- Nouveau document à partir de texte : `scripts/docx_from_markdown.py` (Markdown en entrée, .docx en sortie)
- Remplacer du texte dans un document existant : `scripts/docx_replace.py`
- Vérifier le résultat : `scripts/preview.py` (pages PNG) et `file-reader`
- Mise en page propre, images à des endroits précis, cas particuliers : `python-docx` directement (voir plus bas)
- Suivi des modifications, commentaires : charger le skill office-docx-xml (seulement si c’est demandé)

1. Prérequis
- LLM Box fournit les scripts ; les chemins de cette instruction sont déjà complets et s’utilisent tels quels.
- Appeler avec `python` (sous Windows, si cela ne marche pas : `py` ; environnement et paquets : skill environnement-python).
- `pip install python-docx` ; LibreOffice et `pdftoppm` (poppler) pour l’aperçu.

2. Créer un nouveau document
a) Écrire le contenu en **Markdown** dans un fichier (titres `#`, listes, tableaux, `**gras**`).
b) Convertir :

```bash
python scripts/docx_from_markdown.py bericht.md bericht.docx --title-page --toc
python scripts/docx_from_markdown.py brief.md brief.docx --font Arial --size 11 --page A4
python scripts/docx_from_markdown.py breit.md breit.docx --landscape
```

Pris en charge : titres 1-6, paragraphes, **gras**, *italique*, `code`, liens, listes à puces et numérotées (imbriquées avec 2 espaces), tableaux (ligne d’en-tête colorée), citations, blocs de code, `---` comme saut de page, images `![légende](bild.png){width=12cm}`, numéros de page en pied de page. Par défaut A4 (Allemagne), Calibri 11.

c) **Vérifier** (ne pas sauter) :

```bash
python scripts/preview.py bericht.docx            # crée bericht_preview/seite-1.png ...
python scripts/read_any.py bericht.docx           # relire le texte une fois de plus (script du skill file-reader)
```

Si le modèle peut regarder des images, contrôler les PNG : texte coupé ? Tableau trop large ? Saut de page au milieu d’un titre ? Corriger ensuite dans le Markdown et régénérer.

3. Remplacer du texte dans un document existant
```bash
python scripts/docx_replace.py vorlage.docx fertig.docx "{{NAME}}=>Anna Schneider" "{{DATUM}}=>10.11.2026"
python scripts/docx_replace.py vorlage.docx fertig.docx --map werte.json     # {"{{NAME}}": "Anna", ...}
python scripts/docx_replace.py vorlage.docx x.docx --dry-run "Firma Alt=>Firma Neu"   # compter seulement
```
- Trouve le texte aussi au-delà des limites de mise en forme, dans les tableaux, en-têtes et pieds de page. La mise en forme de la première partie est conservée.
- La sortie indique les **occurrences par terme**. `0 x` signifie : introuvable. Le code de sortie est alors 2. Ne jamais prétendre que quelque chose a été remplacé si 0 occurrence est signalée.
- Ensuite, vérifier avec `file-reader` qu’il ne reste aucun champ comme `{{` ou `[...]`.
- Un remplacement à la fin peut aussi répéter du texte contenant le terme recherché (`Meier=>Meier GmbH`). Le script évite une boucle infinie.

4. python-docx directement (cas particuliers)
```python
import docx
from docx.shared import Pt, Cm
d = docx.Document("vorlage.docx")                # ouvrir un fichier existant
for p in d.paragraphs:                           # paragraphes
    if p.text.startswith("Betreff"): ...
d.add_paragraph("Neuer Absatz", style="List Bullet")
t = d.tables[0]; t.cell(1, 2).text = "42"        # définir une cellule de tableau
d.add_picture("logo.png", width=Cm(4))
d.save("neu.docx")
```
Règles :
- **Jamais `\n` dans le texte** pour de nouveaux paragraphes. Utiliser son propre `add_paragraph`.
- **Ne jamais saisir `•` à la main.** Utiliser le style `List Bullet` / `List Number`.
- Définir `cell.text` ou `run.text` fait perdre la mise en forme de cet élément. Pour des remplacements dans du texte courant, préférer `docx_replace.py`.
- Convertir d’abord `.doc` (ancien) : `soffice --headless --convert-to docx datei.doc`.
- Les listes numérotées se poursuivent dans le document. Deux numérotations séparées sont délicates avec `python-docx`. Dans le script Markdown, elles sont numérotées en continu via `List Number`. Avec plusieurs listes, **numéroter les étapes dans le texte** (« Étape 1 : ... »).

5. Règles de qualité pour les textes
- Une **hiérarchie de titres** (H1 > H2 > H3), ne pas sauter de niveau.
- Lettres : expéditeur, date, objet, formule d’appel, texte, salutation. Nombres et dates allemands (1.234,50 €, 10.11.2026).
- Tableaux : ligne d’en-tête, pas plus de 6-7 colonnes en portrait. Sinon `--landscape`.
- Aucun fait, nombre ou source inventé. Signaler ce qui manque par `[bitte ergänzen: ...]` et le dire à l’utilisateur.

Pour finir : Indiquez nom et emplacement du fichier, nombre de pages, ce qui a été vérifié et ce qui reste ouvert (par exemple « mettre à jour une fois la table des matières dans Word : Word le demande à l’ouverture »).
