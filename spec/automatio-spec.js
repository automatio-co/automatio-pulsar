"use strict";

const path = require("path");
const { standIn } = require("./stand-in");
const automatio = require("../lib/main");

describe("Automatio", () => {
  let server;
  let workspace;

  const until = (what, check) => waitsFor(check, what, 15000);
  const opened = () => atom.workspace.getTextEditors().find((editor) => editor.getText().startsWith("| Desk"));
  const messages = () => atom.notifications.getNotifications().map((notification) => `${notification.getMessage()} ${notification.getOptions().description || ""}`);
  const panel = () => workspace.querySelector(".automatio-ask");
  const answer = (text) => {
    panel().querySelector("atom-text-editor").getModel().setText(text);
    atom.commands.dispatch(panel(), "core:confirm");
  };

  beforeEach(() => {
    jasmine.useRealClock();
    workspace = atom.views.getView(atom.workspace);
    jasmine.attachToDOM(workspace);
    atom.config.set("automatio.apiKey", "test-key");
    waitsForPromise(async () => {
      server = await standIn();
      await atom.packages.activatePackage(path.join(__dirname, ".."));
      automatio.deactivate();
      automatio.activate(undefined, server.url);
    });
  });

  afterEach(() => {
    server.close();
    automatio.deactivate();
  });

  it("runs a task and opens the answer in a new tab", () => {
    atom.commands.dispatch(workspace, "automatio:run-task");
    until("the question", panel);
    runs(() => answer("Compare three standing desks"));
    until("the answer", opened);
    runs(() => {
      const [start] = server.calls;
      expect(start.path).toBe("/api/v1/agent");
      expect(start.body.goal).toContain("Compare three standing desks");
      expect(server.calls.filter((call) => call.body).length).toBe(1);
      expect(automatio.serialize().waiting).toEqual([]);
      expect(panel()).toBe(null);
    });
  });

  it("sends the selected text and leaves the file as it is", () => {
    let editor;
    waitsForPromise(async () => {
      editor = await atom.workspace.open();
      editor.setText("The office needs three desks.");
      editor.selectAll();
      atom.commands.dispatch(editor.element, "automatio:run-task-with-selection");
    });
    until("the question", panel);
    runs(() => answer("Find the prices"));
    until("the answer", opened);
    runs(() => {
      expect(server.calls[0].body.goal).toMatch(/^Find the prices[^]*The office needs three desks\.$/);
      expect(editor.getText()).toBe("The office needs three desks.");
    });
  });

  it("opens a web page as Markdown", () => {
    atom.commands.dispatch(workspace, "automatio:read-web-page");
    until("the question", panel);
    runs(() => answer("example.com"));
    until("the page", () => atom.workspace.getTextEditors().some((editor) => editor.getText().startsWith("# Example Domain")));
    runs(() => expect(server.calls[0].body).toEqual({ url: "https://example.com/" }));
  });

  it("goes on with a task after a restart", () => {
    automatio.deactivate();
    const state = { waiting: [{ requestId: "1", goal: "goal", title: "title", place: "tab" }] };
    automatio.activate(JSON.parse(JSON.stringify(state)), server.url);
    until("the answer", opened);
    runs(() => expect(server.calls[0].body).toEqual({ goal: "goal", idempotencyKey: "1" }));
  });

  it("closes the question without a task", () => {
    atom.commands.dispatch(workspace, "automatio:run-task");
    until("the question", panel);
    runs(() => atom.commands.dispatch(panel(), "core:cancel"));
    until("the panel to close", () => !panel());
    runs(() => expect(server.calls).toEqual([]));
  });

  it("says what is wrong with the key", () => {
    atom.config.set("automatio.apiKey", "wrong-key");
    atom.commands.dispatch(workspace, "automatio:run-task");
    until("the question", panel);
    runs(() => answer("anything"));
    until("the message", () => messages().some((message) => message.includes("This key does not work")));
  });

  it("asks for a key before anything else", () => {
    atom.config.set("automatio.apiKey", "");
    atom.commands.dispatch(workspace, "automatio:run-task");
    runs(() => {
      expect(panel()).toBe(null);
      expect(messages()[0]).toContain("Automatio needs your API key");
    });
  });
});
