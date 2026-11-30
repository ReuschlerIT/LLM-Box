---
name: office-xlsx
description: Créer, modifier, calculer, vérifier des tableaux Excel (.xlsx, .csv). À charger pour Excel, xlsx, formule, tableau, budget, CSV.
---

Objectif : Créer, modifier, calculer et vérifier des tableaux Excel (.xlsx, .csv), toujours sur une copie.

Regarder d’abord, modifier ensuite. Toujours travailler sur une **copie**.

- Faire connaissance avec le fichier (feuilles, formules, zones de saisie) : `python scripts/xlsx_inspect.py datei.xlsx`
- Lire le contenu : `file-reader` (`read_any.py datei.xlsx --formulas`)
- Recalculer les formules, trouver les erreurs : `python scripts/xlsx_recalc.py datei.xlsx` (**obligatoire après chaque modification de formule**)
- Belle mise en forme : `scripts/xlsx_helpers.py`
- Analyser de grandes quantités de données : `pandas`
- Création ou modification propre : `openpyxl`

1. Prérequis
- LLM Box fournit les scripts ; les chemins de cette instruction sont déjà complets et s’utilisent tels quels.
- Appeler avec `python` (sous Windows, si cela ne marche pas : `py` ; environnement et paquets : skill environnement-python).
- `pip install openpyxl pandas` ; LibreOffice pour `xlsx_recalc.py`.

2. Les 6 règles les plus importantes
a) **Des formules plutôt que des nombres.** `ws["B10"] = "=SUM(B2:B9)"`, ne jamais saisir le résultat calculé en Python. Le tableau doit continuer à calculer quand les entrées changent.
b) **Formules toujours en anglais** et avec la virgule comme séparateur : `=SUM(A1:A5)`, `=IF(A1>0,"ja","nein")`, `=SUMIFS(...)`. **Pas** `=SOMME(...)` et pas de point-virgule. Excel les affiche dans la langue locale, le fichier contient de l’anglais.
c) **Après chaque modification avec formules, exécuter `xlsx_recalc.py`** et lire le JSON. `errors_found` avec une liste de cellules signifie : corriger et relancer. Ne jamais livrer tant que des erreurs sont signalées. Sans recalcul, les cellules de formules n’ont pas de valeur.
d) **Un recalcul propre ne prouve pas que la formule est juste.** Des plages fausses (`B2:B8` au lieu de `B2:B9`) donnent des résultats chiffrés mais faux. Recalculer à la main deux ou trois cellules.
e) **Fichier existant = conventions existantes.** Avec `xlsx_inspect.py`, repérer les cellules de saisie (couleur de remplissage), formats de nombres et structure. N’écrire que là, ne pas toucher aux formules existantes.
f) **Suivre la spécification à la lettre :** noms de feuilles, en-têtes de colonnes et formules demandés exactement ainsi.

3. Formules qui fonctionnent dans LibreOffice (et donc dans la vérification)
- **Sûres :** `SUM, AVERAGE, COUNT, COUNTA, MIN, MAX, IF, IFERROR, AND, OR, SUMIF, SUMIFS, COUNTIF, COUNTIFS, AVERAGEIF, VLOOKUP, INDEX, MATCH, SUMPRODUCT, ROUND, TEXT, LEFT, RIGHT, MID, LEN, CONCATENATE, DATE, YEAR, MONTH, TODAY`.
- **Seulement avec le préfixe `_xlfn.` :** `_xlfn.TEXTJOIN`, `_xlfn.CONCAT`, `_xlfn.IFS`, `_xlfn.SWITCH`, `_xlfn.MAXIFS`, `_xlfn.MINIFS`. Sans préfixe, on obtient `#NAME?`.
- **À éviter :** `XLOOKUP, XMATCH, FILTER, SORT, UNIQUE, SEQUENCE`. Elles ne sont pas calculées de façon fiable. Utiliser plutôt `INDEX`/`MATCH`, et trier/filtrer en Python avant d’écrire.
- Nom de feuille avec espaces dans les formules entre apostrophes : `='Mein Blatt'!B5`.
- Enregistrer les pourcentages comme **fraction** : `0.19` avec le format `0.0%`, pas `19`.

