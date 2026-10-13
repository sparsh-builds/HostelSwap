# Security notes
- Phone numbers: column is locked for every API role. `reveal_contact()` hands out one at a time, max 20 new contacts/day, and notifies the seller.
- Uploads: photos 80, notes 20, avatars 6 per user. Photo paths must be inside the owner's folder.
- CSP + HSTS + Permissions-Policy in `netlify.toml`. If you add a new external service, add its domain there.
- Bot check: set `VITE_TURNSTILE_SITE_KEY` in Netlify and turn on CAPTCHA in Supabase (Auth, Bot and Abuse Protection).
- Admins: only rows in `public.admins`. Keep 2FA on GitHub, Netlify, Supabase, Brevo and your email.
