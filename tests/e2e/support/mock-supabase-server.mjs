// Local stand-in for the Supabase REST API, used only by
// tests/e2e/reviews-states.spec.ts. The Next.js server queries Supabase
// itself, so Playwright's page.route cannot intercept that request — the
// e2e dev server is pointed here instead (see playwright.config.ts).
//
// It never stores anything: every write is counted and rejected, so a test
// can assert that no review was ever submitted.

import http from "node:http";

const port = Number(process.env.MOCK_SUPABASE_PORT ?? 54329);

const REVIEWS = [
  {
    id: "e2e-review-1",
    author_name: "Paziente di prova A",
    rating: 5,
    content: "Recensione di prova generata dal mock locale dei test.",
    published_at: "2026-12-03T10:00:00.000Z",
  },
  {
    id: "e2e-review-2",
    author_name: "Paziente di prova B",
    rating: 4,
    content: "Seconda recensione di prova, nessun dato reale.",
    published_at: "2026-12-02T10:00:00.000Z",
  },
  {
    id: "e2e-review-3",
    author_name: "Paziente di prova C",
    rating: 5,
    content: "Terza recensione di prova per il carosello.",
    published_at: "2026-12-01T10:00:00.000Z",
  },
];

// scenario: "empty" | "success" | "error" | "hold"
// "hold" keeps the request open until /__mock/release (answered as success)
// or until the caller aborts it (the app's own timeout).
let scenario = "empty";
let held = [];
let reads = [];
let writes = 0;
let aborted = 0;

const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "GET, HEAD, POST, PATCH, DELETE, OPTIONS",
};

function send(res, status, body) {
  res.writeHead(status, {
    "content-type": "application/json",
    ...CORS_HEADERS,
  });
  res.end(JSON.stringify(body));
}

function answerReviews(res, kind) {
  if (kind === "success") return send(res, 200, REVIEWS);
  if (kind === "error") {
    return send(res, 500, {
      code: "E2E01",
      message: "Mock Supabase error",
      details: null,
      hint: null,
    });
  }
  return send(res, 200, []);
}

async function readJson(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);

  if (url.pathname === "/__mock/health") {
    return send(res, 200, { ok: true });
  }

  if (url.pathname === "/__mock/reset" && req.method === "POST") {
    const body = await readJson(req);
    for (const pending of held) answerReviews(pending, "error");
    scenario = body.scenario ?? "empty";
    held = [];
    reads = [];
    writes = 0;
    aborted = 0;
    return send(res, 200, { scenario });
  }

  if (url.pathname === "/__mock/release" && req.method === "POST") {
    const released = held.length;
    for (const pending of held) answerReviews(pending, "success");
    held = [];
    return send(res, 200, { released });
  }

  if (url.pathname === "/__mock/state") {
    return send(res, 200, {
      scenario,
      reads,
      writes,
      held: held.length,
      aborted,
    });
  }

  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS_HEADERS);
    return res.end();
  }

  if (url.pathname.startsWith("/rest/v1/")) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      writes++;
      return send(res, 403, { message: "Writes are disabled in e2e mock" });
    }

    if (url.pathname !== "/rest/v1/reviews") {
      return send(res, 404, { message: "Unknown table" });
    }

    reads.push(Object.fromEntries(url.searchParams));

    if (scenario === "hold") {
      held.push(res);
      res.on("close", () => {
        if (!res.writableFinished) {
          aborted++;
          held = held.filter((pending) => pending !== res);
        }
      });
      return;
    }

    return answerReviews(res, scenario);
  }

  return send(res, 404, { message: "Not found" });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Mock Supabase listening on http://127.0.0.1:${port}`);
});
