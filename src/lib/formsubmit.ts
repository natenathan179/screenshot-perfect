import { createServerFn } from "@tanstack/react-start";
import { getRequestUrl } from "@tanstack/react-start/server";
import { z } from "zod";

export const FORM_EMAIL = "sales@premiumpeptidelabz.com";

const submission = z.object({
  subject: z.string().trim().min(1).max(500),
  fields: z.record(
    z.string().regex(/^(?:[^_].*|_replyto)$/),
    z.union([z.string().max(50000), z.number().finite()]),
  ),
});

const sendForm = createServerFn({ method: "POST" })
  .inputValidator(submission)
  .handler(async ({ data: { subject, fields } }) => {
    const siteUrl = getRequestUrl().origin;
    const response = await fetch(`https://formsubmit.co/ajax/${FORM_EMAIL}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Referer: `${siteUrl}/` },
      body: JSON.stringify({
        ...fields,
        _subject: subject,
        _template: "table",
        _captcha: "false",
        _url: siteUrl,
      }),
      signal: AbortSignal.timeout(15000),
    }).catch(() => null);
    if (!response?.ok) {
      console.warn("FormSubmit request failed", { status: response?.status ?? "network error" });
      return false;
    }
    const result = (await response.json().catch(() => null)) as {
      success?: unknown;
      message?: unknown;
    } | null;
    const accepted = result?.success === true || result?.success === "true";
    const needsActivation =
      typeof result?.message === "string" && /activat|confirm your email/i.test(result.message);
    if (!accepted || needsActivation) {
      console.warn("FormSubmit rejected a submission", { needsActivation });
      return false;
    }
    return true;
  });

export async function submitForm(subject: string, fields: Record<string, string | number>) {
  if (!(await sendForm({ data: { subject, fields } }))) {
    throw new Error("The email service did not accept the submission.");
  }
}
