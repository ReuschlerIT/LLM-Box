# Console IA (à partir de la version 1.0.94)

[Deutsch](KI-CONSOLE.md) · [English](KI-CONSOLE.en.md) · Français

Le bouton **« >_ »** en haut à droite (à côté de la barre de contexte) ouvre la console IA. Raccourci : **Ctrl+Maj+K**.
Un compteur vert sur le bouton indique le nombre de commandes en cours.

## Ce que montre la console

Toutes les commandes que l’IA lance sur cet ordinateur, en direct avec leur sortie :

- `run_command` dans **PowerShell** et **cmd** (`sh` sous Linux)
- `install_tool` (winget, choco, pip, npm …)
- `sandbox` avec `action=exec` (conteneur)
- vos propres commandes depuis la console

À gauche la liste (les plus récentes en haut, avec l’origine **IA** ou **Vous**, le shell et la durée) ; à droite la commande
sélectionnée avec le dossier de travail, le délai et la sortie. La console conserve jusqu’à 60 entrées, même après un rechargement de la fenêtre.

## Intervenir

| Bouton / champ | Effet |
|---|---|
| **Arrêter** | Termine la commande avec tous ses sous-processus. L’IA reçoit « Vom Nutzer abgebrochen » (interrompu par l’utilisateur). |
| **+1 min / +10 min** | Prolonge le délai de la commande en cours. |
| **Entrée pour le programme en cours** | Envoie le texte suivi d’un saut de ligne au programme (stdin), p. ex. « o » pour une question ou une réponse à `Read-Host`. |
| **Fermer l’entrée** | Envoie « fin de l’entrée » (comme Ctrl+Z / Ctrl+D). |
| **Remarque à l’IA** | Ajoutée au résultat de la commande. L’IA la lit avec la sortie dès que la commande est terminée. |
| **Exécuter votre propre commande** | S’exécute avec vos droits dans le dossier de l’espace de travail du chat (sans espace de travail : dans votre dossier utilisateur), délai 10 minutes. L’IA ne voit pas le résultat. |

Vos interventions figurent à la fin du résultat pour l’IA sous « Eingriff des Nutzers (KI-Console) » : nombre d’entrées
(sans leur texte, pour que les mots de passe n’apparaissent pas dans le chat), prolongations et vos remarques.

## « Garder l’entrée ouverte »

Par défaut **désactivé** : comme avant, les programmes reçoivent immédiatement « fin de l’entrée » et ne se bloquent pas lorsqu’ils posent une question.

Activé, les **nouvelles** commandes gardent leur entrée ouverte. PowerShell s’exécute alors sans `-NonInteractive`, afin que
`Read-Host` et les demandes de confirmation puissent recevoir une réponse dans la console. Un programme qui attend une entrée
attend alors vraiment : jusqu’à votre réponse, un clic sur « Fermer l’entrée » ou l’expiration du délai. L’option s’applique
à partir de la prochaine commande, pas à celles déjà en cours.

Les commandes sandbox n’acceptent pas d’entrée (`docker exec` s’exécute sans `-i`) ; l’arrêt et la remarque à l’IA fonctionnent.
La sandbox garde sa propre console sandbox.

## Position : flottante ou ancrée

Le choix dans l’en-tête de la console détermine où elle apparaît :

| Position | Où |
|---|---|
| **Flottante** (par défaut) | fenêtre propre en bas à droite au-dessus de l’interface, bouton « Agrandir / réduire » |
| **Ancrer en bas** | entre l’historique du chat et le champ de saisie ; le chat est raccourci d’autant |
| **Ancrer à droite** | colonne propre entre le chat et le panneau de l’espace de travail |
| **Ancrer à gauche** | colonne propre entre la liste des chats et le chat |

Une fois ancrée, faites glisser le bord pour la redimensionner (en bas : bord supérieur, à droite : bord gauche, à gauche : bord droit).
La position, la taille et l’état ouvert de la console ancrée sont enregistrés (`console.dock`, `console.h`, `console.w`, `console.open`)
et restaurés au prochain démarrage. Dans les petites fenêtres, une console ancrée sur le côté devient plus étroite pour laisser de la place au chat.

## Autres options

- **Ouvrir automatiquement** : la console s’ouvre dès que l’IA lance une commande.
- **Retirer les terminées** nettoie la liste ; les commandes en cours restent.
- Paramètres → Modules → « KI-Console » masque la console.

## Technique

`main.js` enregistre chaque processus dans `conHub` et envoie `console:event` (`start`, `data`, `echo`, `update`, `end`).
Le renderer (`renderer/js/console.js`) la pilote via `console:input`, `console:eof`, `console:kill`, `console:extend`,
`console:note`, `console:run`, `console:clear` et `console:keepInput`.
