---
name: office-docx-xml
description: Suivre les modifications Word et ajouter des commentaires via XML. À charger seulement si révision ou vrais commentaires demandés.
---

Objectif : Rendre des modifications d’un .docx traçables (suivi des modifications) ou insérer des commentaires lorsque l’utilisateur le demande explicitement. `python-docx` ne sait faire ni l’un ni l’autre directement.

1. Prérequis
- Ne charger que si l’utilisateur demande explicitement des **modifications suivies** (révision) ou des **commentaires**. Sinon le skill office-docx suffit.
- LLM Box fournit les scripts `docx_replace.py` et `preview.py` (voir office-docx).

2. Modifier le XML
Un `.docx` est un ZIP contenant du XML. Marche à suivre :
```bash
mkdir ent && cd ent && unzip -q ../datei.docx
# modifier : word/document.xml (ne pas reformater ni indenter !)
zip -XrD ../neu.docx .
```

3. Pourquoi du texte est « introuvable » dans le XML
Word découpe le texte en de nombreuses sections `<w:r>` (runs). Un mot visible peut être en deux parties dans le XML. Fusionner d’abord les runs voisins de même mise en forme (ou utiliser `docx_replace.py` si aucun suivi n’est nécessaire).

4. Suivre les modifications (révision)
- Insertion : `<w:ins w:id="1" w:author="Name" w:date="2026-11-10T10:00:00Z"><w:r><w:t>neuer Text</w:t></w:r></w:ins>`
- Suppression : `<w:del w:id="2" w:author="Name" w:date="..."><w:r><w:delText>alter Text</w:delText></w:r></w:del>` (dans un bloc de suppression, l’élément de texte s’appelle **`w:delText`**, pas `w:t`)
- Chaque `w:id` unique dans le document.
- Ne marquer que le texte réellement modifié, laisser le reste intact.
- Accepter toutes les modifications (copie propre) : `soffice` ou Word ; avec pandoc : `pandoc --track-changes=accept`.

5. Commentaires
Ils exigent plusieurs fichiers liés (`comments.xml`, relations, types de contenu) et les marqueurs `<w:commentRangeStart/>`, `<w:commentRangeEnd/>`, `<w:commentReference/>` dans le texte. Source d’erreurs. Si l’utilisateur n’a pas besoin de vrais commentaires, fournir plutôt une liste de « remarques » à la fin du document ou dans la réponse, et le dire.

6. Vérification
Après chaque modification du XML, ouvrir le fichier avec `python-docx` (`docx.Document("neu.docx")`) et le rendre avec `preview.py`. Si l’un des deux ne s’ouvre pas, le XML est cassé : restaurer la version précédente.

Pour finir : Dites ce qui a été saisi comme modification ou commentaire, si le fichier s’ouvre et se rend, et ce qui (p. ex. de vrais commentaires) a été volontairement résolu autrement.
