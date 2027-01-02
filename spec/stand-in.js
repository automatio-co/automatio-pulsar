"use strict";

const http = require("http");

const RESULT = `I have the facts. Here is the text:

=== TEXT ===

| Desk | Height | Price |
| --- | --- | --- |
| Desk A | 62 to 127 cm | 399 |
| Desk B | 70 to 120 cm | 289 |
| Desk C | 60 to 125 cm | 549 |

**Desk B** costs least. **Desk C** goes lowest and suits a small person best.
`;

/** Answers in place of automatio.ai. A task is done after `runMs`. */
exports.standIn = (port = 0, runMs = 100) => {
  const calls = [];
  const started = new Map();
  const server = http.createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    const send = (answer, status = 200) => {
      response.writeHead(status, {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*, Authorization, Content-Type",
      });
      response.end(JSON.stringify(answer));
    };
    if (request.method === "OPTIONS") return send({});
    if (require.main === module) console.log(request.url, body);
    calls.push({ path: request.url, body: body ? JSON.parse(body) : undefined });
    if (request.headers.authorization !== "Bearer test-key") return send({ error: "This key does not work" }, 401);
    if (request.url === "/api/v1/tools/web_read_url") {
      return send({ data: { url: "https://example.com/", title: "Example Domain", content: "For use in documents." } });
    }
    if (request.method === "POST") {
      const jobId = `job-${started.size + 1}`;
      started.set(jobId, Date.now());
      return send({ jobId, status: "running" });
    }
    const jobId = request.url.split("/").pop();
    const isDone = Date.now() - started.get(jobId) > runMs;
    return send({ jobId, status: isDone ? "completed" : "running", result: isDone ? RESULT : null });
  });
  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => resolve({ calls, url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }));
  });
};

if (require.main === module) exports.standIn(8765, 12000);
