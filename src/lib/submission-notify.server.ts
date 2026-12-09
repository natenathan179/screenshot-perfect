// Emails the owner a copy of one stored form submission. Server-only.
import { FORM_EMAIL } from "./formsubmit";

function plainText(formType: string, fields: Record<string, unknown>) {
  const lines = Object.entries(fields)
    .filter(([label]) => label !== "_replyto")
    .map(([label, value]) => `${label}: ${String(value)}`);
  return [`Form: ${formType}`, ...lines].join("\n\n");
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
