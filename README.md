# Vested - demo app

Parish legacy-giving follow-up for the office and pastor, the parish's public legacy page, and the Vested team console.

**Illustrative demo only.** St. Agnes is shown as it might look after the pilot; all St. Agnes data is fictional
and for demonstration only. Every donor, number and other parish is made up, and fictional parish staff are
labeled "Demo".

Same stack as Ted's Scheduler: FastAPI + SQLAlchemy backend, Next.js 16 + React 19 + Tailwind 4 frontend.
## Design system

Tokens live in `web/app/globals.css`; shared pieces in `web/components/ui.tsx`.

- **Color:** warm off-white `#F8F7F4` background, white surfaces, sidebar `#F0EDE7`, text `#292724` / `#706B65`,
  borders `#E5E1DA`. Burgundy `#5B1A24` only for primary actions, the current page and the brand; antique gold
  `#B38A32` as an occasional accent. Success `#41765A`, overdue `#A23A2F`.
- **Type:** Playfair Display for page titles and the wordmark, Source Sans 3 for the interface, Lora for letters
  (and the public legacy page). All self-hosted, so it works offline. Scale: title 32, section 20, body 15, meta 13.
- **Icons:** Lucide, only in the sidebar and a few actions.
- **Three treatments:** the parish app is calm and task-first; the public legacy page is editorial; the Vested team
  console is dense and analytical (and the only place with dollar figures).
- **Interaction:** one primary action per row (it changes with where the letter is), everything else in an overflow
  menu; Undo on done, snooze, approve, send and stage changes; skeleton loading, empty and error states; visible
  keyboard focus.

## Run it (two terminals)

**Backend** (start this first)

```bash
cd backend
pip install -r requirements.txt
python seed.py                                   # rebuilds vested.db with demo data
python -m uvicorn app.main:app --reload --reload-dir app
```

**Frontend**

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000. The browser calls `/api/...` and Next proxies it to `127.0.0.1:8000`
(set `API_ORIGIN` to point somewhere else). If the backend isn't up yet, the app waits and retries on its own.

After any change to `app/models.py`: delete `backend/vested.db` and re-run `python seed.py`.
Re-running `python seed.py` also resets the demo between sessions.

## Who to view as

Use the **Viewing as** dropdown (top right). No passwords yet.

| User | Role | Lands on |
| --- | --- | --- |
| Demo Parish Business Manager | Office, St. Agnes | This week: dates first, then thank-yous, legacy page requests, check-ins |
| Demo Pastor | Pastor, St. Agnes | Letters to sign, then the parish's legacy (counts only) |
| Demo Parish Business Manager / Demo Pastor | St. Brendan (fictional) | Same screens for a second parish |
| Brett, Dominic, Enrico, Quinn, Jack | Vested team | Team console |

Public legacy page (no login): http://localhost:3000/legacy/st-agnes

A parish user who opens another parish's URL gets "Parish not found" (scoping works).

## How it matches the pitch

- **No dollar figures in the parish view.** The pastor and office see people, dates and counts. Estimated and
  received amounts are stored for the Vested team only (team console, and a "Vested team only" box on the donor page),
  so we can ask parishes later what they've received.
- **Vested drafts, the pastor signs.** Thank-yous, birthday and anniversary cards are drafted automatically.
  The pastor reads, edits and approves; the office prints (one letter per page on parish letterhead) and marks them mailed.
- **Households** (`/parish/{id}/households`) and **Correspondence** (`/parish/{id}/correspondence`, editor at `/correspondence/new`): the household directory (search and filter by stage, fund, contact
  preference), then write one letter from a template (thank-you, check-in, legacy society update, Christmas,
  will review, blank) and the app makes a personal copy for each household picked, using fill-ins like
  `{first_names}` and `{parish}`. Drafts go to the pastor; a letter the pastor writes himself is approved at once.
  The office then prints the mail letters and sends the email ones. **Email is simulated in the demo**: it records the
  letter as sent and logs it on the household's timeline, but no real email goes out yet.
