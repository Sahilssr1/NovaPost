# Kalavix (repo name: NovaPost)

Indian-first design and marketing platform, live at **https://kalavix.in** (admin: **admin.kalavix.in**).
Users pick a template (festival wishes, shop offers, invites, stories, reels), edit it in a Canva-style
editor, and download it with credits. Hindi + English UI.

## Working with the owner
- The owner is not a developer. Explain in simple English, step by step, with **exact commands to copy**.
  Server commands go in `bash` blocks; Windows commands in `powershell` blocks.
- Never ask them to paste passwords, API keys or secrets into chat. They edit `.env` files themselves.
- **Commit and push only when they say so** ("push it"). Commits go straight to `main`.
- After pushing, always give the server update steps (see Deploy) and say whether a database step is needed.

## Stack
Next.js 15 (App Router) · React 19 · TypeScript · Tailwind v4 · Prisma 6 + **SQLite** · zod · jose (JWT sessions)
· Konva editor · lucide-react · Razorpay · nodemailer (SMTP) · mediabunny (MP4) · qrcode.

## Layout
- `src/app/(site)/…` public site + user dashboard (`/dashboard/*`: designs, credits, subscription, settings…)
- `src/app/(app)/editor/[id]` the editor · `src/app/admin/(panel)/…` admin (served on the admin subdomain)
- `src/app/api/…` route handlers (use `handler`, `ok`, `parseBody`, `apiUser`, `apiStaff` from `src/lib/http.ts`)
- `src/components/editor/` editor: `Editor.tsx` (top bar, Download modal), `Canvas.tsx`, `LeftPanel.tsx`,
  `Properties.tsx`, `export.ts` (PNG/JPG/PDF/MP4/WebM), `QrPanel.tsx`, `store.ts` (zustand)
- `src/lib/` server logic: `auth.ts`, `credits.ts`, `plans.ts`, `tiers.ts`, `razorpay.ts`, `mail.ts`, `templates.ts`
- `src/lib/design/` design document types (`types.ts`, zod), generator, QR (`qr.ts`), formats
- `prisma/schema.prisma`; `prisma/catalog.ts` (plans + credit packs); one-time migration scripts in `prisma/*.ts`
- `deploy/` Nginx snippets + backup script · `DEPLOY.md` first-time server setup

## Key product rules
- **Credits:** browsing/editing/saving is free; downloads cost credits. Users have bought/bonus credits
  (never expire) + monthly plan credits (used first, reset monthly). Prices are editable in Admin → Settings.
- **Background remover:** our own container (`remover/`, service `remover` in compose.yml; IS-Net model, one photo at a time, queue of 4, model
  leaves the memory after 5 idle minutes). `src/lib/remover.ts` calls it at `REMOVER_URL`; empty = button hidden. `chargeCredits` takes the
  price (`removeBg`, Admin → Settings) only when the result is saved. Turning it on doesn't show the AI tab.
- **Template tiers:** ESSENTIALS 1 · PREMIUM 3 · EXCLUSIVE 5 · CORPORATE 8 credits. A plan includes tiers up to
  `limits.includedTier` (Free/Lite: Essentials, Plus: Premium, Pro: Exclusive, Premium plan: Corporate);
  included tiers cost the standard 1 credit. `isPremium` is kept in step with `tier` for old code.
- **Plans:** Free ₹0 · Lite ₹99 · Plus ₹199 · Pro ₹499 · Premium ₹999 per month (yearly ≈ 10×). Not auto-renewing.
- **Credit packs:** 25/₹19 · 75/₹49 · 175/₹99 · 400/₹199 (one-time).
- Video download = video price (5); same download again within 24 h is free.
- **Payments:** Razorpay orders → `/api/payments/verify` + webhook `/api/payments/webhook`; `markPaymentPaid`
  handles plans and packs. Live keys only on the server; local dev uses `rzp_test_` keys in `.env.local`.
- **Refunds:** a full refund in Razorpay (`refund.processed` webhook, must be ticked in the dashboard) ends the plan time or takes
  the credits back (`markPaymentRefunded`), never below zero. A part refund there changes nothing. Admins refund in Admin → Subscriptions →
  Payments (`src/lib/refund.ts`): Razorpay is asked first, one idempotency key per opened box, taken credits are kept in the activity log. PAID/REFUNDED never flip back.
