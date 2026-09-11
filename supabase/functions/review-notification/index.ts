// Supabase Edge Function: sends an admin notification email when a new
// row is inserted into public.reviews.
//
// Triggered by a Supabase Database Webhook (event: INSERT only, table:
// public.reviews) — see README.md in this folder for the exact setup.
//
// Deliberately dumb and self-contained:
//   - never touches the database (no UPDATE/DELETE, no SELECT);
//   - never trusts the webhook payload without validating its shape first;
//   - calls Resend's REST API directly via fetch — no SDK dependency, so
//     the exact same code runs unmodified in Deno (production) and in
//     Node (local testing via tsx, see review-notification.test.ts).
//
// The pure functions below have zero Deno-specific syntax on purpose.
// Deno.serve()/Deno.env.get() only appear inside the request handler and
// the guarded bottom of this file, which is what makes it importable
// (and genuinely unit-testable) from plain Node too.

// ---------------------------------------------------------------------------
// Payload validation
// ---------------------------------------------------------------------------

export type ReviewRecord = {
  id: string;
  author_name: string;
  rating: number;
  created_at: string;
};

export type WebhookPayload = {
  type: string;
  table: string;
  schema: string;
  record: ReviewRecord | null;
};

export type PayloadValidation =
  | { ok: true; payload: WebhookPayload }
  | { ok: false; reason: string };

/**
 * Validates the raw JSON body against the shape Supabase Database
 * Webhooks actually send — { type, table, schema, record, old_record } —
 * without trusting any of it blindly. Only the fields this function
 * needs are extracted; everything else in the payload is ignored.
 */
export function validateWebhookPayload(body: unknown): PayloadValidation {
  if (typeof body !== "object" || body === null) {
    return { ok: false, reason: "body is not a JSON object" };
  }

  const candidate = body as Record<string, unknown>;

  if (typeof candidate.type !== "string" || candidate.type.length === 0) {
    return { ok: false, reason: "missing or invalid 'type'" };
  }
  if (typeof candidate.table !== "string") {
    return { ok: false, reason: "missing or invalid 'table'" };
  }
  if (typeof candidate.schema !== "string") {
    return { ok: false, reason: "missing or invalid 'schema'" };
  }
  if (candidate.schema !== "public" || candidate.table !== "reviews") {
    return { ok: false, reason: "unexpected schema/table" };
  }

  const rawRecord = candidate.record;

  // DELETE payloads (and, defensively, any other shape) legitimately have
  // no `record` — that is a valid webhook payload, just not one we can
  // (or need to) send a notification for.
  if (rawRecord === null || rawRecord === undefined) {
    return {
      ok: true,
      payload: {
        type: candidate.type,
        table: candidate.table,
        schema: candidate.schema,
        record: null,
      },
    };
  }

  if (typeof rawRecord !== "object") {
    return { ok: false, reason: "'record' is not an object" };
  }

  const r = rawRecord as Record<string, unknown>;

  if (typeof r.id !== "string" || r.id.length === 0) {
    return { ok: false, reason: "record.id missing or invalid" };
  }
  if (typeof r.author_name !== "string" || r.author_name.length === 0) {
    return { ok: false, reason: "record.author_name missing or invalid" };
  }
  if (
    typeof r.rating !== "number" ||
    !Number.isInteger(r.rating) ||
    r.rating < 1 ||
    r.rating > 5
  ) {
    return { ok: false, reason: "record.rating missing or invalid" };
  }
  if (typeof r.created_at !== "string" || r.created_at.length === 0) {
    return { ok: false, reason: "record.created_at missing or invalid" };
  }

  return {
    ok: true,
    payload: {
      type: candidate.type,
      table: candidate.table,
      schema: candidate.schema,
      record: {
        id: r.id,
        author_name: r.author_name,
        rating: r.rating,
        created_at: r.created_at,
      },
    },
  };
}

// ---------------------------------------------------------------------------
// Email content — deliberately excludes review content / any free-text
// field the reviewer wrote, since it may contain medical or otherwise
// sensitive information. Only author_name, rating and created_at are
// ever read from the record.
// ---------------------------------------------------------------------------

export const NOTIFICATION_SUBJECT = "Nuova recensione in attesa";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildIdempotencyKey(reviewId: string): string {
  return `review-notification-${reviewId}`;
}

function formatItalianDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat("it-CH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export type EmailContent = { subject: string; html: string; text: string };

export function buildEmailContent(params: {
  authorName: string;
  rating: number;
  createdAt: string;
  adminUrl: string;
}): EmailContent {
  const { authorName, rating, createdAt, adminUrl } = params;
  const safeAuthor = escapeHtml(authorName);
  const safeUrl = escapeHtml(adminUrl);
  const formattedDate = formatItalianDate(createdAt);

  const html = `<!doctype html>
<html lang="it">
  <body style="margin:0;padding:24px;background-color:#faf6ef;font-family:Arial,Helvetica,sans-serif;color:#262521;">
    <div style="max-width:480px;margin:0 auto;background-color:#ffffff;border:1px solid #e2d9c8;border-radius:12px;padding:24px;">
      <h1 style="margin:0 0 12px;font-size:18px;line-height:1.3;color:#262521;">Nuova recensione ricevuta</h1>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#5f594e;">
        È stata inviata una nuova recensione ed è in attesa di verifica.
      </p>
      <table role="presentation" style="width:100%;font-size:14px;color:#262521;margin:0 0 20px;border-collapse:collapse;">
        <tr>
          <td style="padding:4px 0;color:#5f594e;">Autore</td>
          <td style="padding:4px 0;text-align:right;font-weight:600;">${safeAuthor}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#5f594e;">Valutazione</td>
          <td style="padding:4px 0;text-align:right;font-weight:600;">${rating}/5</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#5f594e;">Ricevuta il</td>
          <td style="padding:4px 0;text-align:right;">${formattedDate}</td>
        </tr>
      </table>
      <a href="${safeUrl}" style="display:inline-block;background-color:#2f4a3f;color:#faf6ef;text-decoration:none;padding:12px 20px;border-radius:6px;font-size:14px;font-weight:600;">Gestisci recensioni</a>
    </div>
  </body>
</html>`;

  const text = `Nuova recensione ricevuta

È stata inviata una nuova recensione ed è in attesa di verifica.

Autore: ${authorName}
Valutazione: ${rating}/5
Ricevuta il: ${formattedDate}

Apri il pannello di amministrazione per verificarla:
${adminUrl}`;

  return { subject: NOTIFICATION_SUBJECT, html, text };
}

// ---------------------------------------------------------------------------
// Request handler
// ---------------------------------------------------------------------------

type SafeLog = { reviewId?: string; messageId?: unknown; error?: string };

function logSafe(level: "log" | "error", payload: SafeLog): void {
  // Only ever { reviewId, messageId } or { reviewId, error } — never the
  // request body, review content, email body, or any secret/env value.
  console[level](JSON.stringify(payload));
}

export async function handleRequest(req: Request, env: {
  REVIEW_WEBHOOK_SECRET?: string;
  SITE_URL?: string;
  RESEND_API_KEY?: string;
  ADMIN_NOTIFICATION_EMAIL?: string;
  EMAIL_FROM?: string;
}): Promise<Response> {
  if (req.method !== "POST") {
    return new Response(null, { status: 405 });
  }

  const providedSecret = req.headers.get("x-webhook-secret");
  if (
    !env.REVIEW_WEBHOOK_SECRET ||
    !providedSecret ||
    providedSecret !== env.REVIEW_WEBHOOK_SECRET
  ) {
    return jsonResponse(401, { error: "unauthorized" });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse(400, { error: "invalid JSON body" });
  }

  const validation = validateWebhookPayload(body);
  if (!validation.ok) {
    return jsonResponse(400, { error: validation.reason });
  }

  const { payload } = validation;

  if (payload.type !== "INSERT" || payload.record === null) {
    // Well-formed payload, just not an event we notify about (UPDATE,
    // DELETE, or an INSERT payload with no record). Acknowledge with 2xx
    // so the webhook delivery isn't retried.
    return jsonResponse(200, { skipped: true });
  }

  if (
    !env.SITE_URL ||
    !env.RESEND_API_KEY ||
    !env.ADMIN_NOTIFICATION_EMAIL ||
    !env.EMAIL_FROM
  ) {
    logSafe("error", {
      reviewId: payload.record.id,
      error: "missing required environment configuration",
    });
    return jsonResponse(500, { error: "server misconfigured" });
  }

  const adminUrl = `${env.SITE_URL.replace(/\/+$/, "")}/admin/reviews`;
  const { subject, html, text } = buildEmailContent({
    authorName: payload.record.author_name,
    rating: payload.record.rating,
    createdAt: payload.record.created_at,
    adminUrl,
  });

  const idempotencyKey = buildIdempotencyKey(payload.record.id);

  try {
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: env.ADMIN_NOTIFICATION_EMAIL,
        subject,
        html,
        text,
      }),
    });

    if (!resendResponse.ok) {
      logSafe("error", {
        reviewId: payload.record.id,
        error: `Resend responded with HTTP ${resendResponse.status}`,
      });
      return jsonResponse(502, { error: "failed to send notification" });
    }

    const resendBody = (await resendResponse.json().catch(() => null)) as
      | { id?: unknown }
      | null;

    logSafe("log", {
      reviewId: payload.record.id,
      messageId: resendBody?.id,
    });

    return jsonResponse(200, { sent: true });
  } catch (error) {
    logSafe("error", {
      reviewId: payload.record.id,
      error: error instanceof Error ? error.message : "unknown error calling Resend",
    });
    return jsonResponse(502, { error: "failed to send notification" });
  }
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

// Deno-only wiring. Guarded so this module can also be imported from
// plain Node for local logic testing (see README.md) without crashing on
// a missing global — `typeof` never throws on an undeclared identifier.
// In the real Deno runtime, `Deno` is provided ambiently by the platform
// itself — deliberately not (re)declared here, to avoid clashing with
// Deno's own global types — so this runs there exactly as a normal
// top-level Deno.serve() call would. This repo's own Next.js TypeScript
// project excludes supabase/ entirely (see tsconfig.json), so `tsc
// --noEmit` never type-checks this file either.
if (typeof Deno !== "undefined") {
  Deno.serve((req: Request) =>
    handleRequest(req, {
      REVIEW_WEBHOOK_SECRET: Deno.env.get("REVIEW_WEBHOOK_SECRET"),
      SITE_URL: Deno.env.get("SITE_URL"),
      RESEND_API_KEY: Deno.env.get("RESEND_API_KEY"),
      ADMIN_NOTIFICATION_EMAIL: Deno.env.get("ADMIN_NOTIFICATION_EMAIL"),
      EMAIL_FROM: Deno.env.get("EMAIL_FROM"),
    }),
  );
}
