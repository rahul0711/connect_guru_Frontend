# Connect Guru — Screen Documentation

Two apps are built from one codebase (`APP_VARIANT` in `app.config.js`):

- **Customer app**, "Connect Guru" (`com.connectguru.customer`): for customers. They find shops, scan a shop's QR after paying, earn points and redeem rewards.
- **Vendor app**, "Connect Guru Vendor" (`com.connectguru.vendor`): for shop owners, and for the admin team, who also sign in here.

Both apps share these rules:
- **Messages:** every success or error message shown to the user comes from the API's `message` field (`src/lib/api-error.ts`). If the server sends none, the app shows only a connection status, such as "No internet connection".
- **Loading:** lists show skeleton cards while they load (`src/components/Skeleton.tsx`).
- **Tab screens:**
  - The floating pill-shaped tab bar shrinks to a round menu button when you scroll down and comes back when you scroll up.
  - Swiping left or right moves to the next or previous tab (`src/lib/tab-bar.ts`, `src/components/TabSwipe.tsx`).
- **Requirements / "post a demand":** these screens are switched off with `FEATURES.requirements`. They are documented at the end but are hidden in both apps.

Each screen below lists: **Purpose · UI · Actions · Navigation · Data · States · Improvements**.

---

# Part A — Shared screens (both apps)

### Welcome (`/` · `index.tsx`)
- **Purpose:** the first screen of both apps.
- **UI:**
  - Dark hero with the mascot, floating category chips and a "Your local network" badge.
  - "Welcome to Connect Guru" (vendor app: "Connect Guru Vendor") and a tagline.
  - A 3-step card, with different steps in each app.
  - Orange **Log in** button and a "New here? **Create an account and get started**" link.
- **Actions:** Log in → `/login`. Create account → `/register-otp` (customer) or `/register` (vendor).
- **Navigation:** this is the root screen. Logout returns here.
- **Data:** static. Only the app name differs between apps.
- **States:** no loading state. Content sits above the system navigation bar (`useBottomSafeHeight`).
- **Improvements:** the hero height could adapt better to very short screens. Today it scrolls.

### Sign in (`/login`)
- **Purpose:** sign in with a mobile number and a one-time code. This is the only way to sign in.
- **UI:**
  - Back button, logo and wordmark.
  - Step 1: "+91" mobile field and a **Send code** button.
  - Step 2: six code boxes (`OtpInput`), status line, **Verify & sign in**, resend countdown and a "Change" number link.
  - Footer link to sign up.