- **Tax invoices** (`src/lib/invoice.ts`, `Invoice` table): one per payment, made right after `markPaymentPaid` (or when first opened, if that failed),
  mailed as a link. `Invoice.data` is a copy of everything printed: never change or delete a row. Numbers `KLV/2026-27/001` run on without gaps per
  financial year (`withLock("invoice")`). Prices include 18% GST: Bihar = CGST + SGST, other states = IGST (`splitGst`). The page and the PDF are
  one drawing, `drawInvoice` in `src/lib/invoice-doc.ts`. The company's CIN/PAN/GSTIN are in `seller()`; only the city is printed (owner's choice, no office address).
  The customer's state is asked once before the first payment (`UserProfile.billing`, `BillingForm.tsx`; order route answers 428 until then).
  Only the buyer (`/invoice/<paymentId>`) and full admins can open one. Payments from before invoices (`paidAt` empty) have none.
- **Brand kits** (`/dashboard/brand`, `src/lib/brand.ts`, `src/components/brand/`): logos, palettes, fonts, voice, photos, graphics and guidelines in
  `BrandKit.assets`, saved while typing. The editor's Brand tab applies them (`brand-apply.ts`, colours through `src/lib/design/brand-colors.ts`,
  which keeps texts readable). Brand templates are designs with `Design.brandTemplate`; "Use" opens a copy.
- **Sessions:** 30-day JWT cookie, re-checked against the DB on each request; `User.sessionsValidAfter`
  signs out other devices after a password reset/change (`restartSessions`). Logging out ends that one login (`RevokedSession`).
- **Email:** SMTP via `src/lib/mail.ts` (`SMTP_*`, `MAIL_FROM`). Without SMTP, dev prints emails to the console.
- **Support inbox:** Admin → Messages (full admins) reads the support mailbox over IMAP (`src/lib/mailbox.ts`, `IMAP_*`, by default the SMTP mailbox).
  Nothing is stored in our database: read/answered/sent live in the mailbox. The receiver of a reply always comes from the email itself. HTML emails
  are only shown through `lockedPage` in a sandboxed iframe (no scripts, nothing loaded from the internet). Never show email HTML any other way.
- **Theme:** light/dark/system, stored per device in localStorage (`kx-theme`). Dark mode is done mostly by
  overrides in `src/app/globals.css` (`.dark .bg-white` etc.); new colours may need a dark override there.
- **Creators:** users apply (`/dashboard/creator`), admin approves (Admin → Creators), creators submit designs made
  from a blank page (not from someone else's template) → `PENDING_REVIEW` → staff publish with a tier (Admin → Creator
  review). The first charged download of a template by each user with ≥1 PAID payment (never the creator) earns the tier's rate, but at
  most `sharePercent` (40) of what the credits used were worth (`creditsValuePaise`; free credits = ₹0). `CreatorEarning`, held `holdDays` (30), paid monthly by UPI once ≥ ₹500 (Admin → Creator
  payouts, records the UTR). Rates live in the Setting `creators` (`src/lib/creator-rules.ts`, `src/lib/creators.ts`).
  Refunds: Admin → Creator payouts → "Refunded a customer?" sets unpaid earnings to VOID. Payouts can hold back tax (`tdsPaise`).
  Submitting copies the creator's pictures to `uploads/templates/creators` (`src/lib/creator-files.ts`). Copies of shared designs carry
  `page.templateId = "shared:<id>"` (`SHARED_MARK`) and can't be submitted. Creator designs go live only through Creator review (`publishBlock`).
  Texts (en + hi) in `src/lib/i18n-creator.ts`.
- **Variant engine** (`src/lib/design/variants.ts`, Admin → Templates → ⋮ → Make variants): one master → colourways
  (OKLCH hue turn of the main colour family; accents like gold, neutrals and photos stay) × sizes (composition scaled +
  centred, backgrounds/frames stretch, edge strips pinned) × languages (AI translation via `translatePosterTexts`, script
  fonts, fit text). Variants link to the master (`variantOfId` + unique `variantKey`), so re-runs skip existing ones.
  Bump `VARIANT_ENGINE_VERSION` when the rules change (cached previews). Language variants need `ANTHROPIC_API_KEY`.
- **Landing page** (signed-out `/`): scroll story in `src/components/marketing/story/` (StoryLanding.tsx + story.css).
  The previous hero is kept in `ClassicHero.tsx`: `LANDING_DESIGN=classic` in `.env` brings it back; `/?design=classic`
  previews it. Git tag `landing-classic-2026-12-17` = the last commit with only the old design.
  Card photos: free Pexels photos in `public/landing/*.jpg`, listed in `story/showcase.ts` (swap a file to change a card).
