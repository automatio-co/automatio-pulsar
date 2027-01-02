"use strict";
/** The part that is the same in every Automatio editor plugin: the API client and the list of waiting tasks. */
Object.defineProperty(exports, "__esModule", { value: true });
exports.TaskKeeper = exports.resultText = exports.workingText = exports.newTask = exports.toWebAddress = exports.AutomatioApi = exports.messageOf = exports.AutomatioError = exports.textGoal = exports.researchGoal = exports.LONGEST_TEXT = exports.KEYS_URL = exports.BASE_URL = void 0;
exports.BASE_URL = 'https://automatio.ai';
exports.KEYS_URL = `${exports.BASE_URL}/integrations?tab=api-keys`;
/** The API takes 25,000 characters; the instructions around the text need some of them. */
exports.LONGEST_TEXT = 24000;
const REQUEST_TIMEOUT_MS = 90000;
const LONGEST_PAUSE_MS = 60000;
/** An agent can begin with a remark about its work. The line separates that from the text. */
const MARKER_RULE = 'Write a line that holds only === TEXT === directly before the text. What stands above that line is not used.';
const MARKER = /^[ \t*`]*={3,}[ \t]*TEXT[ \t]*={3,}[ \t*`]*$/im;
const RESEARCH_RULES = `Research this on the web. Write the answer in Markdown for a note, in the language of the question:
- Start with the answer itself. Do not write a title, and do not describe how you worked.
- Put a link to the source next to each fact that comes from a page.
- End with the heading "## Sources" and a list of links to the pages you used.
- ${MARKER_RULE}`;
const TEXT_RULES = `Give only the result, in Markdown, without a title or remarks about how you worked. ${MARKER_RULE} The text to work on:`;
const researchGoal = (question) => `${question}\n\n${RESEARCH_RULES}`;
exports.researchGoal = researchGoal;
const textGoal = (instructions, text) => `${instructions}\n\n${TEXT_RULES}\n\n${text}`;
exports.textGoal = textGoal;
/** A call the API refused, or that got no answer (`status` is then undefined). */
class AutomatioError extends Error {
    constructor(message, status) {
        super(message);
        this.status = status;
        this.name = 'AutomatioError';
    }
    /** True when the same call can work a moment later. */
    get isPassing() {
        return this.status === undefined || this.status === 429 || this.status >= 500;
    }
}
exports.AutomatioError = AutomatioError;
const messageOf = (error) => (error instanceof Error ? error.message : String(error));
exports.messageOf = messageOf;
class AutomatioApi {
    constructor(getKey, baseUrl = exports.BASE_URL) {
        this.getKey = getKey;
        this.baseUrl = baseUrl;
    }
    async call(path, body) {
        const key = (await this.getKey()).trim();
        if (!key)
            throw new AutomatioError('Add your API key in the Automatio settings first.', 401);
        const abort = new AbortController();
        const timer = setTimeout(() => abort.abort(), REQUEST_TIMEOUT_MS);
        let response;
        let text;
        try {
            response = await fetch(`${this.baseUrl}${path}`, {
                method: body ? 'POST' : 'GET',
                headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
                body: body ? JSON.stringify(body) : undefined,
                signal: abort.signal,
            });
            text = await response.text();
        }
        catch {
            throw new AutomatioError(abort.signal.aborted
                ? 'Automatio took too long to answer. Try again.'
                : 'Could not reach Automatio. Check your internet connection.');
        }
        finally {
            clearTimeout(timer);
        }
        let answer;
        try {
            answer = JSON.parse(text);
        }
        catch {
            answer = undefined;
        }
        if (!response.ok) {
            const said = typeof answer?.error === 'string' ? answer.error : `Automatio answered with status ${response.status}.`;
            const action = answer?.remedy?.action;
            throw new AutomatioError(typeof action === 'string' ? `${said.replace(/[.!]?$/, '.')} ${action}` : said, response.status);
        }
        if (!answer || typeof answer !== 'object') {
            throw new AutomatioError('Automatio sent an answer that could not be read. Try again.', 502);
        }
        return answer;
    }
    /** Costs nothing: the call that tests a key. */
    testKey() {
        return this.call('/api/v1/me');
    }
    /** The same `requestId` again returns the task that was started the first time, never a second one. */
    startTask(goal, requestId) {
        return this.call('/api/v1/agent', { goal, idempotencyKey: requestId });
    }
    getTask(jobId) {
        return this.call(`/api/v1/agent/${encodeURIComponent(jobId)}`);
    }
    async readPage(url) {
        const answer = await this.call('/api/v1/tools/web_read_url', { url });
        if (answer._storedFull) {
            throw new AutomatioError('This page is too long to be handed over whole. Ask a question about it instead.', 413);
        }
        if (!answer.data)
            throw new AutomatioError(answer.error ?? 'Automatio returned no page.', 502);
        if (!answer.data.content?.trim())
            throw new AutomatioError('This page has no text that can be read.', 502);
        return answer.data;
    }
}
exports.AutomatioApi = AutomatioApi;
const taskLink = (jobId) => `[Open the task in Automatio](${exports.BASE_URL}/chat/${encodeURIComponent(jobId)})`;
/** A full web address from what the user typed, or undefined when it is not one. */
function toWebAddress(text) {
    const typed = text.trim();
    if (!typed || /\s/.test(typed))
        return undefined;
    try {
        const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
        const isWeb = url.protocol === 'https:' || url.protocol === 'http:';
        return isWeb && url.hostname.includes('.') ? url.href : undefined;
    }
    catch {
        return undefined;
    }
}
exports.toWebAddress = toWebAddress;
function newTask(typed, goal, place) {
    const title = typed.trim().split('\n')[0].slice(0, 120);
    return { requestId: newId(), title, goal, place };
}
exports.newTask = newTask;
function newId() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
const workingText = (task) => `Automatio is working on this: ${task.title.replace(/[*_`[\]<>#\s]+/g, ' ').trim()}`;
exports.workingText = workingText;
function textOnly(answer) {
    const line = MARKER.exec(answer);
    if (!line)
        return answer.trim();
    return answer.slice(line.index + line[0].length).trim() || answer.slice(0, line.index).trim();
}
function resultText(task) {
    const link = taskLink(task.jobId);
    if (task.resultWithheld)
        return `Automatio does not hand this result to other apps. ${link}`;
    const result = textOnly(task.result ?? '');
    const before = result ? `${result}\n\n` : '';
    switch (task.status) {
        case 'completed':
            return result || `The task ended without a written result. ${link}`;
        case 'awaiting_input':
            return `${before}The agent needs an answer from you. ${link}`;
        case 'cancelled':
            return `${before}The task was stopped. ${link}`;
        default:
            return `${before}The task failed. ${link}`;
    }
}
exports.resultText = resultText;
/** Starts tasks, follows them, and hands each result to the app. The list survives a restart. */
class TaskKeeper {
    constructor(api, host, pollEveryMs = 4000) {
        this.api = api;
        this.host = host;
        this.pollEveryMs = pollEveryMs;
        this.waiting = [];
    }
    /** Goes on with the tasks that were waiting when the app was closed. */
    async resume() {
        this.waiting = [...(await this.host.load())];
        for (const task of this.waiting)
            void this.follow(task);
    }
    /** The caller has put the line in the note already. Resolves when the task is over. */
    async add(task) {
        this.waiting.push(task);
        await this.host.save(this.waiting);
        await this.follow(task);
    }
    async follow(task) {
        for (let failures = 0;;) {
            try {
                if (!task.jobId) {
                    task.jobId = (await this.api.startTask(task.goal, task.requestId)).jobId;
                    await this.host.save(this.waiting);
                }
                const answer = await this.api.getTask(task.jobId);
                if (answer.status !== 'running')
                    return await this.end(task, resultText(answer), `Automatio is done: ${task.title}`);
                failures = 0;
            }
            catch (error) {
                const message = (0, exports.messageOf)(error);
                if (error instanceof AutomatioError && !error.isPassing) {
                    if (!task.jobId)
                        return await this.end(task, '', `The task did not start. ${message}`);
                    if (error.status === 404) {
                        return await this.end(task, `The result could not be read with this API key. ${taskLink(task.jobId)}`, message);
                    }
                }
                // Offline, busy, or a key that was changed: the task goes on, so keep looking.
                if (failures++ === 0)
                    await this.host.tell(`${message} Your task is kept, and Automatio is asked again.`);
            }
            const pause = Math.min(this.pollEveryMs * 2 ** failures, LONGEST_PAUSE_MS);
            await new Promise((resolve) => setTimeout(resolve, pause));
        }
    }
    async end(task, text, message) {
        await this.host.deliver(task, text);
        this.waiting = this.waiting.filter((other) => other !== task);
        await this.host.save(this.waiting);
        await this.host.tell(message);
    }
}
exports.TaskKeeper = TaskKeeper;
