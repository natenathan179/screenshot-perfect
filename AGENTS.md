<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Public catalogue reads (products, posts, reviews) go through server functions in src/lib/catalog.functions.ts with a publishable client, so pages SSR for SEO; admin writes use the browser client under RLS restricted by public.user_roles and public.has_role. The first registered account is bootstrapped as admin; later accounts need an explicitly assigned admin role.
- Uploaded media lives in the private "media" bucket and is referenced by long-lived signed URLs stored on the row, because the workspace blocks public buckets.
- All site forms (inquiry, cart checkout, contact, tracking, newsletter) validate and save through src/lib/formsubmit.ts into public.form_submissions, readable only by admins; there is no online payment. Each saved submission is then emailed to the owner: by the server through Lovable Emails or Resend where those credentials exist (src/lib/submission-notify.server.ts), otherwise from the visitor's browser through Web3Forms (key in src/lib/formsubmit.ts), because the live Cloudflare Worker cannot send email (Hostinger SMTP sits behind Cloudflare and Cloudflare Email Sending rejected the domain). A failed email must never fail the form, because the stored row is the source of truth.
