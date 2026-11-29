# Vested - demo app

Parish legacy-giving follow-up ("This week" dashboard) plus the Vested team console.
**Demo data only**: St. Agnes is the main demo parish; every donor, number and other parish is fictional.

Same stack as Ted's Scheduler: FastAPI + SQLAlchemy backend, Next.js 16 + React 19 + Tailwind 4 frontend.

## Run it (two terminals)

**Backend**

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
(set `API_ORIGIN` to point somewhere else).

After any change to `app/models.py`: delete `backend/vested.db` and re-run `python seed.py`.

## Who to view as

Use the **Viewing as** dropdown (top right). No passwords yet.

| User | Role | Lands on |
| --- | --- | --- |
| Anne Collins | Business manager, St. Agnes | St. Agnes This week |
| Fr. Daniel Burke | Pastor, St. Agnes | Pastor summary |
| Mark Doherty / Fr. Thomas Reilly | St. Brendan staff | St. Brendan This week |
| Brett, Dominic, Enrico, Quinn, Jack | Vested team | Team console |

A parish user who opens another parish's URL gets "Parish not found" (scoping works).

## What's built

- `GET /api/parishes/{id}/dashboard` - This week list (grouped by reason), legacy stats, gift stages, funds, last Legacy Sunday, recent activity
- `POST /api/tasks/{id}/complete` (logs an interaction) and `/snooze` (pushes 7 days)
- `GET /api/parishes/{id}/donors` - donor list
- `GET/PATCH /api/donors/{id}`, `PATCH /api/intentions/{id}`, `POST /api/donors/{id}/interactions`, `POST /api/donors/{id}/life-events`, `GET /api/parishes/{id}/funds` - donor detail page (pastors can log contacts but not edit details)
- Pastor summary: legacy society roster (anonymous donors counted, not named), gifts by fund, last Legacy Sunday
- `GET /api/admin/dashboard`, `PATCH /api/admin/parishes/{id}` (stage, next step), `POST /api/admin/jobs/run-reminders`
- `app/reminders.py` - turns birthdays, anniversaries, thank-yous, check-ins (spread over 4 weeks), will reviews and life events into tasks; idempotent

## Not built yet

Real login (JWT), paper-card entry form, add a new donor, letters/PDF, finance council report, email digest,
pipeline board drag-and-drop, invoices UI. See the PRD for the full list.

## Files

```
backend/
  app/db.py, models.py, deps.py (who's calling + parish scoping), reminders.py, main.py
  app/routers/parish.py, admin.py, donors.py
  seed.py
web/
  app/page.tsx (redirect by role), app/parish/[id]/page.tsx (This week, or pastor summary),
  app/parish/[id]/donors/page.tsx, app/parish/[id]/donors/[donorId]/page.tsx, app/admin/page.tsx
  components/header.tsx (role switcher), user-context.tsx, ui.tsx (Card, Stat), pastor-summary.tsx
  lib/api.ts, types.ts, format.ts
```
