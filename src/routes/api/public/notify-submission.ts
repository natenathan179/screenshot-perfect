import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// Allows a notification to be retried for a recent submission using its row ID.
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
