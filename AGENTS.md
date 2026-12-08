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
- All site forms (inquiry, cart checkout, contact, tracking, newsletter) validate and save through src/lib/formsubmit.ts into public.form_submissions, readable only by admins; there is no online payment. Each saved submission also triggers a best-effort owner notification through Lovable Emails (src/lib/submission-notify.server.ts): sent directly where email credentials exist, otherwise via the public relay route /api/public/notify-submission on the Lovable-published copy, because the live site is hosted on Cloudflare without those credentials; the relay accepts only a row id and emails only the fixed owner address; a failed send must never fail the form, because the stored row is the source of truth.
