# Kits4Less catalogue import
- [x] Extract 130 relevant listings and identify gallery entries.
- [x] Obtain original images (user-uploaded kits4less_photos.zip, 133 photos, one per listing).
- [x] Import 130 products with SEO-rewritten descriptions, categories, alt text and photos (excluded 3 unrelated listings: socks, Mars Rover deposit, warehouse tip).
- [x] Keep controlled substances informational only, without cart or quote actions.
- [x] Verify imported counts, galleries, and catalogue browsing.
- [ ] Prices are placeholders (source site blocks scraping) — owner to set real prices in admin.

# Reliable visitor forms
- [x] Reproduce the contact-form delivery failure and identify the external outage.
- [x] Add private storage for contact, tracking, quote, checkout, and newsletter submissions.
- [x] Route all five form flows through validated stored submissions.
- [x] Add an admin submissions view, newest first.
- [x] Submit real test entries through all five flows, confirm storage, then remove only those entries.
- [x] Owner email notification wired into every form (best-effort after the save).
- [x] Sender domain active; test notification sent to the owner inbox from the preview.
- [x] Email relay route added for the Cloudflare-hosted site.
- [ ] Relay only answers once this project is published on Lovable (owner's decision); then test a message from the live Cloudflare site.
