import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const FORM_EMAIL = "sales@premiumpeptidelabz.com";

export const FORM_KINDS = ["contact", "tracking", "quote", "checkout", "newsletter"] as const;
export type FormKind = (typeof FORM_KINDS)[number];

const submission = z.object({
  kind: z.enum(FORM_KINDS),
  subject: z.string().trim().min(1).max(500),
  fields: z
    .record(
      z.string().trim().min(1).max(100),
      z.union([z.string().max(50000), z.number().finite()]),
    )
    .refine((fields) => Object.keys(fields).length <= 30, "Too many fields"),
});

function publicClient() {
  // Public values remain available on deployed workers even without runtime env configuration.
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Backend configuration missing.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

const saveForm = createServerFn({ method: "POST" })
  .inputValidator(submission)
  .handler(async ({ data }) => {
    const candidate = data.fields["_replyto"] ?? data.fields["Email"] ?? data.fields["email"];
    const email = typeof candidate === "string" ? candidate.trim() : "";
    const parsedEmail = z.string().email().max(320).safeParse(email);
    if (email && !parsedEmail.success) throw new Error("Invalid reply email.");

    const id = crypto.randomUUID();
    const visitorEmail = parsedEmail.success ? parsedEmail.data : null;
    const { error } = await publicClient().from("form_submissions").insert({
      id,
      form_type: data.kind,
      subject: data.subject,
      visitor_email: visitorEmail,
      fields: data.fields,
    });
    if (error) {
      console.warn("Form submission could not be saved", { kind: data.kind, error: error.message });
      throw new Error("Submission storage unavailable.");
    }

    // The saved row is the source of truth; the owner email is best-effort and never fails the form.
    let emailed = false;
    try {
      const { canNotifyHere, notifySubmission } = await import("./submission-notify.server");
      if (canNotifyHere()) emailed = await notifySubmission(id);
    } catch (notifyError) {
      console.warn("Owner notification email was not sent", {
        kind: data.kind,
        error: notifyError instanceof Error ? notifyError.message : "unknown",
      });
    }
    return { saved: true as const, emailed };
  });

// Web3Forms access key for FORM_EMAIL. Public by design: it can only send to the inbox it was created for.
const WEB3FORMS_ACCESS_KEY = "5748b9c0-fab7-4eec-b8bc-b08da2c185f9";

/**
 * Emails the owner a copy of a saved submission from the visitor's browser through Web3Forms.
 * The live Cloudflare Worker cannot send email itself, so this is how the sales inbox is notified.
 */
async function emailOwnerFromBrowser(kind: FormKind, subject: string, fields: Record<string, string | number>) {
  const { _replyto: replyTo, ...visible } = fields;
  const response = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      access_key: WEB3FORMS_ACCESS_KEY,
      subject,
      from_name: "Premium Peptide Labz Website",
      ...(replyTo ? { replyto: String(replyTo) } : {}),
      Form: kind,
      ...visible,
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) throw new Error(`Web3Forms HTTP ${response.status}`);
}

export async function submitForm(
  kind: FormKind,
  subject: string,
  fields: Record<string, string | number>,
) {
  const result = await saveForm({ data: { kind, subject, fields } });
  if (result.emailed) return;
  try {
    await emailOwnerFromBrowser(kind, subject, fields);
  } catch (error) {
    console.warn("Owner email could not be sent; the submission is saved in the admin inbox", error);
  }
}
