import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/")({ component: Dashboard });

function Dashboard() {
  const { data } = useQuery({
    queryKey: ["admin", "counts"],
    queryFn: async () => {
      const c = async (t: "products" | "posts" | "reviews" | "form_submissions") => (await supabase.from(t).select("id", { count: "exact", head: true })).count ?? 0;
      return { products: await c("products"), posts: await c("posts"), reviews: await c("reviews"), submissions: await c("form_submissions") };
    },
  });
  const cards = [
    { k: "products", label: "Products", to: "/admin/products" as const },
    { k: "posts", label: "Blog posts", to: "/admin/posts" as const },
    { k: "reviews", label: "Reviews", to: "/admin/reviews" as const },
    { k: "submissions", label: "Visitor submissions", to: "/admin/submissions" as const },
  ];
  return (
    <div>
      <h1 className="text-3xl font-extrabold text-navy">Dashboard</h1>
      <p className="text-muted-foreground">Manage your catalogue, articles, reviews and visitor messages.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.k} to={c.to} className="rounded-xl bg-background p-6 shadow-card hover:ring-2 hover:ring-ring">
            <p className="text-sm text-muted-foreground">{c.label}</p>
            <p className="mt-1 font-display text-4xl font-black text-navy">{data ? data[c.k as keyof typeof data] : "…"}</p>
          </Link>
        ))}
      </div>
      <div className="mt-8 rounded-xl bg-background p-6 text-sm text-charcoal shadow-card">
        <p className="font-bold text-navy">Reliable inquiries</p>
        <p className="mt-1">Quote requests, checkout inquiries, contact messages, tracking requests and newsletter signups are saved under Visitor submissions.</p>
      </div>
    </div>
  );
}
