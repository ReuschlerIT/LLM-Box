---
name: pdf-tools
description: Lire, fusionner, scinder des PDF, OCR, formulaires, créer des PDF. À charger pour PDF, scan, OCR, fusionner PDF, tableau d’un PDF.
---

Objectif : Lire, analyser, modifier et créer des fichiers PDF sans altérer l’original.

Pour la **simple lecture**, `file-reader` suffit aussi.

1. Prérequis
- Un outil, de nombreuses sous-commandes : `scripts/pdf_tools.py`. LLM Box fournit les scripts ; les chemins de cette instruction sont déjà complets et s’utilisent tels quels.
- Appeler avec `python` (sous Windows, si cela ne marche pas : `py` ; environnement et paquets : skill environnement-python).
- `pip install pypdf pdfplumber reportlab pytesseract pillow openpyxl` ; `poppler-utils` (`pdftoppm`, `pdfimages`, `pdftotext`) ; `tesseract-ocr` et `tesseract-ocr-deu` pour l’OCR.

2. Vérifier d’abord, travailler ensuite
```bash
python scripts/pdf_tools.py info datei.pdf
```
Affiche nombre de pages, métadonnées, chiffrement et s’il s’agit d’un **PDF texte** ou d’un **scan**. Cela décide de la voie :
- **PDF texte** → `text`, `tables`.
- **Scan** (pas de texte) → d’abord `ocr`.
- **Protégé par mot de passe** → demander le mot de passe à l’utilisateur. Ne pas contourner ni deviner.

3. Aperçu des commandes
- Lire le texte : `text datei.pdf --pages 1-3` (avec `--layout`, les colonnes sont conservées)
- Tableaux en Excel : `tables datei.pdf ausgabe.xlsx` (une feuille par tableau) ou `... ordner` pour du CSV
- Fusionner : `merge gesamt.pdf a.pdf b.pdf c.pdf` (ordre indiqué)
- Chaque page séparément : `split datei.pdf ordner`
- Extraire des pages : `extract datei.pdf aus.pdf 1-3,7`
- Pivoter : `rotate datei.pdf aus.pdf 90 --pages 2,4` (90, 180, 270)
- Extraire des images : `images datei.pdf ordner`
- Voir une page : `render datei.pdf ordner --dpi 100 --pages 1` (PNG)
- Lire un scan : `ocr scan.pdf aus.txt` (texte) ou `ocr scan.pdf aus.pdf` (interrogeable)
- PDF à partir de Markdown : `md2pdf bericht.md bericht.pdf --title "Bericht"`
- Filigrane : `watermark datei.pdf aus.pdf "ENTWURF" --opacity 0.15`
- Définir un mot de passe : `encrypt datei.pdf aus.pdf KENNWORT`
- Retirer un mot de passe : `decrypt datei.pdf aus.pdf KENNWORT` (seulement avec un mot de passe connu)
- Afficher les champs de formulaire : `fields formular.pdf`
- Remplir un formulaire : `fill formular.pdf aus.pdf werte.json`

Les numéros de pages sont **à base 1** : `1-3,7` signifie pages 1, 2, 3 et 7. L’original n’est jamais modifié. Les résultats vont toujours dans un nouveau fichier.

4. Règles importantes
a) **Vérifier après chaque modification :** `info` (le nombre de pages est-il correct ?) et, pour les changements de mise en page, `render` et regarder.
b) **L’OCR est sujet aux erreurs.** Nombres, montants, IBAN, noms, caractères similaires (0/O, 1/l, 4711 → « 4/711 »). Pour les valeurs importantes, dire à l’utilisateur « reconnu par OCR, à vérifier » et montrer ou comparer la page d’origine avec `render`. Langue d’OCR : `--lang deu+eng` (par défaut). Exige `tesseract` avec le pack de langue allemande.
c) **Extraction de tableaux seulement pour des tableaux aux lignes/colonnes reconnaissables.** Si `tables` ne signale rien, essayer `text --layout`. Toujours comparer le résultat par sondage avec l’original (cellules fusionnées et sauts de page dans les tableaux se décalent facilement).
d) **Formulaires :** appeler d’abord `fields` et utiliser les **noms de champs exacts**. Les noms inconnus sont refusés. Après `fill`, contrôler avec `render`. Si le PDF n’a pas de champs (« mise en page seule »), on ne peut pas simplement y écrire. Informer l’utilisateur et indiquer des alternatives (placer du texte en surimpression ou reconstruire le formulaire).
e) **Signatures, sceaux, certificats :** ne jamais falsifier ni imiter. Les signatures numériques sont perdues par la modification. Prévenir avant.
f) **Mots de passe :** ne jamais les écrire dans des noms de fichiers, journaux ou textes de réponse que quelqu’un d’autre voit. Ne pas les répéter après les avoir définis.
g) **Documents confidentiels :** ne citer que dans la mesure nécessaire.

5. Créer des PDF
**À partir de Markdown** (rapide, propre) : `md2pdf`. Prend en charge titres, paragraphes, gras/italique, code, liens, listes (numérotées séparées des puces), tableaux (ligne d’en-tête colorée), citations, `---` comme saut de page, numéros de page. Format A4.

Pour des **documents Word en PDF** : construire le `.docx` avec `office-docx` et convertir avec LibreOffice : `soffice --headless --convert-to pdf datei.docx`.

**Mise en page personnelle avec reportlab** (cas particuliers) :
```python
from reportlab.lib.pagesizes import A4
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
ss = getSampleStyleSheet()
doc = SimpleDocTemplate("out.pdf", pagesize=A4)
doc.build([Paragraph("Titel", ss["Title"]), Spacer(1, 12), Paragraph("Text mit <b>fett</b>.", ss["Normal"])])
```
- **Jamais** d’exposants/indices Unicode (², ₂) dans les polices standard de reportlab. Des carrés noirs apparaissent. Utiliser plutôt `x<super>2</super>` ou `H<sub>2</sub>O`.
- Les polices standard couvrent Latin-1 (ä, ö, ü, ß, €). Pour d’autres écritures (cyrillique, grec, CJK), enregistrer une police TTF (`pdfmetrics.registerFont`).
- Échapper `<`, `>`, `&` dans les textes pour Paragraph (`xml.sax.saxutils.escape`).

6. Déroulements typiques
- **« Résume ce PDF »** : `info` → `text` (pour un scan, d’abord `ocr`) → résumer section par section (voir `file-reader`).
- **« Donne-moi le tableau en Excel »** : `tables` → relire le XLSX avec `file-reader` → au besoin mettre en forme avec `office-xlsx`.
- **« Fais un seul fichier des trois PDF et supprime la page 2 »** : `merge` → `extract` avec les pages voulues (par exemple `1,3-9`) → `info`.
- **« Rends le PDF interrogeable »** : `ocr scan.pdf durchsuchbar.pdf` → `text durchsuchbar.pdf` pour un contrôle par sondage.

Pour finir : Indiquez le fichier de sortie, le nombre de pages (`info`), ce qui a été vérifié et, pour l’OCR, la mention « reconnu par OCR, à vérifier ».
