"use strict";

const { CompositeDisposable, TextEditor } = require("atom");

/** Asks for one text in a panel over the editor. Answers undefined when the user cancels. */
exports.ask = ({ label, button }) =>
  new Promise((resolve) => {
    const before = document.activeElement;
    const editor = new TextEditor({ mini: true });
    const element = document.createElement("div");
    element.className = "automatio-ask";
    const words = document.createElement("label");
    words.textContent = label;
    const buttons = document.createElement("div");
    buttons.className = "block btn-toolbar";
    buttons.style.marginTop = "10px";
    const run = document.createElement("button");
    run.className = "btn btn-primary inline-block";
    run.textContent = button;
    const cancel = document.createElement("button");
    cancel.className = "btn inline-block";
    cancel.textContent = "Cancel";
    buttons.append(run, cancel);
    element.append(words, editor.element, buttons);

    const panel = atom.workspace.addModalPanel({ item: element });
    const subscriptions = new CompositeDisposable();
    let isOpen = true;
    const close = (answer) => {
      if (!isOpen) return;
      isOpen = false;
      subscriptions.dispose();
      panel.destroy();
      editor.destroy();
      if (before) before.focus();
      resolve(answer || undefined);
    };
    subscriptions.add(
      atom.commands.add(element, {
        "core:confirm": () => close(editor.getText().trim()),
        "core:cancel": () => close(),
      }),
    );
    run.addEventListener("click", () => close(editor.getText().trim()));
    cancel.addEventListener("click", () => close());
    editor.element.focus();
  });