- **Feature switches** in `src/lib/features.ts`: `aiDesign` (off) hides the AI Design page + all its links
  (navbar, footer, app menu, home tile → shows a UPI QR tile instead, sitemap). Turn on once AI is set up.
- **PSD / SVG importer** (Admin → Templates → Import PSD / SVG, `src/components/admin/ImportStudio.tsx`): the file is
  read in the admin's browser (`src/lib/design/import/{psd,svg,common}.ts`, PSD via `ag-psd`). Text layers → editable
  text (fonts matched to ours, unknown fonts → Poppins/Mukta + a warning), plain rect/ellipse shapes → shapes, everything
  else → PNG (PSD) or cropped SVG art (SVG) uploaded via `/api/admin/import/asset` (staff only, 14 MB). Creates a DRAFT
  plus a thumbnail. Layers named Logo/Photo become replaceable placeholders; phone/website/email text gets brand roles.
  Bulk: pick or drop several files; one set of size/category/festival/industry/language/tier applies to all, titles come
  from file names (editable), files import one by one with their own status (failed ones can be retried).
- **Admin template list, bulk bar:** Make live / Back to draft / Remake previews / Set tier (up to 100 per page). "Make live" checks
  that every `/uploads/` picture of a design exists and holds back broken ones. `makeThumbnail` (`src/lib/design/import/thumbnail.ts`)
  puts pictures and Google Fonts inside the SVG and fails if a picture is missing, so half-empty thumbnails are never saved.
- **Long lists** (`src/components/ui/Paged.tsx`): every list scrolls in its own box (`ScrollBox`, `STICKY_HEAD`) with `SearchBox` and `Pager`. Admin lists that
  can get very long are searched on the server (`useServerList` + `listQuery`/`listPage` in `src/lib/admin-list.ts`, POST so emails stay out of addresses);
  short ones in the browser (`usePaged`); a customer's own history uses `PagedRows`. Use these for every new list.
- **Season:** `src/lib/seasonal.ts` picks Trending, Just added, the hero chip and the search hint from the coming festivals (India
  dates). Never write a festival name into the UI by hand. The library's default order also puts in-season designs first, and
  `searchTemplates` hides last year's copy of a design when the coming year's copy exists.
- **Template cards** (`TemplateGrid` in `src/components/templates/TemplateCard.tsx`): every card in a list has the same box (`tileRatio`: the shape
  they share, else 4:5) and other shapes are shown whole inside it, so rows line up. Never go back to CSS `columns` (uneven gaps).
- **Fonts in template pictures** (`src/lib/design/svg-fonts.ts`): an SVG in an `<img>` can't load fonts, so they are put inside it, else headings
  are cut off. Kept in `storage/icon-cache/_fonts`; `src/lib/template-fonts.ts` prepares them a minute after the server starts. When the
  drawing in `svg.ts` changes, raise `PREVIEW_VERSION` and the `f=` in `src/lib/thumbs.ts` and `FeatureBento.tsx` together. Users' own designs ask Google only for
  a fixed set of letters, never for what was typed.