- **Dates first for the office.** This week opens with birthdays and anniversaries.
- **The legacy page** (slide 8): bequest language for the attorney, naming the parish as a backup beneficiary,
  choosing what the gift supports, and asking for an attorney. Requests land in the office's This week list.
  Bequest wording follows the Archdiocese of Boston form ("Roman Catholic Archbishop of Boston, a Corporation Sole,
  to be used for the benefit of ... Parish"); the parish address is a `*Parish address*` placeholder.
- **Stages use the pitch's words:** Stopped at table → Took bequest language → Acted (attorney, beneficiary form or
  will signed on site) → Told the parish (a legacy member) → Gift received.
- **Two weekends:** Legacy Sunday and Will-Crafting Sunday.

## API

- Parish: `GET /api/parishes/{id}/dashboard`, `GET /api/parishes/{id}/donors`, `POST /api/tasks/{id}/complete`, `/snooze`
- Letters: `GET /api/letter-templates`, `GET /api/parishes/{id}/letters?status=draft|approved|sent`,
  `POST /api/parishes/{id}/letters` (write to many households), `PATCH /api/letters/{id}` (pastor rewords; anyone sets mail/email),
  `DELETE /api/letters/{id}` (discard a draft), `POST /api/letters/{id}/approve` and `/api/parishes/{id}/letters/approve` (pastor),
  `POST /api/letters/{id}/send` and `/api/parishes/{id}/letters/send` (office)
- Donors: `GET/PATCH /api/donors/{id}`, `PATCH /api/intentions/{id}` (amounts: Vested only), `POST /api/donors/{id}/interactions`,
  `POST /api/donors/{id}/life-events`, `GET /api/parishes/{id}/funds`
- Public: `GET /api/public/parishes/{slug}/legacy`, `POST /api/public/parishes/{slug}/responses`
- Team: `GET /api/admin/dashboard`, `PATCH /api/admin/parishes/{id}`, `POST /api/admin/jobs/run-reminders`
- `app/reminders.py` turns birthdays, anniversaries, thank-yous, check-ins (spread over 4 weeks), will reviews and life
  events into tasks, and drafts the letters; idempotent

## Not built yet

Real login (JWT), paper-card entry form, add a new donor, pilot scorecard against the three bars (10% / 5% / 2%),
fee tiers and founding-parish discount, guarantee clock, ParishSOFT CSV import, finance council report, email digest,
real email delivery (connect a provider and flip `EMAIL_IS_SIMULATED` in `backend/app/routers/letters.py`).

## Files

```
backend/
  app/db.py, models.py, deps.py (who's calling + parish scoping), reminders.py, letters.py (templates), main.py
  app/routers/parish.py, letters.py, donors.py, public.py (legacy page), admin.py
  seed.py
web/
  app/page.tsx (redirect by role)
  app/parish/[id]/page.tsx (This week, or the pastor's view), donor-care/page.tsx, letters/print/page.tsx
  app/parish/[id]/donors/page.tsx, donors/[donorId]/page.tsx
  app/legacy/[slug]/page.tsx (public legacy page)
  app/admin/page.tsx (team console)
  components/ header, demo-banner, wordmark, ui (Card, Stat, Button, Badge), pastor-summary, letter-queue,
              member-chart, campaign-card, user-context
  components/donor-care/ database, composer, send-queue, history
  lib/api.ts, types.ts, format.ts
```

## This week, the household drawer and the legacy page

- **This week** (`/parish/{id}`, `?week=YYYY-MM-DD` for another week): weekly outreach completion, a seven-day strip of
  birthdays and anniversaries, and a quiet outreach queue. Clicking a household opens a drawer (contact, occasions,
  past correspondence, the card on its way) without leaving the page. `GET /api/parishes/{id}/dashboard?week=` returns
  `summary`, `occasions` and `done_this_week`; `GET /api/donors/{id}` now includes `letters`.
- **Legacy page** (`/legacy/{slug}`): photo-led and editorial, with "Prepare language for your attorney" (preferences
  summary and sample wording, marked as a design concept), beneficiary details, fund choice and the contact form.
  Signed-in staff see a **Customize this page** preview panel (changes show live, nothing is saved).
- Demo photos in `web/public/legacy/` are of St. Ignatius Church, Chestnut Hill, from the parish's Facebook page,
  used as stand-ins for the fictional St. Agnes. Get the parish's permission before using them anywhere public.