- **Actions:**
  - Send code.
  - The code fills in by itself: Android reads the SMS (with the user's consent) and the keyboard can autofill; iOS offers "From Messages".
  - The code is checked automatically once all six digits are in.
  - Resend after 60 s, change the number, or go to Sign up.
- **Navigation:**
  - Success: `enterApp` opens this app's home.
  - The account belongs in the other app: the user is signed out and told which app to use.
  - The number has no account: a dialog offers Sign up.
- **Data:** `POST /Auth/send-otp`, `POST /Auth/login-otp`.
- **States:**
  - Sending or verifying: spinner.
  - Wrong code: the boxes shake and turn red, the server's message is shown inline, and the digits clear so the user can retry.
  - Other errors: the server's message in a dialog.
- **Improvements:** remember the last number used on this device.

### Login (OTP) redirect (`/login-otp`)
- Kept so old links still work. It redirects to `/login`.

### Forgot password (`/forgot-password`)
- **Purpose:** reset a password with an OTP. Kept for password accounts, but no longer linked from Sign in.
- **UI:** mobile field → OTP, new password and confirm fields.
- **Actions:** send OTP, reset the password.
- **Navigation:** on success, back to `/login`.
- **Data:** `POST /auth/forgot-password`, `POST /auth/reset-password`.
- **States:** server messages in dialogs. Checks that the fields are filled in and the passwords match.
- **Improvements:** remove it if password accounts are retired.

### Notifications (`/notifications`)
- **Purpose:** the user's notifications.
- **UI:** filter chips, a list of notifications with unread dots, "Mark all read".
- **Actions:** open a notification, which marks it read and goes to the related screen. Mark all read.
- **Navigation:**
  - Customer app: reward claim, rewards, business detail.
  - Vendor app: bills, bill detail, settle dues, inquiries, shop, subscription.
- **Data:** `GET /notifications` (paged), mark read, mark all read.
- **States:** skeleton list, empty state, server error in a dialog, pull to refresh, infinite scroll.
- **Improvements:** group notifications by day.

### Profile (`/profile`) — tab
- **Purpose:** the account hub.
- **UI:**
  - Black header card with the user's initials, name and role.
  - Menu sections that differ by app:
    - Customer: rewards, saved businesses, browse categories.
    - Vendor: my shop, QR, bills, settle dues, plans.
  - Edit-profile sheet and logout.
- **Actions:** edit name, phone, email and date of birth; open the linked screens; logout.
- **Navigation:** this is a tab screen, so swipe left or right moves between tabs.
- **Data:** `GET` user profile, `PUT` user profile. Vendor app also reads my business, subscription and merchant account.
- **States:** skeleton on load, server messages on save, pull to refresh.
- **Improvements:** add an avatar upload.

### Help & support (`/help-support`)
- **Purpose:** FAQ and the way into support tickets.
- **UI:** expandable FAQ list, "My tickets" and "New ticket" buttons.
- **Actions:** expand FAQs, open the ticket screens.
- **Data:** static FAQ. Requirement FAQs are hidden.
- **States:** no loading state.
- **Improvements:** let users search the FAQs.

### My tickets (`/support`)
- **Purpose:** the user's support conversations.
- **UI:** list of tickets with status pills, "New ticket" button.
- **Actions:** open a ticket, create a new one.
- **Data:** `GET /support/tickets`.
- **States:** skeleton, "No tickets yet" empty state, pull to refresh.

### New ticket (`/support/new`)
- **Purpose:** raise a question about a bill, a reward, dues or the account. It can open pre-filled from a bill or a reward.
- **UI:** topic, subject and message fields; Send.
- **Actions:** send the ticket.
- **Navigation:** on success, opens the ticket.
- **Data:** `POST /support/tickets`.
- **States:** sending spinner, server error message.

### Ticket conversation (`/support/[ref]`)
- **Purpose:** the message thread for one ticket.
- **UI:** chat bubbles (mine on one side, support on the other), reply box.
- **Actions:** reply.
- **Data:** `GET` the ticket, `POST` a message.
- **States:** skeleton, error state.
- **Improvements:** auto-refresh when support replies.

---

# Part B — Customer application

Bottom bar (floating pill): **Home · Categories · [Scan] · Rewards · Profile**. Swipeable tab screens: Home ↔ Categories ↔ Rewards ↔ Profile. Scan is the orange action button and isn't a swipe stop.

### Create account (`/register-otp`)
- **Purpose:** customer sign-up with OTP. It always creates a **User** account (`role: 'User'`).
- **UI:**
  - Step 1: full name, mobile, email (optional), gender and date of birth (optional).
  - Step 2: six code boxes with auto-fill and shake on a wrong code.
- **Actions:** send OTP, create the account, resend the code, edit the details.
- **Navigation:** success → customer home. Account already exists → offers Login.
- **Data:** `POST /Auth/send-otp`, `POST /Auth/register-otp`.
- **States:** spinners, inline error under the code boxes, server messages.
- **Note:** in the vendor app this screen redirects to `/register`.

### Home (`/home`) — tab
- **Purpose:** discovery.
- **UI:** greeting header, search bar, ads carousel, category shortcuts, followed shops and nearby shops (cards with photos), notification bell.
- **Actions:** search, open a category, open a business, call a business, open notifications.
- **Navigation:** this is the root tab. Swipe left → Categories.
- **Data:** public categories and businesses (cached for 60 s and shared between screens), live ads, following, profile.
- **States:** skeleton, empty sections hidden, pull to refresh (fetches fresh data).
- **Improvements:** sort shops by distance once location is available.

### Categories (`/categories`) — tab
- **Purpose:** browse every category.
- **UI:** list of category cards with icon and number of businesses.
- **Actions:** open a category.
- **Navigation:** `/category-detail`. Swipe to the neighbouring tabs.
- **Data:** public categories and businesses.
- **States:** skeleton, empty state, error, pull to refresh.

### Categories sheet (`/categories-sheet`)
- **Purpose:** quick multi-select category filter. It opens from the bar's Categories button.
- **UI:**
  - Bottom sheet at 76% height that can be dragged to full screen.
  - Chips you can select several of.
  - **Clear all** and **Show N results** buttons; the count updates as you pick.
- **Actions:** pick categories, show the results, drag or close the sheet.
- **Navigation:** `/category-detail?categoryIds=…`, or `/categories` when nothing is selected.
- **Data:** public categories and businesses.
- **States:** empty, while the data loads.

### Category detail (`/category-detail`)
- **Purpose:** the businesses in one or more categories.
- **UI:** header, sort and filter, list of business cards.
- **Actions:** open a business.
- **Data:** public businesses filtered by category.
- **States:** skeleton, empty state, error, pull to refresh.

### Search (`/search`)
- **Purpose:** find businesses.
- **UI:** search field, category filter modal, results list.
- **Actions:** type to search, filter by category, call or open a business.
- **Data:** public businesses and categories (cached).
- **States:** skeleton, "no results", pull to refresh.

### Business detail (`/business-detail`)
- **Purpose:** a shop's public page.
- **UI:**
  - Photo header.
  - Tabs: Overview, Products, Services, Reviews.
  - Contact buttons: call, WhatsApp, email, website.
  - Follow and save buttons, inquiry form, review form.
- **Actions:** follow, save, send an inquiry, write a review, contact the shop.
- **Navigation:** if the user isn't signed in → `/login`.
- **Data:** public business detail, reviews, follow, save, inquiry.
- **States:** skeleton detail, server messages for every action.
- **Improvements:** a sticky contact bar.

### Saved businesses (`/saved-businesses`)
- **Purpose:** shops the customer saved.
- **UI:** list of business cards with an unsave button.
- **Actions:** open a business, unsave.
- **Data:** `GET` saved businesses.
- **States:** skeleton, empty state, server error, pull to refresh.

### Rewards (`/rewards`) — tab
- **Purpose:** the wallet and the rewards marketplace.
- **UI:**
  - "My wallet" segment: balance card, available and locked points, expiry, quick links, recent activity.
  - "Redeem" segment: reward categories and reward cards.
- **Actions:** open an activity entry, open a reward, Scan & earn, **Show more** activity.
- **Data:** wallet, `GET /loyalty/wallet/history` (paged, 30 at a time), rewards.
- **States:** skeleton, "No activity yet" and "No rewards here yet" empty states, pull to refresh.

### Scan & earn (`/rewards/scan`)
- **Purpose:** scan the shop's QR code.
- **UI:** camera with a scan-beam animation, torch, a "type the code" fallback.
- **Actions:** scan, or type the code.
- **Navigation:** `/rewards/earn?qr=…`.
- **States:** a camera-permission prompt.

### QR deep link (`/reward`)
- Opening a shop QR with the phone's own camera app sends the user to `/rewards/earn`.

### Get rewards (`/rewards/earn`)
- **Purpose:** enter the bill amount for the scanned shop.
- **UI:** shop card, amount field, points preview, **Get rewards** button. A "paused" screen appears when the shop can't give points right now.
- **Actions:** submit the amount.
- **Navigation:** `/rewards/claim/[ref]?fresh=1`.
- **Data:** `GET` the QR or shop, `POST` a claim.
- **States:** loading, invalid QR, paused (the reason comes from the server), server error.

### Reward claim (`/rewards/claim/[ref]`)
- **Purpose:** "Points earned" straight after a claim, and the claim's details later.
- **UI:** orange hero with the success animation, points, status timeline, scratch card, bill-photo upload.
- **Actions:** scratch the card, upload a bill photo, get help (opens a pre-filled ticket).
- **Data:** `GET` the claim, scratch, upload.
- **States:** loading, error, server messages.

### My bills (`/rewards/bills`)
- **Purpose:** every claim the customer has made.
- **UI:** list of bill cards with status.
- **Actions:** open a claim.
- **Data:** `GET /loyalty/claims`, with infinite scroll.
- **States:** skeleton, empty state (with a Scan & earn button), pull to refresh.

### Redeem reward (`/rewards/reward/[id]`)
- **Purpose:** spend points on a reward.
- **UI:** reward details, "You have − Cost = Left", delivery form for physical rewards.
- **Actions:** redeem, after a confirm dialog.
- **Navigation:** `/rewards/redemption/[ref]`.
- **States:** loading, error, server messages.

### Reward ready (`/rewards/redemption/[ref]`)
- **Purpose:** a redeemed reward.
- **UI:** success animation, voucher codes with copy, delivery details.
- **Actions:** copy a code, cancel while that's still allowed, get help.
- **States:** loading, error.

### My rewards (`/rewards/redemptions`)
- **Purpose:** every reward the customer has redeemed.
- **UI:** list with statuses.
- **States:** skeleton, empty state, pull to refresh.

---

# Part C — Vendor application

Bottom bar (floating pill): **Home · Inquiries · [My QR] · Bills · Profile**. Every one of these is a swipe stop: Home ↔ Inquiries ↔ My QR ↔ Bills ↔ Profile.

### Create account (`/register`)
- **Purpose:** vendor sign-up. It always creates a **Business** account.
- **UI:** full name, mobile, email, password, date of birth, business fields.
- **Actions:** register.
- **Navigation:** success → `/login`.
- **Data:** `POST /auth/register` with `role: 'Business'`.
- **States:** spinner, server messages, required-field checks.
- **Improvements:** move it to OTP-only, like sign-in. That needs a backend `register-otp` that accepts `role`.

### Shop dashboard (`/business`) — tab
- **Purpose:** the shop owner's home.
- **UI:** shop header (status, plan), stats tiles, rewards card (dues, bills to review), quick actions, recent inquiries.
- **Actions:** open My shop, Plans, Inquiries and the rewards screens; logout.
- **Navigation:** this is the root tab. If there's no business yet → `/business/create`.
- **Data:** my business, stats, subscription, merchant account.
- **States:** skeleton, "approval pending" banner, error, pull to refresh.

### Inquiries (`/business/inquiries`) — tab
- **Purpose:** messages customers sent to the shop.
- **UI:** list of inquiries with status, detail sheet.
- **Actions:** open an inquiry, mark its status.
- **Data:** received inquiries, update status.
- **States:** skeleton, empty state, server errors, pull to refresh.

### My shop QR (`/business/rewards/qr`) — tab
- **Purpose:** the counter QR that customers scan.
- **UI:** QR card, switch between QRs, print standee, share, add QR, switch off.
- **Actions:** print, share, add or switch off a QR.
- **Data:** merchant QRs.
- **States:** loading, "No active QR", server errors, pull to refresh.

### Customer bills (`/business/rewards/bills`) — tab
- **Purpose:** review the customers' reward claims.
- **UI:** "To review" and "Reviewed" segments, info banner about the review window, bill cards with Approve, Correct and Roll back.
- **Actions:** approve (after a confirm dialog), correct, roll back, open a bill.
- **Data:** `GET /loyalty/merchant/claims`, loaded 20 at a time with infinite scroll.
- **States:** skeleton, "All caught up" empty state, server errors, pull to refresh.

### Bill detail (`/business/rewards/bill/[ref]`)
- **Purpose:** one customer bill.
- **UI:** bill photo, amount, points, timeline, correct and roll-back forms.
- **Actions:** approve, correct the amount (a reason is required), roll back (a reason is required).
- **States:** loading, error, server messages.

### Settle dues (`/business/rewards/settle`)
- **Purpose:** pay the outstanding dues to Connect Guru.
- **UI:** dues card, Pay button (Razorpay), "Statement" and "Payments" tabs.
- **Actions:** pay, **Show more** statement lines.
- **Navigation:** `/business/rewards/settled`.
- **Data:** settlement create and verify, ledger (paged, 30 at a time), settlements.
- **States:** loading, empty, payment failure (message from the gateway or server).

### Payment done (`/business/rewards/settled`)
- **Purpose:** confirms a successful settlement, with a success animation and a "Back to dashboard" button.

### Rewards report (`/business/rewards/reports`)
- **Purpose:** claims, customers, bill total and dues for a chosen period.
- **States:** loading, pull to refresh.

### My shop (`/business/my`)
- **Purpose:** edit the business profile.
- **UI:** photos, name, category, contact details, hours, services, price.
- **Actions:** pick photos, save.
- **Data:** my business, categories, update business.
- **States:** skeleton detail, server messages, field checks.

### Register business (`/business/create`)
- **Purpose:** the first business listing.
- **UI:** a long form (details, contact, hours, photos).
- **Actions:** submit.
- **Navigation:** `/business` or `/business/my`.
- **States:** server messages, field checks.

### Products (`/business/products`)
- **Purpose:** the shop's products.
- **UI:** list of products, add/edit modal with an image.
- **Actions:** add, edit, show/hide, delete.
- **States:** skeleton, empty state, server errors.

### Analytics (`/business/analytics`)
- **Purpose:** views and engagement over 7, 30 or 90 days.
- **States:** skeleton detail, empty state, error, pull to refresh.

### Plans (`/plans`), Payment (`/plans/payment`), My subscription (`/plans/my-subscription`)
- **Purpose:** choose a subscription plan, pay with Razorpay, and see the current plan and payment history.
- **States:** skeleton, error, payment success or failure (messages from the server or gateway).

## Vendor app — Admin screens (admin accounts sign in to the vendor app)

| Screen | Purpose and main actions | States |
|---|---|---|
| Admin dashboard `/admin` | Counts and shortcuts to approvals, businesses, categories and plans; logout | skeleton, refresh |
| Approvals `/admin/approvals` | Pending businesses by status tab | skeleton, empty, refresh |
| Businesses `/admin/businesses` | Search and filter businesses; approve, reject, suspend | skeleton, empty, server messages |
| Business detail `/admin/business-detail` | Full business record; approve, reject, suspend | skeleton, error |
| Categories `/admin/categories` | Create, edit and delete categories | skeleton, empty, server messages |
| Plans `/admin/plans` | Create and edit plans and features; activate or deactivate | skeleton, server messages |
| Ads `/admin/ads` | Create, edit and delete ads with dates and an image | skeleton, empty |
| Companies `/admin/companies`, `/[id]` | Every business; profile with approve, reject, suspend and rewards enrolment | empty, refresh |
| Customers `/admin/customers`, `/[id]` | Every user; profile, wallet, activate, give bonus points | empty, error |
| Activity `/admin/activity` | Platform activity feed, paged | skeleton, empty, infinite scroll |
| Search `/admin/search` | Global search | loading, "No matches" |
| Reviews `/admin/reviews` | Ratings and reviews; delete | empty |
| Payments `/admin/payments` | Revenue and plan payments | empty |
| Rewards overview `/admin/loyalty` | Points, claims and merchants; to-do counts; chart | refresh |
| Claims `/admin/loyalty/claims`, `/[ref]` | Claim audit; approve, correct, roll back | empty, error |
| Fraud `/admin/loyalty/fraud` | Flagged claims | empty |
| Merchants `/admin/loyalty/merchants`, `/[id]` | Dues, rules, QRs, suspend | empty, error |
| Rewards marketplace `/admin/loyalty/rewards`, `/[id]` | Rewards, categories and voucher codes | empty |
| Redemptions `/admin/loyalty/redemptions` | Fulfil or cancel redemptions | empty |
| Rules `/admin/loyalty/rules` | Points per ₹100 and commission by scope | empty, error |
| Settings `/admin/loyalty/settings` | Rewards settings from the server | loading, server messages |
| Settlements, Wallets, Audit | Dues paid, customer balances, audit log | empty |
| Support `/admin/support`, `/[ref]` | Tickets; reply, status, priority | empty, error |
| Requirements, Responses, Inquiries | Customer posts and replies (read-only, moderation) | empty |

---

# Part D — Hidden screens (`FEATURES.requirements = false`)

These are kept in the code but not reachable while the requirements feature is off:

- **Post a requirement** (`/create-demand`): a form with category, title, description, budget, location and up to N photos.
- **My demands** (`/my-demands`): the customer's posts; edit, close or cancel them, and view and accept business responses.
- **Comments** (`/demand-comments`): comment on a post, delete your own comments.
- **Demand detail, vendor** (`/business/demand-detail`): view a customer post and send a quote. The details are locked on the free plan.

---

# Things to verify by hand

1. **Smart bar:**
   - It collapses to the menu button when you scroll down a tab screen and comes back when you scroll up or tap the button.
   - It never covers the 3-button or gesture navigation bar.
2. **Swipe navigation:**
   - Swiping moves left and right between tabs in bar order.
   - It doesn't trigger while scrolling horizontal chip rows or the QR switcher, while the keyboard is open, or on iOS screens with an edge back-swipe.
3. **Messages:** every success and error dialog now shows the server's text. Some endpoints may send an empty `message`; then the dialog shows only its title. Check the important flows: sign in, sign up, approve bill, settle dues, redeem.
4. **Infinite scroll:** vendor bills, wallet "Show more", dues statement "Show more".
5. **Skeletons:** they appear on the screens listed above instead of a spinner.
6. **Catalogue cache:** the public category and business lists refresh at most every 60 s; pull to refresh always fetches fresh data.
