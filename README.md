# Screenshot Perfect

Implement exactly the screenshot and nothing else

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/88f292ef-1f63-478f-ab98-7605a1f94368).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Cloudflare form email

The Worker stores form entries in the admin Submissions inbox and sends notifications to `sales@premiumpeptidelabz.com` directly through Resend.

1. Verify a sending subdomain in [Resend](https://resend.com/domains) using the DNS records it provides. Keep the Hostinger mailbox records on the root domain.
2. In the live Cloudflare Worker's settings, add `RESEND_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` as runtime secrets, and set `SUPABASE_URL` and `FORM_EMAIL_FROM` as runtime variables. Use a sender on the verified domain for `FORM_EMAIL_FROM`.
3. Deploy through GitHub. Submit a test from the live contact page and confirm it reaches the sales inbox.
