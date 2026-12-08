import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FORM_KINDS, submitForm } from "./formsubmit";

const { fromMock, insertMock, sendMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  insertMock: vi.fn(),
  sendMock: vi.fn(),
}));

vi.mock("./email-templates/send-email", () => ({ sendTemplateEmail: sendMock }));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (schema: { parse: (input: unknown) => unknown }) => ({
      handler: (handler: (input: { data: unknown }) => unknown) =>
        ({ data }: { data: unknown }) => handler({ data: schema.parse(data) }),
    }),
  }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: fromMock }),
}));

beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://database.example");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-test-key");
  insertMock.mockResolvedValue({ error: null });
  sendMock.mockResolvedValue({ sent: true });
  fromMock.mockReturnValue({ insert: insertMock });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("form submission storage", () => {
  it.each(FORM_KINDS)("stores a validated %s submission", async (kind) => {
    await submitForm(kind, `${kind} test`, {
      Message: "Website test",
      _replyto: "visitor@example.com",
    });

    expect(fromMock).toHaveBeenCalledWith("form_submissions");
    expect(insertMock).toHaveBeenCalledWith({
      id: expect.any(String),
      form_type: kind,
      subject: `${kind} test`,
      visitor_email: "visitor@example.com",
      fields: { Message: "Website test", _replyto: "visitor@example.com" },
    });
  });

  it("rejects an invalid reply address before storing", async () => {
    await expect(
      submitForm("contact", "Contact test", { Message: "Hello", _replyto: "not-an-email" }),
    ).rejects.toThrow("Invalid reply email.");
    expect(insertMock).not.toHaveBeenCalled();
  });

  it("reports a storage failure instead of showing success", async () => {
    insertMock.mockResolvedValue({ error: { message: "database unavailable" } });

    await expect(submitForm("contact", "Contact test", { Message: "Hello" })).rejects.toThrow(
      "Submission storage unavailable.",
    );
  });

  it("emails each saved submission to the owner inbox with the visitor as reply-to", async () => {
    await submitForm("contact", "Contact test", { Message: "Hello", _replyto: "visitor@example.com" });

    expect(sendMock).toHaveBeenCalledTimes(1);
    expect(sendMock).toHaveBeenCalledWith(
      "form-notification",
      "sales@premiumpeptidelabz.com",
      expect.objectContaining({ replyTo: "visitor@example.com" }),
    );
  });

  it("still saves the submission when the owner email cannot be sent", async () => {
    sendMock.mockRejectedValue(new Error("domain_not_verified"));

    await expect(submitForm("contact", "Contact test", { Message: "Hello" })).resolves.toBeUndefined();
    expect(insertMock).toHaveBeenCalledTimes(1);
  });

  it("does not email the owner when the submission was not saved", async () => {
    insertMock.mockResolvedValue({ error: { message: "database unavailable" } });

    await expect(submitForm("contact", "Contact test", { Message: "Hello" })).rejects.toThrow();
    expect(sendMock).not.toHaveBeenCalled();
  });
});
