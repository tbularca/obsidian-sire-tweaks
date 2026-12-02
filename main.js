/* Sire Tweaks (2026-12-02): the Obsidian tweaks built on this
   vault's layout, each with a toggle in Settings > Sire Tweaks, one tab
   per category. They were the "This vault" groups of Interface Tweaks
   (2026-11-07 to 2.10.3); the side figures come from the CSS snippet
   side-figures (2026-11-04).

   Split from Interface Tweaks 2.10.3 (2026-12-02, ticket #45) into
   three plugins: obsidian-interface-tweaks (Interface Tweaks, general
   tweaks), obsidian-md-minimap (Markdown Minimap) and obsidian-sire-tweaks
   (Sire Tweaks, the tweaks built on this vault's layout). Each works
   alone. Code more than one of them uses is copied into each between
   "// ---- shared: <name>" marker comments and kept identical, which the
   vault's .verificare/plugin_shared_check.py checks.

   How a toggle works: every tweak that has CSS owns a <style> element, present
   in the page only while its toggle is on. Some tweaks also run code
   (sideFiguresFullRender, mocLeftAlign, doneMarks, exerciseChecks,
   exerciseCounts, ticketBoardButton, ticketBoardLock). Turning a toggle off
   undoes its tweak at once; disabling the plugin undoes all. Tweaks with
   numbers have sliders, shown under their toggle only while it is on; the
   CSS is rebuilt from the settings on every change.

   Why the CSS lives here and not in .css files: Obsidian Sync copies only
   manifest.json, main.js, styles.css and data.json of a plugin (isPluginFile,
   Obsidian 1.15.0 app.js), so a css/ folder would not reach other devices.

   ## Code tweaks

   Side figures fully rendered: Reading view renders only the blocks within
   renderExtraMinPx (500 px, or one screen) of the viewport and detaches the
   rest (Obsidian 1.15.0 app.js: updateVirtualDisplay, measureSection). A
   floated side figure makes the next blocks wrap beside it; when the figure's
   block is detached, those blocks widen, get shorter, and the page jumps. For
   notes that contain ![[fig|left]] or ![[fig|right]] this tweak raises
   renderExtraMinPx so the whole note stays rendered. Other notes keep the
   default. renderExtraMinPx is an internal field, not public API: if an update
   renames it, the tweak does nothing (the jumps come back, nothing breaks).

   Requirements (2026-12-01): a tweak that needs a plugin or a file lists it
   in `requires`; the settings tab marks each with a check or an x and
   grays the tweak out while one is missing (above GROUPS and
   TweaksSettingTab.markRequirements).

   MOC notes left-aligned: notes tagged moc get the class moc-note on their
   view, where CSS_MOC_LEFT aligns them left and turns hyphen breaks off.
   Frontmatter tags give no CSS class on their own; the tag is read from
   the frontmatter in the metadata cache (tags: a list or a single string).

   Done marks (2026-11-22): a note with `done: true` in its frontmatter
   gets a green check left of its name in the file explorer. The mark is set
   or cleared from the explorer's right-click menu, or by the command "Toggle
   done" on the active note (fileManager.processFrontMatter; clearing
   deletes the key). The explorer can drop a row and build it again (onRender,
   Obsidian 1.15.1 app.js), so a class added to a row would not last. Instead,
   one <style> selects the rows by data-path, which Obsidian sets to the file
   path on every row (selfEl.setAttr("data-path", ...)). The path list is
   rebuilt from the metadata cache when a frontmatter changes or a file is
   renamed or deleted.

   Exercise checks (2026-11-22): in a note inside a folder named exercitii/
   or exercises/, every exercise starting with a **N.** line gets a circle
   before its number in Reading view; a click turns it into a green check and
   dims the whole exercise. The checked numbers are stored in the note's
   frontmatter, `done_ex: [1, 3]`, so the note's text never changes. When
   every exercise of the note is checked, the note also gets `done: true`
   (the Done marks check in the file explorer); unchecking one removes it.
   An exercise runs from its **N.** line to the next one, a heading or a ---
   rule, outside code blocks. A Markdown post-processor marks each rendered
   section with the exercise it belongs to, read from the note text and the
   section's lines (context.getSectionInfo). Changing the frontmatter does
   not render the body again, so the marks are updated in place when the
   metadata cache reports the change. Writes keep `moc` the last frontmatter
   key, as the vault rule mocs.md requires.

   Exercise counts (2026-11-22): every exercise note that is not done shows
   "[checked/total] " before its name in the file explorer, through the same
   <style> as the done marks; once it is done, the count gives way to the
   green check. The plugin reads each exercise note once at start and again
   when the metadata cache reports a change (an edit can add or remove
   exercises), keeping its exercise numbers in memory, so redrawing the marks
   reads no file. A done_ex number the note no longer has is not counted.

   Ticket board (2026-11-27): .verificare/tickets.py rewrites
   sire/tickets/ticket-queue.md, a board for the Kanban plugin, after every ticket
   change. A ribbon button (and the command "Open the ticket board") brings
   an open board to the front or opens it in a new tab. The lock gives the
   board's Kanban view a class: CSS hides the edit controls and adds a
   banner, and capture-phase listeners stop the events that would start a
   drag, an edit or a menu before the Kanban plugin sees them. Clicks pass,
   so links on the cards open; search and lane collapse keep working.
   (Interface Tweaks keeps any Kanban board left-aligned and unhyphenated.)

   ## Files and checking a change

   Settings are read and written with loadData() / saveData(): the file
   data.json beside this one. The settings keys are the `key` fields of the
   GROUPS table.

   There is no node on this machine. `gjs main.js` parses the whole file
   before running it: a SyntaxError means broken code, while
   "ReferenceError: require is not defined" means the syntax is fine.
   The pure functions have gjs tests in the repository,
   obsidian-sire-tweaks/tests/ (not tracked there):
   tests/run_tests.sh [main.js] runs them, on this copy before an export.
   Every commit of the repository (the vault's .export/plugin_export.py
   makes them) raises the version in manifest.json, in "version" and at
   the end of "description", and starts its message with it (2026-12-02): the minor number when the commit adds or changes a feature
   (1.0.0 -> 1.1.0), only the patch number when it holds fixes alone
   (1.1.0 -> 1.1.1). */
const { Plugin, PluginSettingTab, Setting, MarkdownView, TFile, Notice, debounce, Modal, SearchComponent } = require("obsidian");

