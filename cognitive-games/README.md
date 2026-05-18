# Cognitive Games You Can Play When Bored

MVP scaffold for the PRD: two cognitive games (Reaction Time, Shape Sorting), free local play, paid competitive mode with monthly leaderboards and prize pots, email OTP auth, Stripe checkout, and an admin dashboard with three managed banner slots.

Built with **Next.js 14 (App Router) + TypeScript + Tailwind + Prisma**. SQLite for dev; swap to Postgres for prod.

---

## Quick start

```bash
# 1. Install
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env — at minimum set SESSION_SECRET and ADMIN_EMAILS.
# Leave RESEND_API_KEY blank in dev: OTP codes will print to the server console.

# 3. Create the database
npx prisma db push
npm run seed

# 4. Run
npm run dev
```

App runs at <http://localhost:3000>.

### First admin login

1. Put your email in `ADMIN_EMAILS` in `.env`.
2. Visit `/login`, enter your email + a username.
3. Find the 6-digit OTP code in your terminal (dev mode) or inbox.
4. After verifying, you're logged in as admin — open `/admin` and `/admin/banners`.

---

## Stripe setup

Test mode is fine.

```bash
# Get keys from https://dashboard.stripe.com/test/apikeys
STRIPE_SECRET_KEY=sk_test_…
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_…

# In a second terminal, forward webhook events to the dev server:
stripe listen --forward-to localhost:3000/api/stripe/webhook

# Stripe CLI prints a `whsec_…` secret — paste into STRIPE_WEBHOOK_SECRET.
```

Use card `4242 4242 4242 4242` with any future expiry / CVC to simulate a successful payment.

### What the webhook does

When `checkout.session.completed` fires, it (in a transaction):

1. Marks the `Payment` row as `succeeded`
2. Credits **5 attempts** to that user, that game, that month (`AttemptBalance`)
3. Adds **\$0.30** to that game's `MonthlyPot.prizeAmount`
4. Records **\$0.70** as platform fee
5. Emails a receipt (logged to console in dev)

Replays from Stripe are idempotent: the handler bails if the Payment row is already marked succeeded.

---

## Email

In dev, leave `RESEND_API_KEY` blank — every email (OTP code, receipt) prints to the server console.

For production, set `RESEND_API_KEY` (or swap `lib/email.ts` for your provider) and `EMAIL_FROM`.

---

## Routes

### Public

| Route | Notes |
|---|---|
| `/` | Landing page with hero, How It Works, game cards, leaderboards, pots, three banner slots |
| `/games/reaction-time` | Game page (free + competitive) |
| `/games/shape-sorting` | Game page (free + competitive) |
| `/login` | Email + OTP login |
| `/account` | Attempts by game, payment history |
| `/pay/success`, `/pay/cancel` | Stripe redirect targets |

### Admin

| Route | Notes |
|---|---|
| `/admin` | Pots, recent payments, users, top scores. Mark winner paid, ban users, remove suspicious scores. |
| `/admin/banners` | Upload, activate, replace, and delete banners per slot. |

