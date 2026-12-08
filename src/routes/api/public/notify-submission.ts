import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// Called by the externally hosted copy of the site, which cannot send email itself.
// Safe to leave public: it only emails the owner about a submission stored in the last few minutes, once.
const body = z.object({ id: z.string().uuid() });

export const Route = createFileRoute("/api/public/notify-submission")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ sent: false }, { status: 400 });
        const { canNotifyHere, notifySubmission } = await import("@/lib/submission-notify.server");
        if (!canNotifyHere()) return Response.json({ sent: false }, { status: 503 });
        return Response.json({ sent: await notifySubmission(parsed.data.id) });
      },
    },
  },
});
