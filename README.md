# Automatio for Pulsar

Give an AI agent a task without leaving the editor. It works on its own at [automatio.ai](https://automatio.ai), and its answer opens as a Markdown file in a new tab.

![The answer of a task as a Markdown table in a new tab (sample data)](docs/result.png)

## Install

In Pulsar open **Settings, Install**, search for `automatio` and press **Install**. Or run:

```
pulsar -p install automatio
```

## Commands

Open the command palette with Ctrl+Shift+P (Cmd+Shift+P on macOS), or use **Packages, Automatio**.

| Command | What it does |
| --- | --- |
| **Automatio: Run Task** | Asks what you want to know, in plain words. The agent reads the web and answers with links to its sources. It does not see your files. |
| **Automatio: Run Task With Selection** | Does something with the selected text. Also in the context menu of the editor. |
| **Automatio: Read Web Page** | Opens the main text of a public web page as Markdown. |
| **Automatio: Generate Api Key** | Opens the page where you make the key. |

An example: select a list of products in a file, choose **Run Task With Selection**, and type `Check every price in this list and make a table with links`.

The status bar shows how many tasks are running. A task goes on when you close Pulsar, and its answer opens the next time you start it.

## Set up

1. Sign up at [automatio.ai](https://automatio.ai). It is free to start: 1,000 credits, no card.
2. Open [Integrations, API Keys](https://automatio.ai/integrations?tab=api-keys) and generate a key. Tick **Agent runs** for tasks and **Data tools** for reading pages. **Max credits per job** limits what one task can spend.
3. Paste the key in the settings of the package.

A task costs what it uses. Paid plans start at $18 a month: [prices](https://automatio.ai/pricing).

## Good to know

- An AI writes the answers, and they can be wrong or incomplete. Check them before you rely on them.
- A running task cannot be stopped from Pulsar. Stop it in your chats at [automatio.ai](https://automatio.ai).
- A task holds up to 24,000 characters, the selection included.

## Your data

- The package talks to one service, `https://automatio.ai`: your API key with the task or the address you typed. **Run Task With Selection** also sends the selected text. While a task runs, the package asks how it is doing.
- Tasks and answers stay in your Automatio account until you delete them: [privacy policy](https://automatio.ai/privacy), [terms](https://automatio.ai/terms-of-service).
- The key is in `config.cson` as plain text, like every setting of Pulsar. The words of a running task are in the saved state of the window until the task is over.
- The package has no telemetry.

## Help

Write to [support@automatio.ai](mailto:support@automatio.ai) or open an issue here. The API is described at [automatio.ai/api-docs](https://automatio.ai/api-docs). Tests: `pulsar --test spec`. MIT license.
