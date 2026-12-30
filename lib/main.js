"use strict";

const { CompositeDisposable, Disposable } = require("atom");
const { AutomatioApi, KEYS_URL, LONGEST_TEXT, TaskKeeper, messageOf, newTask, researchGoal, textGoal, toWebAddress } = require("./core");
const { ask } = require("./ask");

const TITLE = "Automatio";

/** Opens `text` as a new Markdown file that is not saved yet. */
async function openMarkdown(text) {
  const editor = await atom.workspace.open();
  const grammar = atom.grammars.grammarForScopeName("source.gfm") || atom.grammars.grammarForScopeName("text.html.basic.markdown");
  if (grammar) atom.grammars.assignLanguageMode(editor.getBuffer(), grammar.scopeName);
  editor.setText(`${text.trim()}\n`);
  editor.setCursorBufferPosition([0, 0]);
  return editor;
}

module.exports = {
  /** `state` holds the tasks that were still running when Pulsar was closed. */
  activate(state, baseUrl) {
    this.waiting = (state && state.waiting) || [];
    // The variable exists for the tests, which run against a stand-in on this computer.
    this.api = new AutomatioApi(async () => atom.config.get("automatio.apiKey") || "", baseUrl || process.env.AUTOMATIO_API_URL);
    this.isActive = true;
    this.tasks = new TaskKeeper(this.api, {
      load: async () => this.waiting,
      save: async (waiting) => {
        this.waiting = [...waiting];
        this.showWaiting();
      },
      deliver: async (_task, text) => {
        if (this.isActive && text) await openMarkdown(text);
      },
      tell: async (message) => {
        if (this.isActive) atom.notifications.addInfo(TITLE, { description: message });
      },
    });
    this.subscriptions = new CompositeDisposable(
      atom.commands.add("atom-workspace", {
        "automatio:run-task": () => this.guard(() => this.runTask()),
        "automatio:read-web-page": () => this.guard(() => this.readPage()),
        "automatio:generate-api-key": () => require("electron").shell.openExternal(KEYS_URL),
      }),
      atom.commands.add("atom-text-editor:not([mini])", {
        "automatio:run-task-with-selection": () => this.guard(() => this.runTaskWithSelection()),
      }),
    );
    this.tasks.resume();
  },

  deactivate() {
    this.isActive = false;
    this.subscriptions.dispose();
    if (this.tile) this.tile.destroy();
    this.tile = null;
  },

  serialize() {
    return { waiting: this.waiting };
  },

  consumeStatusBar(statusBar) {
    this.element = document.createElement("a");
    this.element.className = "inline-block icon icon-sync";
    this.element.href = "https://automatio.ai";
    this.tile = statusBar.addRightTile({ item: this.element, priority: 50 });
    this.showWaiting();
    return new Disposable(() => {
      if (this.tile) this.tile.destroy();
      this.tile = null;
    });
  },

  showWaiting() {
    if (!this.tile) return;
    const count = this.waiting.length;
    this.element.style.display = count ? "" : "none";
    this.element.textContent = `Automatio: ${count} running`;
    this.element.title = this.waiting.map((task) => task.title).join("\n");
  },

  async guard(work) {
    if (!(atom.config.get("automatio.apiKey") || "").trim()) {
      const notification = atom.notifications.addWarning("Automatio needs your API key", {
        description: "Signing up is free and starts with 1,000 credits, with no card. Paste the key in the settings of this package.",
        dismissable: true,
        buttons: [
          { text: "Generate a key", onDidClick: () => require("electron").shell.openExternal(KEYS_URL) },
          {
            text: "Open the settings",
            onDidClick: () => {
              notification.dismiss();
              atom.workspace.open("atom://config/packages/automatio");
            },
          },
        ],
      });
      return;
    }
    try {
      await work();
    } catch (error) {
      atom.notifications.addError(TITLE, { description: messageOf(error), dismissable: true });
    }
  },

  start(typed, goal) {
    if (goal.length > LONGEST_TEXT + 1000) {
      throw new Error(`This is too long: at most ${LONGEST_TEXT} characters fit in one task.`);
    }
    atom.notifications.addInfo(TITLE, { description: "The agent is working. Its answer opens in a new tab, in half a minute to many minutes." });
    this.tasks.add(newTask(typed, goal, "tab"));
  },

  async runTask() {
    const typed = await ask({ label: "What should the agent find out or do? It works on the web and does not see your files.", button: "Run task" });
    if (typed) this.start(typed, researchGoal(typed));
  },

  async runTaskWithSelection() {
    const editor = atom.workspace.getActiveTextEditor();
    const text = editor ? editor.getSelectedText().trim() : "";
    if (!text) throw new Error("Select some text first.");
    const typed = await ask({
      label: `What should the agent do with the selected text? The text (${text.length} characters) is sent to Automatio.`,
      button: "Run task",
    });
    if (typed) this.start(typed, textGoal(typed, text));
  },

  async readPage() {
    const typed = await ask({ label: "Address of the public web page to open as Markdown", button: "Read page" });
    if (!typed) return;
    const url = toWebAddress(typed);
    if (!url) throw new Error("This is not a web address.");
    const page = await this.api.readPage(url);
    const title = page.title && !page.content.trimStart().startsWith("# ") ? `# ${page.title}\n\n` : "";
    await openMarkdown(`${title}<${page.url || url}>\n\n${page.content}`);
  },
};