- **Template page** `/templates/[id]` (public): design + credit cost before login. `/create?template=ID` sends visitors there.
- **SEO**: every public page takes its title, description, canonical address and share picture from `pageMeta` (`src/lib/seo.ts`); structured data comes from the `*Schema` helpers there, printed with `JsonLd`. Topic pages: `/festivals/<name without year>`, `/business/<slug>`, `/templates/category/<slug>` (paths in `src/lib/topics.ts`; link to these, not to `/templates?festival=…`). Searches and mixed filters are noindex. `sitemap.ts`, `robots.ts` and `llms.txt` build themselves from the database.
- **Privacy (DPDP Act 2023, Rules 2025)**: sign-up (email and Google) needs the consent box; it is logged as `consent.given` with `NOTICE_VERSION` (`src/lib/privacy.ts`). Change that version and `LEGAL_UPDATED` when the Privacy Policy changes what is collected, why, or who gets it, and add any new cookie to `/cookie-policy`. Settings → Your privacy: export, requests (emailed to support, answer within 30 days). GRIEVANCE_OFFICER in `.env` = name shown on the policy pages.
- **Company** name and CIN: `COMPANY` in `src/lib/business.ts` (invoice, footer, policies).
- **Contact details** (`src/lib/business.ts`): SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP, SOCIAL_* in `.env`; empty = hidden.
- **Word spacing** is widened for the whole site in `globals.css` (the font's own space is too narrow).
- **Editor Elements tab** (`ElementsPanel.tsx`): one search over everything, "Recommended for you" (coming festivals + shop items),
  category tiles; every tile can be clicked or dragged onto the page (`place.ts`). What people type (Hindi, Hinglish, festivals, shop
  words) is turned into English names by `src/lib/design/element-topics.ts`: add new words there. Badges come from
  `src/lib/design/badges.ts`. Graphics = Pixabay (needs its key). Sets and licences live in `src/lib/icon-sets.ts` (only MIT/ISC/Apache,
  no CC BY/BY-SA). `src/lib/icons.ts` searches lists of icon names kept in `storage/icon-cache/_names__*.json` (fetched monthly from
  jsDelivr, because Iconify blocks an address that asks for whole lists), batches the pictures per set and caches the SVGs there too
  (server: `/opt/kalavix/data/cache`).
- **Editing on the element** (`ElementToolbar.tsx`): toolbar above the selection (docked bar on phones), right-click menu; the right panel is
  for the rest. Buttons shared by both are in `Arrange.tsx`, `controls.tsx` and `text-actions.ts` (all text changes go through it, so the
  box follows the letters). Sizes, snapping, turning and lining up are worked out in `geometry.ts`, never by Konva's scale.
  Many small changes (nudges, + and −, dragging in a colour box) are one undo step with `merging(key, fn)`. Look up Konva nodes by the
  `nodes` map in `Canvas.tsx`, never `findOne("#id")`: ids that start with a digit aren't found.
- **Animated stickers** (Elements → Stickers → Animated): our own Lottie animations generated in code
  (`src/lib/design/lottie-pack.ts`, no outside files). An image element with a `lottie` field (pack key, colour, speed);
  its `src` is a still poster PNG so previews/PNG/PDF still work. Played with lottie-web's light canvas build
  (`src/components/editor/lottie.ts`) by `LottieBody` in `Canvas.tsx`, driven by `playTime`, so Play and MP4 include it.
  Don't call `anim.resize()` on the player (it turns shapes black).
- **QR codes** are image elements with an SVG `src` plus a `qr` field (kind, fields, colours).
- **Sign-up email code** (`src/lib/signup-code.ts`, `/api/auth/signup` → `/api/auth/signup/verify`): the account is created
  only after the 6-digit OTP (15 min, 5 tries, `SignupCode` table). Without SMTP, sign-up skips the code. The email uses
  PNG pictures from `/email-assets/logo` and `/email-assets/banner` (real photos from `public/landing`).
- **Trash** (`/dashboard/trash`, `src/lib/designs.ts`): deleting a design sets `Design.deletedAt`; it can be restored for 30 days
  (`TRASH_DAYS`), then the hourly job removes it. **Every query on designs needs `deletedAt: null`.** Restoring counts
  towards the plan's design limit.
- **Version history** (editor clock button, or Properties → Earlier versions): `DesignVersion` snapshots at most every 5 min,
  latest 20. Restoring keeps the current design as a version first. The preview is an SVG in a sandboxed frame without scripts.
- **Text effects + curved text** (`src/lib/design/text-effects.ts`): `effect` and `curve` on text elements. **Photo looks**
  (`src/lib/design/photo-filters.ts`): one colour matrix for all `filters` except blur. Both are drawn twice, in `Canvas.tsx`
  (editor + downloads) and `svg.ts` (previews), so change them together. Curved text boxes are resized with `withTextBox`.
- **Editor saving** (`src/components/editor/useAutosave.ts`): one save at a time, changes made meanwhile are saved next, failed
  saves retry, and leaving (Back, tab closed, browser back) sends what is unsaved. The store holds one doc for the whole app
  (`docId` says whose it is), so never save it under another id. Browser back/forward reopens the page with old props:
  open docs with `openDoc`, which prefers the newer copy from this tab.
- **Dates:** the server clock is UTC; festivals are stored as midnight in India. Use `src/lib/india-time.ts` (`indiaToday`,
  `indiaDaysUntil`, `formatIndia`) for dates people see, not `setHours(0)` / `getDate()` / `toLocaleDateString()`.
- **Download price** = highest tier used in the design (`src/lib/template-price.ts`): `design.templateId` (kept by copies, pass
  `sourceId` when creating one) and `page.templateId` (set when a template is added in the editor, never in admin templates).
  A paid template copied without that note is recognised by its parts (`src/lib/template-match.ts`); free templates stay free.
- **Repeat downloads** within 24 hours are free only if the design looks the same (`Download.contentHash`, `src/lib/design/hash.ts`).
- **Space per account** (`src/lib/designs.ts`): 5 MB per design, at least 200 MB in all including Trash (keeps the newest 200) and
  earlier versions. `withLock` (`src/lib/lock.ts`) makes "count, then create" safe; use it for every new limit.
- **Changing plans:** same plan = time added after the end date; another plan starts at once and the old plan's days are lost
  (PricingTable warns before paying).
- **Referral, affiliate, ambassador** (`src/lib/referral/`, texts en + hi in `src/lib/i18n-referral.ts`; user pages `/dashboard/refer`, public `/partners`,
  Admin → Referral & Affiliate). One invited person belongs to one programme, fixed by the code they joined with (`Referral`), and it never changes.
  Every number (rewards, milestones, levels, rates, hold, minimum) is in the Setting `referrals` (`rules.ts` has the defaults and checks).
  - Refer & Earn pays (`settle` in `engine.ts`) only after verified account + first PAID payment ≥ minimum + first design, and not flagged or blocked.
    Partner programmes earn commission on plan payments only (default: first plan, without GST, 30-day hold).
  - Reward credits go in and out only through `lots.ts`, always with a `CreditTxn`. Rewards, commissions and reversals have a unique `key`, so nothing is given twice.
  - Commission: PENDING → APPROVED → PAID, or REVERSED. A refund after payout adds a negative CLAWBACK row. Withdrawals: PENDING → UNDER_REVIEW → APPROVED → PAID/REJECTED.
    Admin pays by hand and records the UTR; the site never moves money.
  - Refunds, lost bank disputes and admin cancels run through `onRefund`, `onPartRefund`, `onDispute` and `onAdminCancel` in `engine.ts` (called from `razorpay.ts`, the webhook and Admin → Subscriptions).
    Razorpay's webhook must have `payment.dispute.created/won/lost/closed` ticked.
  - The same mailbox or a repeated sign-up blocks the invite (never the account); other strong signs wait for an admin; a shared IP address alone does neither (`WEIGHT` in `signals.ts`). Signals are stored as hashes for 180 days.
  - Inside `prisma.$transaction` use only `tx` and never start another transaction (it would lock up).
  - Payout details are encrypted with a key from `AUTH_SECRET`: if that changes, partners must enter them again. Admin views of them are logged.
  - `sweep()` runs hourly (approvals, expiry, waiting plan days). Excel files are written by `sheet.ts`, without a package.
- **Delete my account** (Settings, `src/lib/account-delete.ts`): removes designs/uploads/kits/profile, keeps payment
  records anonymised (user row → "Deleted user", status DELETED). Staff, creators with unpaid earnings and partners with open commission are blocked.
- **Welcome credits are given once per mailbox** (`name+1@` and Gmail dots count as the same, `src/lib/welcome-credits.ts`): deleting an account leaves a keyed hash of the
  email in the activity log; every place that creates a user must set `creditsInitialised: await welcomeUsed(email)`.
- **Hindi:** short labels in `src/lib/i18n.ts`; Pricing, Credits, Subscription, Settings and Downloads texts in
  `src/lib/i18n-account.ts` (`accountText(locale)`, bold words with `<Rich />`). Plan texts, credit history and server messages are
  stored in English and shown through `dbText`; when you change one in `prisma/catalog.ts` or a message, add its Hindi there.
- **Monthly plan credits** renew at midnight in India on the 1st (`indiaMonth`, `indiaMonthStart` in `src/lib/india-time.ts`).
- **Saving part of a record** (PATCH routes): use `parsePatch(req, schema)` from `src/lib/http.ts`, never `schema.partial()`.
  Zod 4 fills in defaults there, so saving one field would reset the others (tags, colours, tier…). Wrap the data in `clearEmptied` so emptied fields are removed.
- **Limits per internet address:** mobile customers in India share addresses, so keep `clientIp` limits high and put tight
  limits on the email or user. A finished sign-up is given back (`giveBack` in `src/lib/rate-limit.ts`).
- **Google accounts have no password** until they set one: `hasOwnPassword` (reads the activity log) and `sendPasswordLink` in
  `src/lib/password-reset.ts`. It always goes through an emailed link.
- **Prisma stays on 6** for now (7 needs a rewrite of the setup). `npm audit` still lists its build tool; visitors can't reach it.
- **Festival dates:** the seed never changes festivals that exist. Correct a date in `prisma/catalog.ts` and add it to
  `prisma/festival-dates.ts` (run once on the server; it skips dates an admin changed).
- **Plan-ending reminders** (`src/lib/reminders.ts`): hourly timer from `src/instrumentation-node.ts` (production only),
  one email 3 days before `currentPeriodEnd` (`Subscription.reminderSentAt`); bell notice from 5 days (AppShell).

## Local development
- Dev server: start the preview named **`novapost`** (port 3000) from `.claude/launch.json` in the parent folder.
- Typecheck: `npx tsc --noEmit 2>&1 | grep -v "TS6053\|The file is in the program\|Matched by include\|^\.next/"`
- Schema change: `npx prisma db push` (then restart the dev server). Seed: `npm run db:seed`.
- Node one-off scripts that use Prisma need `NODE_PATH="$(pwd)/node_modules"`; `npx tsx prisma/<file>.ts` works.
- Admin login for local dev comes from `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `.env` (never print them).
- Verify UI changes in the browser preview (desktop and mobile 375px, light and dark).

## Deploy (production)
Docker compose project `kalavix` on a shared VPS. Code in `/opt/kalavix/source`, data in `/opt/kalavix/data`,
settings in `/opt/kalavix/source/.env` (edit with `nano`). Normal update:
```bash
cd /opt/kalavix/source && git pull
nohup docker compose build app tools > /opt/kalavix/build.log 2>&1 &
tail -f /opt/kalavix/build.log        # Ctrl+C when the build finishes
docker compose up -d app
```
When `prisma/schema.prisma` changed (real changes, not comments), before `up -d app`:
```bash
cp -a /opt/kalavix/data/db /opt/kalavix/data/db-backup-$(date +%F)
docker compose --profile tools run --rm tools npx prisma db push --skip-generate
chown -R 1001:1001 /opt/kalavix/data/db
```
One-time scripts: `docker compose --profile tools run --rm tools npx tsx prisma/<script>.ts`.
When `remover/` changed: `docker compose build remover`, then `docker compose up -d remover`.
Env-only change: just `docker compose up -d app`.

### Server safety rules (other production apps share this VPS)
- Never touch other apps' folders or containers; never run `docker system prune` or `docker compose down -v`.
- Nginx: only **append** Kalavix blocks with `>>`, run `nginx -t` before reloading. Never edit with `sed -i`/`nano`.
- Always back up the database before a schema push. No `do-release-upgrade`; reboot only at quiet times.

## Security
- Never commit `.env`, `.env.local`, keys or customer data (`.env*.local` is git-ignored). The repo is public.
- Never put personal data in URLs. Validate input with zod; rate-limit auth endpoints (`src/lib/rate-limit.ts`).
- Check new npm packages with `npm audit --omit=dev` and prefer current versions.
- **Uploaded pictures** are always sent by `/api/files` (rewrite in `next.config.ts`) with a policy that runs nothing. SVG goes
  through `cleanSvg` (`src/lib/svg-clean.ts`, allow-list); never add tags or attributes there that can load or run something.
- **Headers** set in `next.config.ts` replace the ones a route sends, so `/api/*` sets its own Content-Security-Policy.
- **Passwords:** use `hashPassword` / `verifyPassword` (`src/lib/password.ts`, a separate thread), never bcrypt directly: it would
  freeze the site. `bcryptjs` stays in `serverExternalPackages`.
- **`/api/admin/*`** answers 404 on the main site when `ADMIN_HOST` is set. Editors get no money figures and no customer names
  (`getAdminStats(full)`).
- **Names** go through `nameSchema` / `cleanName` (no web links, they end up in emails). **`?next=`** goes through `safeNext`.

## Roadmap (agreed next steps)
Done recently: credit packs + memberships, refund/contact pages, credits redesign, template tiers, dark mode,
settings redesign, forgot password + SMTP, MP4 export, QR codes, speed pass, creator marketplace, template variant engine, PSD/SVG importer.
Also done: share links, photo frames, Hindi typing, sign-up OTP, delete account, plan reminders, About/Help, 404, OG image,
Trash, version history, curved text + text effects, photo filters.
Also: tax invoices, brand kits with brand templates.
Next: team seats (later) · template/festival landing pages (SEO) · onboarding ·
dark-mode pass on editor + admin.
