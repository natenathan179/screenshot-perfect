import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Inbox, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/submissions")({
  head: () => ({ meta: [{ title: "Visitor Submissions | PeptideLabs Admin" }, { name: "robots", content: "noindex" }] }),
  component: Submissions,
});

function fieldValue(value: unknown) {
  if (value == null) return "—";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function Submissions() {
  const { data = [], isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["admin", "form-submissions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("form_submissions")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy">Visitor submissions</h1>
          <p className="text-muted-foreground">Contact messages, inquiries, tracking requests and newsletter signups, newest first.</p>
        </div>
        <button
          onClick={() => refetch()}
          className="flex items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />Refresh
        </button>
      </div>
      <p className="mt-3 rounded-lg bg-ice px-4 py-3 text-sm text-charcoal">
        Every submission is saved here, even while owner email notifications are unavailable.
      </p>
      {isLoading ? <p className="mt-8 text-muted-foreground">Loading submissions…</p> : null}
      {error ? <p role="alert" className="mt-8 text-destructive">Could not load submissions. Please refresh and try again.</p> : null}
      {!isLoading && !error && data.length === 0 ? (
        <div className="mt-8 rounded-xl bg-background p-10 text-center shadow-card">
          <Inbox className="mx-auto h-10 w-10 text-brand" />
          <p className="mt-3 font-bold text-navy">No submissions yet</p>
          <p className="text-sm text-muted-foreground">New visitor messages will appear here.</p>
        </div>
      ) : null}
      <div className="mt-6 space-y-4">
        {data.map((row) => (
          <article key={row.id} className="rounded-xl bg-background p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="rounded-full bg-ice px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-navy">{row.form_type}</span>
                <h2 className="mt-2 text-lg font-bold text-navy">{row.subject}</h2>
                {row.visitor_email ? <a className="text-sm text-brand underline" href={`mailto:${row.visitor_email}`}>{row.visitor_email}</a> : null}
              </div>
              <time className="text-xs text-muted-foreground" dateTime={row.created_at}>{new Date(row.created_at).toLocaleString()}</time>
            </div>
            <dl className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
              {Object.entries(row.fields as Record<string, unknown>).filter(([key]) => key !== "_replyto").map(([key, value]) => (
                <div key={key} className={key === "Message" || key === "Products" ? "sm:col-span-2" : ""}>
                  <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{key}</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-charcoal">{fieldValue(value)}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}