// ---- shared: code-fence (keep identical in obsidian-interface-tweaks, obsidian-md-minimap, obsidian-sire-tweaks; .verificare/plugin_shared_check.py) ----
const CODE_FENCE = /^\s*(```|~~~)/; // inside a code block, # and --- are code, not structure
// ---- end shared: code-fence ----

// ---- shared: hide (keep identical in obsidian-interface-tweaks, obsidian-sire-tweaks; .verificare/plugin_shared_check.py) ----
// CSS builder of a hide toggle: the rule that hides whatever the selector matches
const hide = (selector) => () => `${selector} { display: none !important; }`;
// ---- end shared: hide ----

// ---- shared: requirements (keep identical in obsidian-interface-tweaks, obsidian-sire-tweaks; .verificare/plugin_shared_check.py) ----
/* Requirements (2026-12-01): a tweak that needs something outside
   this plugin lists it in `requires`. The settings tab ends the tweak's
   title with them in brackets, each followed by a green check when present
   or a red x when not (TweaksSettingTab.markRequirements). A missing one
   grays the row out and locks its toggle. A requirement with `part` covers
   only that part of the tweak (e.g. docx files in the zoom button): it gets
   its mark but never locks the row. Each has the text shown in the title
   and isMet(app), checked each time the settings tab is drawn. */

// A community plugin, enabled. id = its manifest id (its folder), name = its manifest name
const communityPlugin = (id, name) => ({
  id,
  text: `the ${name} plugin`,
  isMet: (app) => app.plugins.enabledPlugins.has(id),
});
// ---- end shared: requirements ----

// ---- shared: styled-tooltips (keep identical in obsidian-interface-tweaks, obsidian-md-minimap, obsidian-sire-tweaks; .verificare/plugin_shared_check.py) ----
/* Tooltips with a layout (2026-12-02): the word count's counts
   (obsidian-interface-tweaks) and the settings' full explanations. A tooltip's text is plain (setText,
   1.15.1 app.js), so its lines cannot be styled by CSS alone. A tooltip
   created with STYLED_TOOLTIP_CLASS (setTooltip's classes option) is
   rebuilt as one element per line: left-aligned, a block title (a line
   ending in ":") bold in the accent colour, a check or an x at a line's
   end green or red, an empty line kept one line
   tall. Obsidian adds the tooltip to document.body, or sets new text in
   the one already shown; both are childList changes, which the observers
   see as a microtask, before the next paint. Same lines and font size, so
   the tooltip keeps the size Obsidian placed it by. Inline styles, so it
   needs no tweak's CSS to be on. Always on: only body's own children are
   watched (not its subtree, which would see every change in the app).
   Each plugin of the split runs its own copy: the first one to see a
   tooltip rebuilds it, and the others find no text left to rebuild
   (styleTooltip), so they work alone and together. */
const STYLED_TOOLTIP_CLASS = "interface-tweaks-styled-tooltip";

class StyledTooltips {
  constructor(plugin) {
    this.tooltipEl = null; // the styled tooltip being watched for new text
    this.bodyObserver = new MutationObserver((mutations) => this.onBodyChange(mutations));
    this.tooltipObserver = new MutationObserver(() => this.styleTooltip(this.tooltipEl));
    this.bodyObserver.observe(document.body, { childList: true });
    plugin.register(() => {
      this.bodyObserver.disconnect();
      this.tooltipObserver.disconnect();
    });
  }

  // A styled tooltip was added: style it and watch it for new text while it shows
  onBodyChange(mutations) {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof HTMLElement) || !node.classList.contains(STYLED_TOOLTIP_CLASS)) continue;
        this.tooltipObserver.disconnect();
        this.tooltipEl = node;
        this.styleTooltip(node);
        this.tooltipObserver.observe(node, { childList: true });
      }
    }
  }

  // Rebuild the text as lines (see above); the arrow element Obsidian adds stays last
  styleTooltip(tooltipEl) {
    if (!tooltipEl?.classList.contains(STYLED_TOOLTIP_CLASS)) return;
    const textNodes = [...tooltipEl.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE);
    if (textNodes.length === 0) return; // already rebuilt: this was our own change
    const text = textNodes.map((node) => node.textContent).join("");
    for (const node of textNodes) node.remove();
    tooltipEl.style.textAlign = "left";
    const arrowEl = tooltipEl.querySelector(".tooltip-arrow");
    for (const line of text.split("\n")) {
      // A no-break space keeps an empty line one line tall
      const lineEl = createDiv({ text: line === "" ? " " : line });
      // A requirement line ends in a check or an x (TweaksSettingTab.requirementLines): green or red
      const endMark = [MET_MARK, MISSING_MARK].find((mark) => line.endsWith(` ${mark}`));
      if (endMark) {
        lineEl.setText(line.slice(0, -endMark.length));
        const markEl = lineEl.createSpan({ text: endMark });
        markEl.style.color = endMark === MET_MARK ? "var(--text-success)" : "var(--text-error)";
      }
      if (line.endsWith(":")) {
        lineEl.style.fontWeight = "var(--font-bold)";
        lineEl.style.color = "var(--text-accent)";
      }
      tooltipEl.insertBefore(lineEl, arrowEl);
    }
  }
}
// ---- end shared: styled-tooltips ----

// ---- shared: settings-tab (keep identical in obsidian-interface-tweaks, obsidian-md-minimap, obsidian-sire-tweaks; .verificare/plugin_shared_check.py) ----
/* The settings framework, the same in each plugin of the split (2026-12-02, ticket #45): a tab row of groups, info buttons, the
   reset-all modal, requirement lines. Each plugin defines, outside this
   block, GROUPS (its settings), ITEMS and DEFAULTS (built from GROUPS)
   and RESET_ALL_TEXT (the warning in the reset-all modal); the tab reads
   plugin.settings, plugin.save() and plugin.manifest.name. */

/* GROUPS: every tweak, grouped as in the settings tab. The settings tab, the
   defaults and the <style> elements are all built from this table, so a new
   tweak is one new item there (plus its CSS builder or its code).

   An item:
   - key: its name in the settings (data.json);
   - name, desc: the texts of its row in the settings tab;
   - type: "dropdown" for a choice from `options` (value: label); without a
     type the item is an on/off toggle;
   - default: the dropdown's starting option; for a toggle, `false` starts it
     off (a toggle without `default` starts on);
   - css: a function (settings) => CSS text, in the page while the item is on;
   - sliders, texts: numbers and text fields shown under the toggle while it
     is on, each with its own key, name and default (a slider also unit, min,
     max, step; a text field also desc). */

const MET_MARK = "✓"; // check mark
const MISSING_MARK = "✗"; // ballot x

// Key of the per-note flags in data.json (NoteFlags): not settings, so Reset all keeps them
const NOTE_STATE_KEY = "noteState";

// The sliders, text fields and dropdowns shown under an item's toggle
const subSettings = (item) => [...(item.sliders || []), ...(item.texts || []), ...(item.dropdowns || [])];

const SUB_SETTING_INDENT = "2em"; // sliders, text fields and dropdowns sit indented under their toggle
const SUB_SETTING_BAR = "3px solid var(--interactive-accent)"; // left edge that ties a sub-setting to its toggle
const TEXT_INPUT_WIDTH = "22em";
const RESET_ICON = "lucide-rotate-ccw";
const MISSING_PLUGIN_OPACITY = "0.5"; // a row with a missing requirement

const TAB_GAP = "6px"; // space between the tab buttons
const TAB_BAR_MARGIN = "12px"; // space under the search bar and under the tab bar
const ACTIVE_TAB_CLASS = "mod-cta"; // Obsidian's accent button (1.15.1 app.css)
const INFO_ICON = "info"; // the button whose tooltip holds a setting's full explanation (Lucide, in Obsidian 1.15.1)
const INFO_TOOLTIP_DELAY_MS = 500; // hover time before that tooltip shows (2026-12-02)
const WIDE_TOOLTIP_CLASS = "mod-wide"; // Obsidian's wider tooltip, 400 px (1.15.1 app.css: .tooltip.mod-wide)
const WARNING_BUTTON_CLASS = "mod-warning"; // Obsidian's red button (1.15.1 app.css: button.mod-warning)
const SLIDER_SAVE_DELAY_MS = 300; // a dragged slider is saved once it rests this long (saveSliderSoon)

/* The confirmation asked after a click on "Reset all settings" (2026-12-01: a red button, checked after the press). An Obsidian Modal, not
   window.confirm(), so it looks like the rest of the app. onConfirm runs only
   on the red button; Cancel, Esc or a click outside close it with no change. */
class ResetAllModal extends Modal {
  // pluginName: shown in the title (the plugin's manifest name)
  constructor(app, pluginName, onConfirm) {
    super(app);
    this.pluginName = pluginName;
    this.onConfirm = onConfirm;
  }

  onOpen() {
    this.titleEl.setText(`Reset all ${this.pluginName} settings?`);
    this.contentEl.createEl("p", { text: RESET_ALL_TEXT }); // each plugin's own warning
    const buttons = this.contentEl.createDiv({ cls: "modal-button-container" }); // Obsidian's modal button row
    buttons.createEl("button", { text: "Cancel" }).addEventListener("click", () => this.close());
    const confirmButton = buttons.createEl("button", { text: "Reset all", cls: WARNING_BUTTON_CLASS });
    confirmButton.addEventListener("click", async () => {
      this.close();
      await this.onConfirm();
    });
  }

  onClose() {
    this.contentEl.empty();
  }
}

/* A setting's explanation as text: GROUPS gives it as an array of lines
   (what it does, then titled blocks, "" between blocks); "" for none */
const descText = (desc) => (Array.isArray(desc) ? desc.join("\n") : desc || "");

// Whether a search finds this item: its group, name, description or a sub-setting's name
function itemMatches(group, item, query) {
  const texts = [group.name, item.name, item.short || "", descText(item.desc), ...subSettings(item).map((sub) => sub.name)];
  return texts.some((text) => text.toLowerCase().includes(query));
}

/* The plugin's tab in Settings, drawn from GROUPS (2026-11-22:
   one tab per group, so each page stays short). At the top, always shown
   (2026-12-01): a search field over every group and a red "Reset all
   settings" button. Under it the body (bodyEl): with an empty search, a bar
   with one button per group, then the open group's items; with a search, the
   matching items of every group under their group's heading. A row per item,
   and under an item that is on, a row per dropdown, text field and slider,
   each with a reset button. The open tab and the search text are remembered
   while Obsidian runs (activeGroup, query), not saved. Typing redraws only
   the body, so the search field keeps the focus. 2026-12-02: the
   tabs stand in one row (addTabBar); every row
   shows a one-line summary, and its info button the full explanation on
   hover (describeRow). */
class TweaksSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.activeGroup = 0; // index in GROUPS of the open tab
    this.query = ""; // text in the search field
    this.bodyEl = null; // everything under the top bar, redrawn by drawBody()
    this.itemsEl = null; // where the setting rows go (the body)
    this.sliderSaveTimer = null; // pending save of a dragged slider (saveSliderSoon)
  }

  /* Obsidian calls hide() when the tab is left, the Settings window closes
     or the tab is removed (1.15.1 app.js: closeActiveTab and openTab call
     tab.hide()): a slider save still waiting is done now, never lost */
  hide() {
    this.flushSliderSave();
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    this.addTopBar();
    this.bodyEl = containerEl.createDiv();
    this.drawBody();
  }

  // Search field and reset button: built once per display(), never by drawBody()
  addTopBar() {
    const bar = this.containerEl.createDiv();
    bar.style.display = "flex";
    bar.style.alignItems = "center";
    bar.style.gap = TAB_GAP;
    bar.style.marginBottom = TAB_BAR_MARGIN;

    const search = new SearchComponent(bar)
      .setPlaceholder("Search all settings")
      .setValue(this.query)
      .onChange((value) => {
        this.query = value;
        this.drawBody();
      });
    search.containerEl.style.flexGrow = "1"; // the field takes the width the button leaves

    const resetButton = bar.createEl("button", { text: "Reset all settings", cls: WARNING_BUTTON_CLASS });
    resetButton.addEventListener("click", () => new ResetAllModal(this.app, this.plugin.manifest.name, () => this.resetAll()).open());
  }

  // With a search: the matches of every group. Without: the tab bar, then the open group's settings
  drawBody() {
    this.bodyEl.empty();
    this.itemsEl = this.bodyEl;
    const query = this.query.trim().toLowerCase();
    if (query) {
      this.drawSearchResults(query);
      return;
    }
    this.addTabBar();
    for (const item of GROUPS[this.activeGroup].items) this.addItem(item);
  }

  // Matching items of every group, each group under its own heading
  drawSearchResults(query) {
    let found = 0;
    for (const group of GROUPS) {
      const items = group.items.filter((item) => itemMatches(group, item, query));
      if (items.length === 0) continue;
      found += items.length;
      new Setting(this.itemsEl).setName(group.name).setHeading();
      for (const item of items) this.addItem(item);
    }
    if (found === 0) this.itemsEl.createEl("p", { text: `No setting matches "${this.query.trim()}".` });
  }

  addItem(item) {
    this.addMainRow(item);
    // Sub-settings only while the toggle is on, indented under it
    if (!this.plugin.settings[item.key]) return;
    for (const dropdown of item.dropdowns || []) this.addDropdownRow(dropdown);
    for (const textField of item.texts || []) this.addTextRow(textField);
    for (const slider of item.sliders || []) this.addSliderRow(slider);
  }

  /* Every key back to DEFAULTS. The settings object is changed in place, not
     replaced, so any code that read plugin.settings earlier sees the new values. */
  async resetAll() {
    const settings = this.plugin.settings;
    const noteState = settings[NOTE_STATE_KEY]; // per-note flags are not settings (NoteFlags): kept
    for (const key of Object.keys(settings)) delete settings[key];
    Object.assign(settings, DEFAULTS);
    if (noteState) settings[NOTE_STATE_KEY] = noteState;
    await this.plugin.save();
    this.display();
    new Notice(`${this.plugin.manifest.name}: all settings reset to their defaults.`);
  }

  /* One button per group, in one row, in GROUPS order (2026-12-02);
     the open one is highlighted, a click opens another. A narrow
     window wraps the buttons instead of overflowing. */
  addTabBar() {
    const bar = this.bodyEl.createDiv();
    bar.style.display = "flex";
    bar.style.flexWrap = "wrap";
    bar.style.alignItems = "center";
    bar.style.gap = TAB_GAP;
    bar.style.marginBottom = TAB_BAR_MARGIN;
    GROUPS.forEach((group, index) => {
      const button = bar.createEl("button", { text: group.name });
      if (index === this.activeGroup) button.addClass(ACTIVE_TAB_CLASS);
      button.addEventListener("click", () => {
        this.activeGroup = index;
        this.display();
      });
    });
  }

  async setAndSave(key, value) {
    this.plugin.settings[key] = value;
    await this.plugin.save();
  }

  // The item's own row: a dropdown, or else a toggle, with its explanation (describeRow)
  addMainRow(item) {
    const row = new Setting(this.itemsEl).setName(item.name);
    this.describeRow(row, item.short, [...(item.desc || []), ...this.requirementLines(item)]);
    if (item.type === "dropdown") {
      row.addDropdown((dropdown) =>
        dropdown
          .addOptions(item.options)
          .setValue(this.plugin.settings[item.key])
          .onChange((value) => this.setAndSave(item.key, value))
      );
    } else {
      row.addToggle((toggle) =>
        toggle.setValue(this.plugin.settings[item.key]).onChange(async (value) => {
          await this.setAndSave(item.key, value);
          if (subSettings(item).length > 0) this.display(); // show or hide its sub-settings
        })
      );
    }
    this.markRequirements(row, item);
  }

  /* The requirements of a tweak (see `requires` above GROUPS) as tooltip
     lines, after its explanation (2026-12-02: moved from the title
     into the info button): a "Requires:" block and an "Optional:" block
     ("docx with X", for a `part`), each line ending in a check or an x,
     which StyledTooltips colours green or red. Checked each time the tab
     is drawn, so reopening the tab is enough. */
  requirementLines(item) {
    if (!item.requires) return [];
    const mark = (requirement) => (requirement.isMet(this.app) ? MET_MARK : MISSING_MARK);
    const required = item.requires.filter((requirement) => !requirement.part);
    const optional = item.requires.filter((requirement) => requirement.part);
    const lines = [];
    if (required.length > 0) {
      lines.push("", "Requires:", ...required.map((requirement) => `${requirement.text} ${mark(requirement)}`));
    }
    if (optional.length > 0) {
      lines.push(
        "",
        "Optional:",
        ...optional.map((requirement) => `${requirement.part} with ${requirement.text} ${mark(requirement)}`)
      );
    }
    return lines;
  }

  /* A missing requirement that is not a `part` dims the row and locks its
     toggle (2026-12-01); the saved value is kept, so the tweak works
     again once the requirement is back. Obsidian's CSS gives a disabled
     setting row no look of its own, hence the opacity. */
  markRequirements(row, item) {
    const missing = (item.requires || []).some((requirement) => !requirement.part && !requirement.isMet(this.app));
    if (!missing) return;
    row.settingEl.style.opacity = MISSING_PLUGIN_OPACITY;
    row.setDisabled(true); // Setting.setDisabled also disables the toggle or dropdown
  }

  /* A sub-setting row (dropdown, text field, slider) under its toggle.
     2026-12-01: the indent alone did not show they belong to the
     toggle, because the theme draws each row as its own card. So the whole
     card moves right (margin, not padding) and gets an accent bar on its
     left edge. */
  markSubRow(row) {
    row.settingEl.style.marginInlineStart = SUB_SETTING_INDENT;
    row.settingEl.style.borderInlineStart = SUB_SETTING_BAR;
  }

  /* A row's explanation (2026-12-02: a clean page): one line, the
     summary (short) or else the explanation's first line, cut with "..."
     if the window is narrow; and an info button whose tooltip, after
     INFO_TOOLTIP_DELAY_MS, holds the full explanation (setTooltip's delay
     option, 1.15.1 app.js), laid out by StyledTooltips in Obsidian's wide
     tooltip (mod-wide, 1.15.1 app.css). While searching, the full text
     shows in the row instead, since the match may be in it. Added before
     the row's control, so the button sits left of it. desc: the item's
     explanation, an array of lines (see GROUPS). */
  describeRow(row, short, desc) {
    const full = descText(desc);
    if (!full) return;
    if (this.query.trim()) {
      row.setDesc(full);
      row.descEl.style.whiteSpace = "pre-line"; // keep its line breaks
      return;
    }
    const oneLine = short ?? full.split("\n")[0];
    row.setDesc(oneLine);
    // Nothing more to say (2026-12-02): no info button, and the line may wrap, since nothing else shows the rest
    if (full === oneLine) return;
    const descStyle = row.descEl.style;
    descStyle.whiteSpace = "nowrap";
    descStyle.overflow = "hidden";
    descStyle.textOverflow = "ellipsis";
    row.infoEl.style.minWidth = "0"; // lets the text column shrink below its one-line width, so the "..." shows
    row.addExtraButton((button) =>
      button.setIcon(INFO_ICON).setTooltip(full, {
        delay: INFO_TOOLTIP_DELAY_MS,
        classes: [STYLED_TOOLTIP_CLASS, WIDE_TOOLTIP_CLASS],
      })
    );
  }

  /* A slider's or dropdown's row: "Default: ..." on its line and, when the
     sub-setting has an explanation (desc, lines like an item's), the info
     button with it (2026-12-02) */
  describeSubRow(row, subSetting, defaultText) {
    const line = `Default: ${defaultText}`;
    if (subSetting.desc) {
      this.describeRow(row, line, subSetting.desc);
    } else {
      row.setDesc(line);
    }
  }

  addTextRow(textField) {
    const row = new Setting(this.itemsEl).setName(textField.name);
    this.markSubRow(row);
    this.describeRow(row, textField.short, textField.desc);
    row.addText((text) => {
      text
        .setValue(this.plugin.settings[textField.key])
        .onChange((value) => this.setAndSave(textField.key, value));
      text.inputEl.style.width = TEXT_INPUT_WIDTH;
    });
    this.addResetButton(row, textField);
  }

  // A choice between a few options, under its toggle (e.g. the PDF viewport marker's style)
  addDropdownRow(dropdown) {
    const row = new Setting(this.itemsEl).setName(dropdown.name);
    this.markSubRow(row);
    this.describeSubRow(row, dropdown, dropdown.options[dropdown.default]);
    row.addDropdown((control) =>
      control
        .addOptions(dropdown.options)
        .setValue(this.plugin.settings[dropdown.key])
        .onChange((value) => this.setAndSave(dropdown.key, value))
    );
    this.addResetButton(row, dropdown);
  }

  addSliderRow(slider) {
    // The row's name shows the current value, so it is rebuilt on every change
    const label = () => `${slider.name}: ${this.plugin.settings[slider.key]} ${slider.unit}`;
    const row = new Setting(this.itemsEl).setName(label());
    this.markSubRow(row);
    this.describeSubRow(row, slider, `${slider.default} ${slider.unit}`);
    row.addSlider((control) =>
      control
        .setLimits(slider.min, slider.max, slider.step)
        .setValue(this.plugin.settings[slider.key])
        .setInstant(true)
        .setDynamicTooltip()
        .onChange((value) => {
          this.plugin.settings[slider.key] = value;
          row.setName(label());
          this.plugin.applyCss(); // the look follows the slider at once
          this.saveSliderSoon();
        })
    );
    this.addResetButton(row, slider);
  }

  /* setInstant(true) fires onChange on every step of a drag. Writing
     data.json and rerunning the full apply() each time is wasted work, so
     they wait until the slider rests for SLIDER_SAVE_DELAY_MS. */
  saveSliderSoon() {
    window.clearTimeout(this.sliderSaveTimer);
    this.sliderSaveTimer = window.setTimeout(() => this.flushSliderSave(), SLIDER_SAVE_DELAY_MS);
  }

  // The waiting slider save, if any, done now
  flushSliderSave() {
    if (this.sliderSaveTimer === null) return;
    window.clearTimeout(this.sliderSaveTimer);
    this.sliderSaveTimer = null;
    this.plugin.save();
  }

  // A button that puts a slider, a text field or a dropdown back to its default
  addResetButton(row, subSetting) {
    row.addExtraButton((button) =>
      button
        .setIcon(RESET_ICON)
        .setTooltip("Reset to default")
        .onClick(async () => {
          await this.setAndSave(subSetting.key, subSetting.default);
          this.display();
        })
    );
  }
}
// ---- end shared: settings-tab ----

const KEEP_ALL = 1e7; // px: larger than any note, so nothing is detached
const SIDE_FIGURE = /\|(left|right)\]\]/; // the end of ![[fig|left]] or ![[fig|right]] in a note's text

/* Figure beside the text, as in the handwritten notes (2026-11-04). Reading
   view only: in editing view figures stay full width (the caption is a
   separate line there and cannot float with its figure).
   In a note: ![[fig.svg|left]] or ![[fig.svg|right]], caption on the next line.

   Reading view wraps every block in its own div inside
   .markdown-preview-section. The figure's div stays in flow at height 0 and
   clears the earlier figures, so the figure and the text after it start at
   the same height (the text sits beside its own drawing, not beside the
   previous one); the paragraph inside floats, and the next blocks wrap.
   Inside a callout, float the paragraph holding the figure. */
const CSS_SIDE_FIGURES = (settings) => `
.markdown-preview-section > div:not(:has(.callout)):has(.internal-embed[alt="left"]),
.markdown-preview-section > div:not(:has(.callout)):has(.internal-embed[alt="right"]) {
  clear: both;
  height: 0;
  margin: 0;
  padding: 0;
}

.markdown-preview-section > div:not(:has(.callout)):has(.internal-embed[alt="left"]) > p,
.markdown-preview-view .callout-content > p:has(.internal-embed[alt="left"]) {
  float: left;
  clear: left;
  width: ${settings.figWidth}%;
  margin: 0.2em ${settings.figGap}em 0.8em 0;
}

.markdown-preview-section > div:not(:has(.callout)):has(.internal-embed[alt="right"]) > p,
.markdown-preview-view .callout-content > p:has(.internal-embed[alt="right"]) {
  float: right;
  clear: right;
  width: ${settings.figWidth}%;
  margin: 0.2em 0 0.8em ${settings.figGap}em;
}

.markdown-preview-section > div:not(:has(.callout)):has(.internal-embed[alt="left"]) img,
.markdown-preview-section > div:not(:has(.callout)):has(.internal-embed[alt="right"]) img,
.markdown-preview-view .callout-content > p:has(.internal-embed[alt="left"]) img,
.markdown-preview-view .callout-content > p:has(.internal-embed[alt="right"]) img {
  width: 100%;
}

/* Every other block is its own formatting context: beside a figure it
   narrows to the free width, and a block that cannot fit there (a wide
   formula) moves below the figure instead of running over it. */
.markdown-preview-section > div[class*="el-"]:not(:has(.internal-embed[alt="left"])):not(:has(.internal-embed[alt="right"])),
.markdown-preview-view .callout-content > :not(p:has(.internal-embed[alt])) {
  display: flow-root;
  min-width: min-content;
}

/* A callout holds its own floated figure. */
.markdown-preview-view .callout-content {
  display: flow-root;
}

/* Blocks that must start below the figure. */
.markdown-preview-section > div:has(> h1, > h2, > h3, > h4, > hr, > .callout) {
  clear: both;
}
`;

/* MOC notes (tag moc) stay left-aligned (2026-11-07): their lines are short
   link entries, and justifying them only stretches the gaps. They are not
   broken at hyphens either: Interface Tweaks' hyphenation puts soft hyphens
   in them as in any note, and hyphens: none keeps a line from breaking at
   one (MDN, CSS hyphens: "Words are not broken at line breaks, even if
   characters inside the words suggest line break points"). Until the
   split (2026-12-02) the hyphenator skipped MOC notes in code. */
const CSS_MOC_LEFT = () => `
.moc-note .markdown-preview-view p,
.moc-note .markdown-preview-view li {
  text-align: start;
  hyphens: none;
}
`;

// A path as a CSS string value: a backslash or a double quote would end it early
const cssString = (text) => '"' + text.replace(/[\\"]/g, "\\$&") + '"';

/* Done marks (2026-11-22): a green check before the name of every done
   note in the file explorer, selected by its row's data-path (see the
   header). Empty text when no note is done. */
const CSS_DONE_MARKS = (paths) => {
  if (paths.length === 0) return "";
  const selectors = paths.map(
    (path) => `.nav-file-title[data-path=${cssString(path)}] .nav-file-title-content::before`
  );
  return `
${selectors.join(",\n")} {
  content: "✓";
  color: var(--color-green);
  font-weight: 600;
  margin-inline-end: 0.35em;
}
`;
};

/* Exercise counts (2026-11-22): "[checked/total] " before the name of every
   exercise note that is not done, selected by data-path like the done marks.
   One rule per note, because each has its own text. white-space: pre keeps
   the space after the bracket, which would otherwise collapse. */
const CSS_EXERCISE_COUNTS = (counts) =>
  counts
    .map(
      ({ path, label }) => `
.nav-file-title[data-path=${cssString(path)}] .nav-file-title-content::before {
  content: "${label} ";
  white-space: pre;
  color: var(--text-muted);
}
`
    )
    .join("");

/* Exercise checks (2026-11-22): the circle before an exercise number, green
   with a check once done, and the dimmed done exercise (see the header). */
const CSS_EXERCISE_CHECKS = () => `
.interface-tweaks-ex-check {
  display: inline-block;
  box-sizing: border-box;
  width: 1.1em;
  height: 1.1em;
  margin-inline-end: 0.4em;
  border: 1.5px solid var(--text-faint);
  border-radius: 50%;
  vertical-align: -0.15em;
  font-size: 0.95em;
  line-height: 0.95em;
  text-align: center;
  cursor: pointer;
}

.interface-tweaks-ex-check:hover {
  border-color: var(--color-green);
}

.interface-tweaks-ex-done .interface-tweaks-ex-check {
  border-color: var(--color-green);
  color: var(--color-green);
}

.interface-tweaks-ex-done .interface-tweaks-ex-check::before {
  content: "✓";
}

.interface-tweaks-ex-done {
  opacity: 0.45;
  transition: opacity 0.2s;
}
`;

/* Read-only ticket board: hide the Kanban plugin's edit controls (card menu,
   add-a-card, lane menu, drag grip; class names from obsidian-kanban 2.0.51
   main.js, prefix kanban-plugin__) and say where tickets are changed. Only
   the board carries BOARD_LOCK_CLASS, so other Kanban boards keep them. */
const CSS_BOARD_LOCK = () => `
.${BOARD_LOCK_CLASS} .kanban-plugin__item-postfix-button-wrapper,
.${BOARD_LOCK_CLASS} .kanban-plugin__item-button-wrapper,
.${BOARD_LOCK_CLASS} .kanban-plugin__new-item-button,
.${BOARD_LOCK_CLASS} .kanban-plugin__lane-settings-button-wrapper,
.${BOARD_LOCK_CLASS} .kanban-plugin__lane-grip {
  display: none !important;
}
.${BOARD_LOCK_CLASS} .kanban-plugin__item {
  cursor: default !important;
}
/* The ticket board has only two lanes: they share the full width instead of
   the plugin's fixed --lane-width inside a fit-content row (styles.css) */
.${BOARD_LOCK_CLASS} .kanban-plugin__board > div {
  width: 100% !important;
}
/* After the lanes sits an empty drop target for a new lane, with
   flex-grow: 1; it took a third of the width, and nothing is dropped here */
.${BOARD_LOCK_CLASS} .kanban-plugin__lane-placeholder {
  display: none !important;
}
.${BOARD_LOCK_CLASS} .kanban-plugin__lane-wrapper:not(.collapse-horizontal) {
  flex: 1 1 0 !important;
  width: auto !important;
  min-width: 0;
}
/* The banner adds a line above a board that is 100% high, so the view
   overflowed and showed a scroll bar. As a column, the board takes only the
   height left under the banner; each lane still scrolls its own cards. */
.${BOARD_LOCK_CLASS} .view-content {
  display: flex;
  flex-direction: column;
  overflow: hidden !important;
}
.${BOARD_LOCK_CLASS} .view-content > * {
  flex: 1 1 auto;
  min-height: 0;
}
.${BOARD_LOCK_CLASS} .view-content::before {
  content: "Read-only view, rewritten by .verificare/tickets.py. Change tickets in the terminal.";
  display: block;
  padding: 4px 12px;
  font-size: var(--font-ui-smaller);
  color: var(--text-muted);
}
`;

/* Compact Kanban lane headers (2026-11-27): the lane title is rendered as
   Markdown, so its text sits in a <p> with a paragraph's margins above and
   below, which made the header several lines tall. Class names from
   obsidian-kanban 2.0.51 (main.js, styles.css: header padding 8px). */
const CSS_KANBAN_COMPACT_HEADER = () => `
.kanban-plugin__lane-header-wrapper {
  padding-block: 8px !important;
}
.kanban-plugin__lane-title :is(p, .markdown-preview-view, .markdown-rendered) {
  margin: 0 !important;
  padding: 0 !important;
}
`;

// A file in the vault, path from the vault root
const vaultFile = (path) => ({
  text: path,
  isMet: (app) => app.vault.getAbstractFileByPath(path) instanceof TFile,
});

const BOARD_PATH = "sire/tickets/ticket-queue.md"; // written by .verificare/tickets.py (its BOARD_FILE)

const KANBAN_PLUGIN = communityPlugin("obsidian-kanban", "Kanban");
const TICKET_BOARD_FILE = vaultFile(BOARD_PATH);

const GROUPS = [
  {
    name: "Figures and MOCs",
    items: [
      {
        key: "sideFigures",
        name: "Side figures",
        desc: [
          "![[fig|left]] and ![[fig|right]] float the figure beside the text.",
        ],
        css: CSS_SIDE_FIGURES,
        sliders: [
          { key: "figWidth", name: "Figure width", unit: "%", min: 25, max: 65, step: 1, default: 45 },
          { key: "figGap", name: "Gap between figure and text", unit: "em", min: 0.4, max: 3, step: 0.1, default: 1.4 },
        ],
      },
      {
        key: "sideFiguresFullRender",
        name: "Keep notes with side figures fully rendered",
        desc: [
          "Notes with side figures stay rendered in full, so scrolling does not jump.",
          "",
          "Needs notes with side figures.",
        ],
      },
      {
        key: "mocLeftAlign",
        name: "Left-align MOC notes",
        desc: [
          "Notes tagged moc stay left-aligned and unhyphenated.",
          "",
          "Tag the MOC notes with moc in their frontmatter tags.",
        ],
        css: CSS_MOC_LEFT,
      },
      {
        // CSS only: the folders stay on disk, so image embeds and links keep working (2026-12-01).
        // data-path is the folder's vault path: "img" at the root, "<parent>/img" anywhere below.
        key: "hideImgFolders",
        name: "Hide img folders",
        short: "Every img folder hidden from the file explorer.",
        desc: [
          "Hides every folder named img, at any depth, from the file explorer.",
          "The images inside still show in notes.",
          "",
          "Keep the images in folders named img; other folder names stay visible.",
        ],
        css: hide(
          '.nav-folder:has(> .nav-folder-title[data-path="img"]), .nav-folder:has(> .nav-folder-title[data-path$="/img"])'
        ),
      },
    ],
  },
  {
    name: "Progress",
    items: [
      {
        key: "doneMarks",
        name: "Done marks",
        short: "A green check before done notes in the file explorer.",
        desc: [
          "A green check before notes with done: true in the file explorer.",
          "",
          "How to use:",
          "Set it from the right-click menu or the command Toggle done.",
        ],
      },
      {
        key: "exerciseChecks",
        name: "Exercise checks",
        short: "A check to click before each exercise in exercise notes.",
        desc: [
          "In exercise notes, in Reading view: a circle before each **N.** exercise.",
          "Click it to check and dim the exercise. All checked marks the note done.",
          "",
          "Put the exercise notes in a folder named exercitii or exercises (at any depth).",
          "Start each exercise with a **N.** line, N its number.",
          "The checks are saved as done_ex in the note's frontmatter.",
        ],
        css: CSS_EXERCISE_CHECKS,
      },
      {
        key: "exerciseCounts",
        name: "Exercise counts",
        short: "[checked/total] before each exercise note in the file explorer.",
        desc: [
          "In the file explorer, [checked/total] before each exercise note.",
          "Once all are checked, the count gives way to the done check.",
          "",
          "Needs the exercise notes described under Exercise checks.",
        ],
      },
    ],
  },
  {
    name: "Tickets",
    items: [
      {
        key: "ticketBoardButton",
        name: "Ticket board button",
        short: "A ribbon button that opens the ticket board.",
        desc: [
          "A board icon in the left ribbon that opens the ticket queue's Kanban board (sire/tickets/ticket-queue.md).",
          "",
          "Needs the Kanban plugin and a board at sire/tickets/ticket-queue.md; the path is fixed in the plugin (BOARD_PATH).",
        ],
        requires: [KANBAN_PLUGIN, TICKET_BOARD_FILE],
      },
      {
        key: "ticketBoardLock",
        name: "Read-only ticket board",
        short: "No edits on the ticket board, which tickets.py rewrites.",
        desc: [
          "Blocks dragging and editing the cards of the ticket board, and hides the edit buttons.",
          "Its two lanes also share the full width.",
          "",
          "Why:",
          "tickets.py rewrites the board after every change, so a change made here would be lost. Tickets change only in the terminal.",
          "",
          "Needs the same board file; meant for a board a script rewrites.",
        ],
        requires: [KANBAN_PLUGIN, TICKET_BOARD_FILE],
        css: CSS_BOARD_LOCK,
      },
      {
        key: "kanbanCompactHeader",
        name: "Compact Kanban lane headers",
        short: "Kanban lane titles on one line.",
        desc: [
          "The lane titles (Open, Blocked) take one line instead of several, on every Kanban board.",
          "",
          "Works on any Kanban board; only the Kanban plugin is needed.",
        ],
        requires: [KANBAN_PLUGIN],
        css: CSS_KANBAN_COMPACT_HEADER,
      },
    ],
  },
];

const ITEMS = GROUPS.flatMap((group) => group.items);

/* Default value of every settings key: a dropdown starts on its `default`
   option, a toggle is on unless its item says `default: false`, a slider,
   a text field or a dropdown under a toggle has its own `default`. */
const DEFAULTS = Object.fromEntries([
  ...ITEMS.map((item) => [item.key, item.type === "dropdown" ? item.default : item.default !== false]),
  ...ITEMS.flatMap((item) => subSettings(item).map((sub) => [sub.key, sub.default])),
]);

const STYLE_ID_PREFIX = "obsidian-sire-tweaks-"; // id of a tweak's <style> = prefix + its key
const BOARD_VIEW_TYPE = "kanban"; // the Kanban plugin's view type (main.js getViewType)
const BOARD_ICON = "square-kanban"; // a Lucide icon Obsidian 1.15.1 ships (the Kanban plugin's own lucide-trello is not in it)
const BOARD_LOCK_CLASS = "interface-tweaks-locked-board"; // on the board view while locked
/* Events that start a drag, an edit or a menu on a Kanban board. They are
   stopped in the capture phase, before the plugin's own handlers see them;
   click is left alone, so links on the cards still open. */
const BOARD_BLOCKED_EVENTS = ["pointerdown", "mousedown", "touchstart", "dragstart", "drop", "dblclick", "contextmenu", "keydown", "paste"];
// Controls that only change the view, never the file: they keep working
const BOARD_ALLOWED = ".kanban-plugin__search-wrapper, .kanban-plugin__lane-collapse";
const RERENDER_DELAY_MS = 400; // the exercise checks toggle clicked in a row re-renders once
const MOC_TAG = "moc";
const MOC_CLASS = "moc-note"; // the class CSS_MOC_LEFT selects
const DONE_KEY = "done"; // the frontmatter property that marks a note as done
const EXPLORER_DELAY_MS = 200; // a rename or a batch of edits fires many events: rebuild once
const MOC_KEY = "moc"; // mocs.md: this frontmatter key stays last

const EX_KEY = "done_ex"; // frontmatter list of the checked exercise numbers
const EX_FOLDERS = ["exercitii", "exercises"]; // exercise checks only in notes inside these
const EX_START = /^\*\*(\d+)\.\*\*/; // the line that starts exercise N
const EX_END = /^(#{1,6}\s|-{3,}\s*$)/; // a heading or a --- rule ends the exercise above it
const EX_ATTR = "data-interface-tweaks-ex"; // on a rendered section: the exercise it belongs to
const EX_CHECK_CLASS = "interface-tweaks-ex-check";
const EX_DONE_CLASS = "interface-tweaks-ex-done";

// The warning in the reset-all modal (ResetAllModal, settings-tab block)
const RESET_ALL_TEXT =
  "Every toggle and slider goes back to its default. This cannot be undone.";

/* mocs.md wants `moc` last in the frontmatter, but a key added by
   processFrontMatter goes after it: take moc out and put it back at the end. */
function keepMocLast(frontmatter) {
  if (!(MOC_KEY in frontmatter)) return;
  const moc = frontmatter[MOC_KEY];
  delete frontmatter[MOC_KEY];
  frontmatter[MOC_KEY] = moc;
}

/* Read a note's exercises (see the header: Exercise checks).
   owners: for each line, the number of the exercise it belongs to, or null;
   numbers: the exercise numbers, in the order their **N.** lines appear. */
function scanExercises(text) {
  const owners = [];
  const numbers = [];
  let current = null;
  let inCode = false;
  for (const line of text.split("\n")) {
    if (CODE_FENCE.test(line)) {
      inCode = !inCode;
    } else if (!inCode) {
      const start = line.match(EX_START);
      if (start) {
        current = Number(start[1]);
        numbers.push(current);
      } else if (EX_END.test(line)) {
        current = null;
      }
    }
    owners.push(current);
  }
  return { owners, numbers };
}

/* Flip exercise `number` in a frontmatter object, in place:
   - done_ex gains or loses it, stays sorted, and is deleted when empty, so an
     untouched note carries no empty list;
   - done is true when every exercise of the note (allNumbers) is checked,
     and deleted otherwise;
   - moc stays the last key. */
function setExerciseChecked(frontmatter, number, allNumbers) {
  const checked = new Set(toNumbers(frontmatter[EX_KEY]));
  if (checked.has(number)) {
    checked.delete(number);
  } else {
    checked.add(number);
  }

  if (checked.size > 0) {
    frontmatter[EX_KEY] = [...checked].sort((a, b) => a - b);
  } else {
    delete frontmatter[EX_KEY];
  }

  const allChecked = allNumbers.length > 0 && allNumbers.every((n) => checked.has(n));
  if (allChecked) {
    frontmatter[DONE_KEY] = true;
  } else {
    delete frontmatter[DONE_KEY];
  }
  keepMocLast(frontmatter);
}

// True for a note inside a folder named like one of EX_FOLDERS, at any depth
function isInExerciseFolder(path) {
  if (!path || !path.endsWith(".md")) return false;
  const folders = path.split("/").slice(0, -1);
  return folders.some((folder) => EX_FOLDERS.includes(folder));
}

// The checked exercise numbers in a frontmatter value (a YAML list, or one number)
function toNumbers(value) {
  if (value === undefined || value === null) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map(Number).filter(Number.isInteger);
}

/* The side figures tweak needs two internal fields of the Reading view
   renderer. If an Obsidian update renames them, the renderer is left alone. */
function isPatchable(renderer) {
  return typeof renderer.renderExtraMinPx === "number" && typeof renderer.set === "function";
}

module.exports = class SireTweaks extends Plugin {
  // Start: load the settings, then set up every tweak
  async onload() {
    const data = (await this.loadData()) || {};
    this.settings = Object.assign({}, DEFAULTS, data);
    this.patchedRenderers = new Set(); // renderers changed by patchRenderer()
    this.styleEls = new Map(); // key -> <style>, only for tweaks that are on

    this.applyCss();
    this.registerEvent(
      this.app.workspace.on("layout-change", () => {
        this.patchAll();
        this.markMocAll();
      })
    );
    this.registerEvent(this.app.workspace.on("file-open", () => this.markMocAll()));
    this.registerEvent(this.app.metadataCache.on("changed", () => this.markMocAll()));
    this.setUpExplorerMarks();
    this.setUpExerciseChecks();
    this.setUpTicketBoard();
    this.addSettingTab(new TweaksSettingTab(this.app, this));
    this.styledTooltips = new StyledTooltips(this); // the settings' info tooltips use it
    /* Last, after every setup above: enabled while Obsidian runs, the layout
       is already ready and onLayoutReady calls back at once, so apply()
       must find the exercise counts in place (2026-12-02: turning
       the plugin on crashed with "exerciseNumbersByPath is not iterable") */
    this.app.workspace.onLayoutReady(() => this.apply());
  }

  // ---- shared: plugin-settings (keep identical in obsidian-interface-tweaks, obsidian-md-minimap, obsidian-sire-tweaks; .verificare/plugin_shared_check.py) ----
  // Add, refresh or remove the <style> element of every tweak that has CSS
  applyCss() {
    for (const item of ITEMS) {
      if (!item.css) continue;
      let styleEl = this.styleEls.get(item.key);
      if (this.settings[item.key]) {
        if (!styleEl) {
          styleEl = document.createElement("style");
          styleEl.id = STYLE_ID_PREFIX + item.key;
          document.head.appendChild(styleEl);
          this.styleEls.set(item.key, styleEl);
        }
        styleEl.textContent = item.css(this.settings); // rebuilt every time, so slider values apply at once
      } else if (styleEl) {
        styleEl.remove();
        this.styleEls.delete(item.key);
      }
    }
  }

  async save() {
    await this.saveData(this.settings);
    this.apply();
  }
  // ---- end shared: plugin-settings ----

  // Bring every tweak in line with the current settings
  apply() {
    this.applyCss();
    if (this.settings.sideFiguresFullRender) {
      this.patchAll();
    } else {
      this.unpatchAll();
    }
    this.markMocAll();
    this.updateExplorerMarks();
    this.updateBoardButton();
    this.markBoardAll();
    if (!!this.settings.exerciseChecks !== this.renderedExerciseChecks) {
      this.renderedExerciseChecks = !!this.settings.exerciseChecks;
      this.rerenderSoon();
    }
  }

  // ---- shared: rerender-all (keep identical in obsidian-interface-tweaks, obsidian-sire-tweaks; .verificare/plugin_shared_check.py) ----
  // Render every open note again in Reading view, which runs the post-processor again
  rerenderAll() {
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (view instanceof MarkdownView && view.previewMode) view.previewMode.rerender(true);
    });
  }
  // ---- end shared: rerender-all ----

  // ---- Left-align MOC notes: the class moc-note ----

  // Set or clear the class on every open note
  markMocAll() {
    const enabled = !!this.settings.mocLeftAlign;
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) return;
      const isMocNote = enabled && !!view.file && this.isMoc(view.file);
      view.containerEl.classList.toggle(MOC_CLASS, isMocNote);
    });
  }

  // True when the note's frontmatter tags include moc (a list, or one string)
  isMoc(file) {
    const cache = this.app.metadataCache.getFileCache(file);
    let tags = (cache && cache.frontmatter && cache.frontmatter.tags) || [];
    if (!Array.isArray(tags)) tags = String(tags).split(/[ ,]+/);
    return tags.map((tag) => String(tag).replace(/^#/, "")).includes(MOC_TAG);
  }

  // ---- File explorer marks: the done check and the exercise count ----

  // Events that keep the marks in line with the vault, then the ways to set done
  setUpExplorerMarks() {
    this.explorerStyleEl = null; // the <style> of the marks, only while some note has one
    this.exerciseNumbersByPath = new Map(); // exercise note path -> its exercise numbers
    this.updateExplorerSoon = debounce(() => this.updateExplorerMarks(), EXPLORER_DELAY_MS, true);
    // "resolved" covers the first full read of the vault at start, after onLayoutReady
    this.registerEvent(this.app.metadataCache.on("resolved", () => this.updateExplorerSoon()));
    this.app.workspace.onLayoutReady(() => this.countAllExercises());
    // An edit can add or remove exercises: count the note again, then redraw
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => {
        this.recountExercises(file).then(() => this.updateExplorerSoon());
      })
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        this.exerciseNumbersByPath.delete(oldPath);
        this.recountExercises(file).then(() => this.updateExplorerSoon());
      })
    );
    this.registerEvent(
      this.app.vault.on("delete", (file) => {
        this.exerciseNumbersByPath.delete(file.path);
        this.updateExplorerSoon();
      })
    );
    this.addDoneMenuAndCommand();
  }

  // The right-click menu item in the file explorer and the command Toggle done
  addDoneMenuAndCommand() {
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (!this.canMarkDone(file)) return;
        const done = this.isDone(file);
        menu.addItem((item) =>
          item
            .setTitle(done ? "Mark as not done" : "Mark as done")
            .setIcon(done ? "x" : "check")
            .onClick(() => this.toggleDone(file))
        );
      })
    );

    this.addCommand({
      id: "toggle-done",
      name: "Toggle done",
      // Listed only while the toggle is on and the active file is a note
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!this.canMarkDone(file)) return false;
        if (!checking) this.toggleDone(file);
        return true;
      },
    });
  }

  // True for a note (a .md file) while the Done marks toggle is on
  canMarkDone(file) {
    return !!this.settings.doneMarks && file instanceof TFile && file.extension === "md";
  }

  // True when the note's frontmatter has done: true (a checkbox property)
  isDone(file) {
    const cache = this.app.metadataCache.getFileCache(file);
    return !!(cache && cache.frontmatter && cache.frontmatter[DONE_KEY] === true);
  }

  /* Set done: true, or delete the key when it is already set, so a note
     that is not done has no leftover "done: false". The metadata cache
     then fires "changed", which redraws the marks. */
  async toggleDone(file) {
    try {
      await this.app.fileManager.processFrontMatter(file, (frontmatter) => {
        if (frontmatter[DONE_KEY] === true) {
          delete frontmatter[DONE_KEY];
        } else {
          frontmatter[DONE_KEY] = true;
        }
        keepMocLast(frontmatter);
      });
    } catch (error) {
      // processFrontMatter throws on a frontmatter that is not valid YAML
      new Notice(`Could not change the done mark of ${file.name}: ${error.message}`);
    }
  }

  // Paths of every done note, sorted so the CSS text changes only when the set does
  donePaths() {
    return this.app.vault
      .getMarkdownFiles()
      .filter((file) => this.isDone(file))
      .map((file) => file.path)
      .sort();
  }

  // Read every exercise note once at start, then draw the counts
  async countAllExercises() {
    const notes = this.app.vault.getMarkdownFiles().filter((file) => isInExerciseFolder(file.path));
    await Promise.all(notes.map((file) => this.recountExercises(file)));
    this.updateExplorerMarks();
  }

  // Store the exercise numbers of one note; a note outside the exercise folders is dropped
  async recountExercises(file) {
    if (!(file instanceof TFile) || !isInExerciseFolder(file.path)) return;
    try {
      const text = await this.app.vault.cachedRead(file);
      this.exerciseNumbersByPath.set(file.path, scanExercises(text).numbers);
    } catch (error) {
      // The file went away between the event and the read: nothing to count
      this.exerciseNumbersByPath.delete(file.path);
    }
  }

  /* The count label of every exercise note that is not done yet:
     { path, label: "[checked/total]" }, sorted by path like donePaths(). */
  exerciseCounts() {
    const counts = [];
    for (const [path, numbers] of this.exerciseNumbersByPath) {
      if (numbers.length === 0) continue;
      const file = this.app.vault.getAbstractFileByPath(path);
      // A done note shows the green check instead of its count
      if (!(file instanceof TFile) || this.isDone(file)) continue;
      const checked = this.checkedExercises(file);
      // Count only numbers the note still has, in case done_ex holds a stale one
      const checkedCount = numbers.filter((number) => checked.has(number)).length;
      counts.push({ path, label: `[${checkedCount}/${numbers.length}]` });
    }
    return counts.sort((a, b) => a.path.localeCompare(b.path));
  }

  /* Rebuild the <style> of the explorer marks (done checks, exercise counts);
     remove it while both toggles are off or nothing is marked */
  updateExplorerMarks() {
    let css = "";
    if (this.settings.doneMarks) css += CSS_DONE_MARKS(this.donePaths());
    if (this.settings.exerciseCounts) css += CSS_EXERCISE_COUNTS(this.exerciseCounts());
    if (!css) {
      this.removeExplorerMarks();
      return;
    }
    if (!this.explorerStyleEl) {
      this.explorerStyleEl = document.createElement("style");
      this.explorerStyleEl.id = STYLE_ID_PREFIX + "explorerMarks";
      document.head.appendChild(this.explorerStyleEl);
    }
    if (this.explorerStyleEl.textContent !== css) this.explorerStyleEl.textContent = css;
  }

  removeExplorerMarks() {
    if (!this.explorerStyleEl) return;
    this.explorerStyleEl.remove();
    this.explorerStyleEl = null;
  }

  // ---- Exercise checks: a circle before each exercise, checked and dimmed once done ----

  setUpExerciseChecks() {
    this.registerMarkdownPostProcessor((el, context) => this.markExerciseSection(el, context));
    // A frontmatter change does not render the body again: update the open marks in place
    this.registerEvent(this.app.metadataCache.on("changed", (file) => this.refreshExerciseMarks(file)));
    // The toggle re-renders the open notes when it changes (apply): on adds the circles, off removes them
    this.rerenderSoon = debounce(() => this.rerenderAll(), RERENDER_DELAY_MS, true);
    this.renderedExerciseChecks = !!this.settings.exerciseChecks;
  }

  // True for a note in an exercise folder while the Exercise checks toggle is on
  isExerciseNote(path) {
    return !!this.settings.exerciseChecks && isInExerciseFolder(path);
  }

  // The checked exercise numbers of a note, from its frontmatter
  checkedExercises(file) {
    const cache = this.app.metadataCache.getFileCache(file);
    return new Set(toNumbers(cache && cache.frontmatter && cache.frontmatter[EX_KEY]));
  }

  /* The exercises of a note text. Every section of one render gets the same
     text, so the last scan is kept: a note is scanned once per render, not
     once per section. */
  scanExercisesCached(text) {
    if (!this.lastScan || this.lastScan.text !== text) {
      this.lastScan = { text, result: scanExercises(text) };
    }
    return this.lastScan.result;
  }

  /* Markdown post-processor: tag one rendered section with the exercise it
     belongs to, dim it if that exercise is checked, and put the clickable
     circle on the section that starts it. */
  markExerciseSection(el, context) {
    if (!this.isExerciseNote(context.sourcePath)) return;
    const info = context.getSectionInfo(el);
    const file = this.app.vault.getAbstractFileByPath(context.sourcePath);
    if (!info || !(file instanceof TFile)) return;
    const number = this.scanExercisesCached(info.text).owners[info.lineStart];
    if (number === null || number === undefined) return;

    el.setAttribute(EX_ATTR, String(number));
    el.classList.toggle(EX_DONE_CLASS, this.checkedExercises(file).has(number));

    const firstLine = info.text.split("\n", info.lineStart + 1)[info.lineStart];
    const paragraph = el.querySelector("p");
    if (EX_START.test(firstLine) && paragraph) paragraph.prepend(this.createExerciseCheck(file, number));
  }

  // The circle before an exercise number; a click checks or unchecks the exercise
  createExerciseCheck(file, number) {
    const check = createSpan({ cls: EX_CHECK_CLASS, attr: { "aria-label": `Exercise ${number} done` } });
    check.addEventListener("click", (event) => {
      // The click must not open a link or start a selection under the circle
      event.preventDefault();
      event.stopPropagation();
      this.toggleExercise(file, number);
    });
    return check;
  }

  // Check or uncheck one exercise in the note's frontmatter (rules: setExerciseChecked)
  async toggleExercise(file, number) {
    try {
      const allNumbers = scanExercises(await this.app.vault.cachedRead(file)).numbers;
      await this.app.fileManager.processFrontMatter(file, (frontmatter) =>
        setExerciseChecked(frontmatter, number, allNumbers)
      );
    } catch (error) {
      // processFrontMatter throws on a frontmatter that is not valid YAML
      new Notice(`Could not check exercise ${number} in ${file.name}: ${error.message}`);
    }
  }

  // Bring the dimming of every open copy of the note in line with its frontmatter
  refreshExerciseMarks(file) {
    if (!this.isExerciseNote(file.path)) return;
    const checked = this.checkedExercises(file);
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView) || !view.file || view.file.path !== file.path) return;
      for (const section of view.containerEl.querySelectorAll(`[${EX_ATTR}]`)) {
        section.classList.toggle(EX_DONE_CLASS, checked.has(Number(section.getAttribute(EX_ATTR))));
      }
    });
  }

  // ---- Side figures fully rendered ----

  // Patch the renderer of every open note that is not patched yet
  patchAll() {
    if (!this.settings.sideFiguresFullRender) return;
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      if (!(view instanceof MarkdownView)) return;
      const renderer = view.previewMode && view.previewMode.renderer;
      if (!renderer || this.patchedRenderers.has(renderer) || !isPatchable(renderer)) return;
      this.patchRenderer(renderer);
    });
  }

  /* Make one renderer keep a note with side figures rendered in full: its
     render margin becomes KEEP_ALL for such a note and the default for any
     other, decided again every time a note is loaded into it. */
  patchRenderer(renderer) {
    const defaultPx = renderer.renderExtraMinPx;
    const originalSet = renderer.set;
    const adjustMargin = (text) => {
      renderer.renderExtraMinPx = SIDE_FIGURE.test(text || "") ? KEEP_ALL : defaultPx;
    };

    // set(text) is called with the note text every time the view loads a file
    renderer.set = function (text) {
      adjustMargin(text);
      return originalSet.call(this, text);
    };
    // The undo, stored on the renderer for unpatchAll()
    renderer.tweaksRestore = () => {
      renderer.set = originalSet;
      renderer.renderExtraMinPx = defaultPx;
      delete renderer.tweaksRestore;
      if (typeof renderer.queueRender === "function") renderer.queueRender();
    };
    this.patchedRenderers.add(renderer);

    // The note already open in this view
    adjustMargin(renderer.text);
    if (typeof renderer.queueRender === "function") renderer.queueRender();
  }

  unpatchAll() {
    for (const renderer of this.patchedRenderers) {
      if (renderer.tweaksRestore) renderer.tweaksRestore();
    }
    this.patchedRenderers.clear();
  }

  // ---- Ticket board: ribbon button and read-only lock ----

  setUpTicketBoard() {
    // Added once (Obsidian removes it on unload); the toggle shows or hides it
    this.boardButtonEl = this.addRibbonIcon(BOARD_ICON, "Open the ticket board", () => this.openTicketBoard());
    this.updateBoardButton();
    this.addCommand({ id: "open-ticket-board", name: "Open the ticket board", callback: () => this.openTicketBoard() });
    this.lockedContainers = new WeakSet(); // board containers that already have the listeners
    // The Kanban view sets its file after the leaf opens, so every layout step re-marks
    this.registerEvent(this.app.workspace.on("layout-change", () => this.markBoardAll()));
    this.registerEvent(this.app.workspace.on("file-open", () => this.markBoardAll()));
    this.registerEvent(this.app.workspace.on("active-leaf-change", () => this.markBoardAll()));
  }

  updateBoardButton() {
    if (!this.boardButtonEl) return;
    this.boardButtonEl.style.display = this.settings.ticketBoardButton ? "" : "none";
  }

  // Bring an open board to the front, or open it in a new tab
  async openTicketBoard() {
    const file = this.app.vault.getAbstractFileByPath(BOARD_PATH);
    if (!(file instanceof TFile)) {
      new Notice("No ticket board yet. Run: tickets.py board");
      return;
    }
    let boardLeaf = null;
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view.file && leaf.view.file.path === BOARD_PATH) boardLeaf = leaf;
    });
    if (boardLeaf) {
      this.app.workspace.setActiveLeaf(boardLeaf, { focus: true });
      return;
    }
    // The Kanban plugin turns the leaf into its board view: the file's frontmatter has kanban-plugin: board
    await this.app.workspace.getLeaf("tab").openFile(file);
  }

  // Set or clear the lock class on every open view of the board
  markBoardAll() {
    const locked = !!this.settings.ticketBoardLock;
    this.app.workspace.iterateAllLeaves((leaf) => {
      const view = leaf.view;
      const isBoard =
        view.getViewType() === BOARD_VIEW_TYPE && !!view.file && view.file.path === BOARD_PATH;
      view.containerEl.classList.toggle(BOARD_LOCK_CLASS, locked && isBoard);
      if (locked && isBoard) this.addBoardListeners(view.containerEl);
    });
  }

  /* The listeners stay on the container once added, so a view that leaves the
     board (another file opened in its tab) is unlocked by its class alone:
     each event checks the class before blocking anything. */
  addBoardListeners(containerEl) {
    if (this.lockedContainers.has(containerEl)) return;
    this.lockedContainers.add(containerEl);
    const block = (event) => {
      if (!containerEl.classList.contains(BOARD_LOCK_CLASS)) return;
      if (event.target instanceof Element && event.target.closest(BOARD_ALLOWED)) return;
      event.stopPropagation();
      // A pointer press keeps its default, so scrolling and text selection still work
      if (!event.type.startsWith("pointer") && !event.type.startsWith("mouse") && event.type !== "touchstart") {
        event.preventDefault();
      }
    };
    for (const type of BOARD_BLOCKED_EVENTS) {
      this.registerDomEvent(containerEl, type, block, { capture: true });
    }
  }

  // Stop: undo every tweak
  onunload() {
    for (const styleEl of this.styleEls.values()) styleEl.remove();
    this.styleEls.clear();
    this.removeExplorerMarks();
    this.app.workspace.iterateAllLeaves((leaf) => leaf.view.containerEl.classList.remove(MOC_CLASS, BOARD_LOCK_CLASS));
    this.unpatchAll();
    if (this.settings.exerciseChecks) {
      // The circles stay in rendered notes until they render again; the post-processor stays registered until unload ends
      this.settings.exerciseChecks = false;
      this.rerenderAll();
    }
  }
};