### API

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/request-otp` | Send a 6-digit OTP (rate limited) |
| POST | `/api/auth/verify-otp` | Verify, create account if needed, set session cookie |
| GET  | `/api/auth/me` | Current user (or null) |
| POST | `/api/auth/logout` | Destroy session |
| POST | `/api/stripe/checkout` | Create Checkout Session for $1 / 5 attempts |
| POST | `/api/stripe/webhook` | Credit attempts + grow pot on `checkout.session.completed` |
| POST | `/api/games/:slug/start` | Mint a signed session token for a competitive attempt |
| POST | `/api/games/:slug/submit` | Submit a score (free or competitive) |
| GET  | `/api/attempts` | Current user's attempts per game for this month |
| GET  | `/api/leaderboard/:slug` | Ranked entries (+ current user's rank) |
| GET  | `/api/pot/:slug` | Current pot, paid entries, top player |
| GET  | `/api/banners` | Active banners by slot |
| GET, POST | `/api/admin/banners` | Admin only: list / upload |
| PATCH, DELETE | `/api/admin/banners/:id` | Admin only: toggle / update / delete |
| GET, PATCH | `/api/admin/users` | Admin only: list / ban / promote |
| GET | `/api/admin/payments` | Admin only |
| GET | `/api/admin/scores` | Admin only |
| DELETE | `/api/admin/scores/:id` | Admin only: remove suspicious leaderboard entry |
| GET, PATCH | `/api/admin/pots` | Admin only: finalize / mark winner paid |

---

## Anti-cheat — what's implemented (PRD §14)

- **Server-side score validation**: rejects reaction times <100ms or >5s; rejects shape-sorting times <3s or scores that don't match `rawTime + 2s × mistakes`.
- **Game session tokens**: HMAC-signed, user+game scoped, 10-min expiry. Required for competitive submissions.
- **Attempt accounting**: failed competitive attempts still consume an attempt (PRD §7.4 & §8.5).
- **Email verification** required for paid play; rate-limiting on OTP & verify.
- **Admin review before payout**: pots have an explicit `finalized` → `paid` lifecycle, with a "remove suspicious score" action.

Future work (PRD §14 "Future protections"): device fingerprinting, CAPTCHA, replay validation. Skeleton hooks exist in `GameAttempt` (`sessionToken`, `startedAt`, `endedAt`) for replay analysis.

---

## Data model summary

All PRD §16 models present in `prisma/schema.prisma`:

- `User`, `Session`, `Otp`
- `Payment` (with `gameType`, `platformFee`, `potContribution`, `competitionMonth`)
- `AttemptBalance` (per user / game / month)
- `GameAttempt` (every play, free or competitive)
- `LeaderboardEntry` (materialized "best of" per user / game / month)
- `MonthlyPot` (per game / month, with status lifecycle)
- `AdvertisementBanner` (per slot, with active state, image URL, optional click-through)

Money values are stored in **cents** (integers) — never floats.

---

## Project layout

```
app/
  api/               # all API routes
  games/             # game pages
  admin/             # admin dashboard + banners
  account/           # signed-in user page
  login/             # email OTP flow
  pay/               # Stripe redirect pages
  page.tsx           # landing
  layout.tsx
  globals.css
components/
  ReactionTimeGame.tsx
  ShapeSortingGame.tsx
  GameClient.tsx     # competitive flow wrapper
  BannerSlot.tsx
  PotCard.tsx
  GameCard.tsx
  LeaderboardTable.tsx
  Nav.tsx
  admin/             # admin-only client components
lib/
  prisma.ts          # singleton Prisma client
  auth.ts            # session, OTP hashing, requireUser / requireAdmin
  email.ts           # provider abstraction (dev: console)
  stripe.ts
  rateLimit.ts       # in-memory token bucket
  gameToken.ts       # HMAC-signed competitive session tokens
  games.ts           # game metadata, pricing constants, validators
  format.ts          # money / date helpers
  api.ts             # jsonError / ok helpers
prisma/
  schema.prisma
scripts/
  seed.ts            # admin user + initial monthly pots
public/
  banners/uploads/   # uploaded banner images live here
```

---

## Deployment notes

- Set `DATABASE_URL` to a Postgres URL (e.g., Neon, Supabase, Railway).
- `npx prisma migrate deploy` instead of `db push` for prod.
- For image uploads in serverless environments, point `app/api/admin/banners` at object storage (S3, R2) instead of `public/banners/uploads/`.
- The in-memory rate limiter and game-token store assume a single instance. For multi-instance prod, back them with Redis.
- Update `NEXT_PUBLIC_APP_URL` so Stripe redirects use the right origin.

---

## What's in MVP scope vs deferred

✅ **Must Have (PRD §17)** — all implemented:
landing, both games, free local play, accounts + email OTP, Stripe checkout, $1 / 5 attempts per game, unlimited packs, monthly leaderboards + pots, $0.30/$0.70 split, winner full-pot logic, email confirmation, admin dashboard, three banner placements, admin banner management.

🟡 **Should Have** — partially implemented:
remaining-attempts indicator (yes), admin score review before payout (yes), suspicious score detection (yes, threshold-based), past winners page (not yet), share score button (not yet), banner click tracking (not yet).

⏳ **Could Have** — deferred (PRD §17 explicit deferral).
