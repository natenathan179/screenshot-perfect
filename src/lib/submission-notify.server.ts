// Emails the owner a copy of one stored form submission. Server-only.
import { FORM_EMAIL } from "./formsubmit";

// Sender on the subdomain enabled for Cloudflare Email Sending; the root domain's Hostinger mailbox is untouched.
const CLOUDFLARE_SENDER = { name: "Premium Peptide Labz Website", email: "forms@notify.premiumpeptidelabz.com" };

type CloudflareEmailBinding = {
  send(message: {
    from: { name: string; email: string };
    to: string;
    subject: string;
    text: string;
    replyTo?: string;
  }): Promise<{ messageId: string }>;
};

/** The Worker's `FORM_EMAIL` send_email binding (see wrangler.json), present only on the Cloudflare-hosted site. */
function cloudflareEmail(): CloudflareEmailBinding | undefined {
  const binding = (globalThis as { __env__?: Record<string, unknown> }).__env__?.["FORM_EMAIL"];
  return binding && typeof (binding as CloudflareEmailBinding).send === "function"
    ? (binding as CloudflareEmailBinding)
    : undefined;
}

export function canEmailFromCloudflare() {
  return Boolean(cloudflareEmail());
}

/** Runtime setting from the Worker env (secrets) or process.env. */
function setting(name: string): string | undefined {
  const fromWorker = (globalThis as { __env__?: Record<string, unknown> }).__env__?.[name];
  const value = typeof fromWorker === "string" ? fromWorker : process.env[name];
  return value?.trim() || undefined;
}

/** True when the owner's own mailbox password is set, so the site can send through Hostinger SMTP. */
export function canEmailViaSmtp() {
  return Boolean(setting("SMTP_PASSWORD"));
}

/** Emails a just-saved submission through the owner's Hostinger mailbox (sales@ sends to itself). */
export async function emailViaSmtp(submission: {
  kind: string;
  subject: string;
  visitorEmail: string | null;
  fields: Record<string, unknown>;
}) {
  const password = setting("SMTP_PASSWORD");
  if (!password) throw new Error("SMTP password missing");
  const username = setting("SMTP_USER") ?? FORM_EMAIL;
  const { WorkerMailer } = await import("worker-mailer");
  const mailer = await WorkerMailer.connect({
    credentials: { username, password },
    authType: ["plain", "login"],
    host: setting("SMTP_HOST") ?? "smtp.hostinger.com",
    port: 465,
    secure: true,
  });
  try {
    await mailer.send({
      from: { name: "Premium Peptide Labz Website", email: username },
      to: { name: "Premium Peptide Labz", email: FORM_EMAIL },
      subject: submission.subject,
      text: plainText(submission.kind, submission.fields),
      ...(submission.visitorEmail ? { reply: submission.visitorEmail } : {}),
    });
  } finally {
    await mailer.close().catch(() => {});
  }
}

function plainText(formType: string, fields: Record<string, unknown>) {
  const lines = Object.entries(fields)
    .filter(([label]) => label !== "_replyto")
    .map(([label, value]) => `${label}: ${String(value)}`);
  return [`Form: ${formType}`, ...lines].join("\n\n");
}

/** Emails a just-saved submission to the fixed owner address through Cloudflare Email Sending. */
export async function emailViaCloudflare(submission: {
  kind: string;
  subject: string;
  visitorEmail: string | null;
  fields: Record<string, unknown>;
}) {
  const binding = cloudflareEmail();
  if (!binding) throw new Error("Cloudflare email binding missing");
  await binding.send({
    from: CLOUDFLARE_SENDER,
    to: FORM_EMAIL,
    subject: submission.subject,
    text: plainText(submission.kind, submission.fields),
    ...(submission.visitorEmail ? { replyTo: submission.visitorEmail } : {}),
  });
}

export function canNotifyHere() {
  return Boolean(
    process.env["SUPABASE_URL"] && process.env["SUPABASE_SERVICE_ROLE_KEY"] &&
      ((process.env["RESEND_API_KEY"] && process.env["FORM_EMAIL_FROM"]) || process.env["LOVABLE_API_KEY"]),
  );
}

/**
 * Claims a fresh, not-yet-emailed submission and sends it to the fixed owner address.
 * The caller supplies only the row id, so it can never choose the recipient or content.
 */
export async function notifySubmission(id: string): Promise<boolean> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: row, error } = await supabaseAdmin
    .from("form_submissions")
    .update({ notified_at: new Date().toISOString() })
    .eq("id", id)
    .is("notified_at", null)
    .gte("created_at", new Date(Date.now() - 10 * 60 * 1000).toISOString())
    .select("id, form_type, subject, visitor_email, fields")
    .maybeSingle();
  if (error || !row) return false;

  try {
    const apiKey = process.env["RESEND_API_KEY"];
    const from = process.env["FORM_EMAIL_FROM"];
    if (apiKey && from) {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": `form-notification-${row.id}`,
        },
        body: JSON.stringify({
          from,
          to: [FORM_EMAIL],
          subject: row.subject,
          text: plainText(row.form_type, (row.fields ?? {}) as Record<string, unknown>),
          ...(row.visitor_email ? { reply_to: row.visitor_email } : {}),
        }),
        signal: AbortSignal.timeout(12000),
      });
      const result = await response.json().catch(() => null);
      if (response.ok && typeof result?.id === "string" && result.id) return true;
      throw new Error(`Resend HTTP ${response.status}`);
    }

    const { sendTemplateEmail } = await import("./email-templates/send-email");
    const result = await sendTemplateEmail("form-notification", FORM_EMAIL, {
      templateData: {
        formLabel: row.form_type,
        subject: row.subject,
        visitorEmail: row.visitor_email ?? undefined,
        fields: row.fields,
      },
      idempotencyKey: `form-notification-${row.id}`,
      ...(row.visitor_email ? { replyTo: row.visitor_email } : {}),
    });
    if (result.sent) return true;
  } catch (sendError) {
    console.warn("Owner notification email was not sent", {
      error: sendError instanceof Error ? sendError.message : "unknown",
    });
  }
  // Release the claim so the row is not recorded as emailed.
  await supabaseAdmin.from("form_submissions").update({ notified_at: null }).eq("id", row.id);
  return false;
}
