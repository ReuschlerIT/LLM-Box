# AI console (from version 1.0.94)

[Deutsch](KI-CONSOLE.md) · English · [Français](KI-CONSOLE.fr.md)

The **“>_”** button at the top right (next to the context bar) opens the AI console. Shortcut: **Ctrl+Shift+K**.
A green counter on the button shows how many commands are running.

## What the console shows

Every command the AI starts on this computer, live with its output:

- `run_command` in **PowerShell** and **cmd** (`sh` on Linux)
- `install_tool` (winget, choco, pip, npm …)
- `sandbox` with `action=exec` (container)
- your own commands from the console

On the left is the list (newest first, with source **AI** or **You**, shell and run time); on the right the selected command with
working folder, time limit and output. The console keeps up to 60 entries, even when the window reloads.

## Intervening

| Button / field | Effect |
|---|---|
| **Stop** | Ends the command with all child processes. The AI is told “Vom Nutzer abgebrochen” (cancelled by the user). |
| **+1 min / +10 min** | Extends the time limit of the running command. |
| **Input to the running program** | Sends text plus a line break to the program (stdin), e.g. “y” for a prompt or an answer to `Read-Host`. |
| **Close input** | Sends “end of input” (like Ctrl+Z / Ctrl+D). |
| **Note to the AI** | Appended to the command’s result. The AI reads it together with the output as soon as the command has finished. |
| **Run your own command** | Runs with your rights in the chat’s workspace folder (without a workspace: in your user folder), time limit 10 minutes. The AI does not see the result. |

What you did is listed at the end of the result for the AI under “Eingriff des Nutzers (KI-Console)”: number of inputs
(without their text, so passwords do not end up in the chat), extensions and your notes.

## “Keep input open”

Default is **off**: as before, programs get “end of input” immediately and do not hang when they ask something.

When on, **new** commands keep their input open. PowerShell then runs without `-NonInteractive`, so `Read-Host` and
confirmation prompts can be answered in the console. A program waiting for input then really waits: until you answer,
press “Close input” or the time limit is reached. The switch applies from the next command, not to running ones.

Sandbox commands accept no input (`docker exec` runs without `-i`); stop and note to the AI work there.
The sandbox keeps its own sandbox console.

## Position: floating or docked

The selection in the console header sets where it appears:

| Position | Where |
|---|---|
| **Floating** (default) | own window at the bottom right above the interface, “Larger / smaller” button |
| **Dock at bottom** | between the chat history and the input field; the chat gets shorter accordingly |
| **Dock right** | own column between chat and workspace panel |
| **Dock left** | own column between chat list and chat |

When docked, drag the edge to resize (bottom: top edge, right: left edge, left: right edge). Position, size and whether the
docked console was open are saved (`console.dock`, `console.h`, `console.w`, `console.open`) and restored at the next start.
In small windows a console docked at the side gets narrower so the chat keeps its space.

## More options

- **Open automatically**: the console opens as soon as the AI starts a command.
- **Remove finished** cleans up the list; running commands stay.
- Settings → Modules → “KI-Console” hides the console.

## Technical

`main.js` registers every process in `conHub` and sends `console:event` (`start`, `data`, `echo`, `update`, `end`).
The renderer (`renderer/js/console.js`) controls it via `console:input`, `console:eof`, `console:kill`, `console:extend`,
`console:note`, `console:run`, `console:clear` and `console:keepInput`.