4. Construire un nouveau tableau (modèle)
```python
import sys; sys.path.insert(0, "scripts")
import openpyxl
from xlsx_helpers import style_header, autofit, number_formats

wb = openpyxl.Workbook()
ws = wb.active; ws.title = "Umsatz"
ws.append(["Region", "Netto", "MwSt", "Brutto"])
for i, (region, netto) in enumerate([("Nord", 100), ("Süd", 250.5)], start=2):
    ws.append([region, netto, f"=B{i}*0.19", f"=B{i}+C{i}"])
ws["A4"] = "Summe"; ws["B4"] = "=SUM(B2:B3)"; ws["D4"] = "=SUM(D2:D3)"
style_header(ws); autofit(ws)
number_formats(ws, {"B": "#,##0.00 €", "C": "#,##0.00 €", "D": "#,##0.00 €"})
wb.save("umsatz.xlsx")
```
Ensuite : `python scripts/xlsx_recalc.py umsatz.xlsx`.
- Placer les hypothèses (taux de TVA, taux d’intérêt) dans des **cellules distinctes étiquetées** et les référencer par cellule (`=B2*$F$1`), jamais en dur dans les formules.
- Années en texte (`"2026"`), sinon `2.026` apparaît.
- Formats de nombres : monnaie `#,##0.00 €`, date `dd.mm.yyyy`, pourcentage `0.0%`.
- Un tableau que l’utilisateur doit **remplir** : courte légende indiquant quelles cellules sont à saisir, et une ligne d’exemple avec des valeurs réalistes. Ne jamais l’insérer dans un fichier existant.

5. Lecture, valeurs, formules
- `openpyxl.load_workbook(p)` renvoie les **formules** ; `load_workbook(p, data_only=True)` renvoie les **valeurs enregistrées**. Les deux à la fois ne se font qu’avec deux chargements.
- **Dangereux :** ne jamais enregistrer un classeur chargé avec `data_only=True`. Toutes les formules seraient remplacées par des valeurs fixes.
- Cellules fusionnées : écrire seulement dans la cellule en haut à gauche.
- `.xlsm` (macros) : `load_workbook(p, keep_vba=True)`, sinon les macros sont perdues.
- Fichier lié à un autre fichier (`[1]Blatt!A1`) ? Les liaisons sont perdues à l’enregistrement. Prévenir l’utilisateur avant.

6. CSV et analyse de données
```python
import pandas as pd
df = pd.read_csv("daten.csv", sep=";", decimal=",", encoding="utf-8-sig")   # CSV allemand
df.to_excel("daten.xlsx", index=False)
df.groupby("Region")["Umsatz"].sum()
```
CSV allemand : `sep=";"` et `decimal=","`. En cas d’accents cassés, essayer `encoding="cp1252"`. Date : `pd.to_datetime(df["Datum"], dayfirst=True)`.

**Présenter** les analyses (sommes, groupes, classements) **avec des chiffres tirés des données**, sans estimer. Indiquer le nombre de lignes avant et après (« 812 lignes lues, 7 doublons supprimés »).

7. Graphiques
```python
from openpyxl.chart import BarChart, Reference
ch = BarChart(); ch.title = "Umsatz nach Region"
ch.add_data(Reference(ws, min_col=2, min_row=1, max_row=3), titles_from_data=True)
ch.set_categories(Reference(ws, min_col=1, min_row=2, max_row=3))
ws.add_chart(ch, "F2")
```
Le regarder en PNG avec `scripts/preview.py` si possible.

8. Erreurs et leur signification
`#DIV/0!` division par 0 (avec `IFERROR` ou un test) · `#NAME?` fonction/nom inconnu (en anglais ? `_xlfn.` ?) · `#REF!` référence supprimée · `#VALUE!` texte au lieu d’un nombre · `#N/A` recherche sans résultat.

Pour finir : Indiquez nom du fichier et feuilles, le résultat de `xlsx_recalc.py` (erreurs : 0 ?), les cellules recalculées à la main et les hypothèses retenues.
