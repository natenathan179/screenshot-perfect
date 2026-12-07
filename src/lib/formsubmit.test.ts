import { afterEach, describe, expect, it, vi } from "vitest";
import { submitForm } from "./formsubmit";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (schema: { parse: (input: unknown) => unknown }) => ({
      handler: (handler: (input: { data: unknown }) => unknown) =>
        ({ data }: { data: unknown }) => handler({ data: schema.parse(data) }),
    }),
  }),
}));

vi.mock("@tanstack/react-start/server", () => ({
  getRequestUrl: () => new URL("https://store.example/contact"),
}));

afterEach(() => vi.unstubAllGlobals());

describe("form submission", () => {
  it.each([true, "true"])("forwards a confirmed submission (%s)", async (success) => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ success }));
    vi.stubGlobal("fetch", fetchMock);

    await submitForm("Contact form", { Message: "Order question", _replyto: "visitor@example.com" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, request] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://formsubmit.co/ajax/sales@premiumpeptidelabz.com");
    expect(request.headers.Referer).toBe("https://store.example/");
    expect(JSON.parse(request.body)).toMatchObject({
      Message: "Order question",
      _replyto: "visitor@example.com",
      _subject: "Contact form",
      _url: "https://store.example",
    });
  });

  it.each([
    ["an explicit failure", () => Response.json({ success: "false" })],
    ["a pending activation", () => Response.json({ success: "true", message: "This form needs activation." })],
    ["an unconfirmed response", () => Response.json({})],
    ["a non-JSON response", () => new Response("<html>Unavailable</html>")],
    ["an HTTP error", () => Response.json({ success: true }, { status: 503 })],
  ] as const)("fails on %s", async (_description, response) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response()));

    await expect(submitForm("Contact form", { Message: "Order question" })).rejects.toThrow(
      "The email service did not accept the submission.",
    );
  });
});
