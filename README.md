# Vault Tweaks

An Obsidian plugin with the tweaks built on one study vault's layout, each behind its own toggle in Settings > Vault Tweaks, one tab per group. Turning a toggle off undoes its tweak at once; disabling the plugin undoes them all.

These were the "This vault" groups of the Interface Tweaks plugin until 2.10.3; they now have their own plugin. It works with or without [Interface Tweaks](../obsidian-interface-tweaks) and [Markdown Minimap](../obsidian-md-minimap).

The tweaks rely on the vault's conventions: the ticket board opens `tickets/ticket-queue.md`, exercise checks work in folders named `exercitii/` or `exercises/`, and MOC notes carry the tag `moc`.

## What it does

| Group | Tweaks |
|---|---|
| Figures and MOCs | Side figures (`![[fig\|left]]`, `![[fig\|right]]`) and keeping their notes fully rendered, left-aligned MOC notes that never break at a hyphen, hidden `img` folders |
| Progress | Done marks in the file explorer, exercise checks, exercise counts |
| Tickets | Ticket board button, read-only ticket board, compact Kanban lane headers |

Each setting shows a one-line summary; holding the pointer on the info button beside it for half a second shows the full explanation, and a search shows the full text of every match.

A tweak that needs something outside the plugin (the Kanban plugin or the board file) lists it in its info tooltip, under Requires, with a green check when it is present and a red x when it is not. While one is missing, the tweak is grayed out and its toggle is locked.

The command palette has Vault Tweaks: Toggle done and Open the ticket board, so each can get a hotkey.

How each tweak works, and which Obsidian internals it relies on, is explained in the header comment of `main.js` and above each class. Code shared with the other two plugins sits between `// ---- shared: <name>` marker comments and is kept identical in all of them.

## Install

1. Copy `main.js` and `manifest.json` into `<vault>/.obsidian/plugins/obsidian-vault-tweaks/`.
2. In Obsidian, open Settings > Community plugins and enable Vault Tweaks.

The plugin has no build step: `main.js` is the source. Settings are saved by Obsidian in `data.json` next to it, which this repository does not track.

## Upgrading from Interface Tweaks 2.10.x

Vault Tweaks reads only its own `data.json`, so the settings of these tweaks saved by Interface Tweaks 2.10.x do not carry over: the plugin starts from its defaults. After the upgrade, set again in Settings > Vault Tweaks: Side figures with its Figure width and Gap between figure and text, Keep notes with side figures fully rendered, Left-align MOC notes, Hide img folders, Done marks, Exercise checks, Exercise counts, Ticket board button, Read-only ticket board and Compact Kanban lane headers.

The old values stay in Interface Tweaks' `data.json`, unused by Interface Tweaks 3.x: the keys `sideFigures`, `figWidth`, `figGap`, `sideFiguresFullRender`, `mocLeftAlign`, `hideImgFolders`, `doneMarks`, `exerciseChecks`, `exerciseCounts`, `ticketBoardButton`, `ticketBoardLock` and `kanbanCompactHeader`.

## Where it is developed

The plugin is developed inside the vault, in `.obsidian/plugins/obsidian-vault-tweaks/`. This repository is a copy synced from there; changes made here directly are overwritten by the next sync.
