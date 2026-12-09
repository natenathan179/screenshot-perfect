import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FORM_KINDS, submitForm } from "./formsubmit";

const { fromMock, insertMock, sendMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  insertMock: vi.fn(),
  sendMock: vi.fn(),
}));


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
  sendMock.mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", sendMock);
  vi.stubEnv("LOVABLE_API_KEY", "");
  vi.stubEnv("RESEND_API_KEY", "");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  fromMock.mockReturnValue({ insert: insertMock });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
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

  it("emails the saved submission to the owner through Web3Forms", async () => {
    sendMock.mockResolvedValue({ ok: true, json: async () => ({ success: true }) });

    await submitForm("quote", "Quote test", { Name: "Ada", Message: "Hello", _replyto: "visitor@example.com" });

    expect(insertMock).toHaveBeenCalledTimes(1);
    expect(sendMock).toHaveBeenCalledTimes(1);
    const [url, init] = sendMock.mock.calls[0]!;
    expect(url).toBe("https://api.web3forms.com/submit");
    expect(JSON.parse(init.body)).toEqual({
      access_key: "5748b9c0-fab7-4eec-b8bc-b08da2c185f9",
      subject: "Quote test",
      from_name: "Premium Peptide Labz Website",
      replyto: "visitor@example.com",
      Form: "quote",
      Name: "Ada",
      Message: "Hello",
    });
  });

  it("still shows success when the owner email cannot be sent", async () => {
    sendMock.mockRejectedValue(new Error("network down"));

    await expect(submitForm("contact", "Contact test", { Message: "Hello" })).resolves.toBeUndefined();
    expect(insertMock).toHaveBeenCalledTimes(1);
  });

  it("does not email the owner when the submission was not saved", async () => {
    insertMock.mockResolvedValue({ error: { message: "database unavailable" } });

    await expect(submitForm("contact", "Contact test", { Message: "Hello" })).rejects.toThrow();
    expect(sendMock).not.toHaveBeenCalled();
  });
});
