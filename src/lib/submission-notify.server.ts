// Emails the owner a copy of one stored form submission. Server-only.
import { FORM_EMAIL } from "./formsubmit";

/** True when this runtime holds the credentials needed to send (Lovable hosting, not the Cloudflare copy). */
export function canNotifyHere() {
  return Boolean(process.env["LOVABLE_API_KEY"] && process.env["SUPABASE_SERVICE_ROLE_KEY"]);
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
