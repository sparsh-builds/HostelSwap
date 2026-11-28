# HostelSwap

A small, student-run marketplace and info hub for hostel life. Sell or give away your old stuff, share notes, find lost things, check the mess menu, and keep up with hostel events, all in one place.

**Live:** https://hostelswap.netlify.app/

---

## Features

| Section | What it does |
| --- | --- |
| **Home** | Browse listings for coolers, books, mattresses, bedding, kitchen items, electronics and more. Filter by hostel and category, and search by title. A **Wanted** board lets students ask for something, with an optional date range (for example, exam week). |
| **Mess** | Today's mess menu, meal timings with a "Now / Next" marker, and important phone numbers. |
| **Events** | Hostel tournaments, club events and notices. |
| **Notes** | Upload PDF notes for juniors, and search and download what you need. |
| **Lost & found** | Post something you lost or found. Works without signing up. |
| **Me** | Your profile, your listings, saved items, chats, and notifications. |

### Highlights

- **Privacy-first contact:** seller phone numbers are never shown in public listings. Buyers reveal a number one at a time through `reveal_contact()`, with a daily cap, and the seller gets notified.
- **In-app chat** between buyer and seller.
- **Price-drop alerts** and saved items.
- **Bot protection:** optional CAPTCHA (Cloudflare Turnstile) on sign-up and sign-in.
- **Installable:** includes a web manifest and icons, so it can be added to a phone's home screen.

---

## Tech stack

- **Frontend:** [Vite](https://vitejs.dev/) with plain JavaScript modules (no framework)
- **Backend:** [Supabase](https://supabase.com/) (Postgres, Auth, Storage, Row Level Security)
- **Hosting:** [Netlify](https://www.netlify.com/)

---

## Project structure

```
index.html            App shell and the HTML for every section
src/
  main.js             App state, rendering and wiring
  sections.js         Bottom-bar sections (single source of truth)
  config.js           Hostel list and mess meal timings. Edit this to match your campus.
  items.js            Listings: create, list, delete
  auth.js             Sign-up, sign-in, OTP verification, password reset, guest mode
  account.js          Profile and account settings
  chat.js             In-app messaging
  needs.js            Wanted board
  lostfound.js        Lost & found
  extras.js           Events and notes
  info.js             Mess menu and important numbers
  captcha.js          Turnstile bot check
  supabase.js         Supabase client
  cube.js             The 3D decorative cube in each section header
  ui.js               Shared UI helpers
supabase/
  migrations/         SQL schema, run in order (001 to 011)
netlify.toml          Build settings and security headers
SECURITY.md           Security notes
ADD_A_SECTION.md      Guide to adding a new section
```

---

## Getting started

### Prerequisites

- Node.js 18 or newer
- A Supabase project (free tier is fine)

### 1. Install

```bash
npm install
```

### 2. Set environment variables

Create a `.env` file in the project root (it is git-ignored):

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key

# Optional: enables the Turnstile CAPTCHA
VITE_TURNSTILE_SITE_KEY=your-turnstile-site-key
```

The anon key is meant to be public. Real security comes from the RLS policies in the database.

### 3. Set up the database

In the Supabase dashboard, open **SQL Editor** and run the files in `supabase/migrations/` in numeric order, from `001_init.sql` through `011_guests.sql`. Each file is written to be read by a human, so check the header comment before running it.

### 4. Run locally

```bash
npm run dev
```

### 5. Build for production

```bash
npm run build      # outputs to dist/
npm run preview    # serves the production build locally
```

---

## Deployment

The repo is set up for Netlify:

- **Build command:** `npm run build`
- **Publish directory:** `dist`

Add the same `VITE_*` variables in Netlify's environment settings before deploying.

---

## Customizing for your campus

You don't need to touch the database to make the app your own:

- **Hostels:** rename or add hostels in `src/config.js`. Keep each `id` short (10 characters or fewer) and don't change it once data exists.
- **Mess timings:** edit `MEALS` in `src/config.js`, or change them from the admin dashboard.
- **New section:** follow [`ADD_A_SECTION.md`](./ADD_A_SECTION.md).

---

## Security

See [`SECURITY.md`](./SECURITY.md) for the full list. Highlights:

- Phone numbers are locked from direct API access and revealed only through a rate-limited function.
- Upload limits are enforced per user, and photo paths must sit inside the owner's folder.
- Content Security Policy, HSTS and Permissions-Policy headers are set in `netlify.toml`.
- Admin access is granted only through the `public.admins` table.

If you find a security issue, please report it privately rather than opening a public issue.

---

## Contributing

1. Fork the repo and create a branch.
2. Make your change and test it with `npm run dev`.
3. Make sure `npm run build` passes.
4. Open a pull request with a short description of what changed and why.

---

## Contact

Questions or feedback: **gargsparsh12@gmail.com**
