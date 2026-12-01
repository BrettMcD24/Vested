# Putting the Vested demo online (free)

Two free services, both connected to this GitHub repo:

- **Render** runs the Python API (`backend/`).
- **Vercel** runs the website (`web/`) and passes `/api/...` calls through to Render.

You only do this once. After that, every `git push` redeploys both automatically.

> Deploy from the branch that has the latest work. If you haven't merged `pitch-updates` into `main`,
> pick `pitch-updates` wherever these steps say "branch".

## 1. Render: the API (about 5 minutes)

1. Go to **render.com** and choose **Get Started**, then **Sign in with GitHub**.
2. Click **New +** (top right), then **Blueprint**.
3. Choose the **Vested** repo (click **Configure account** and allow access to it if it isn't listed),
   then pick your branch.
4. Render reads `render.yaml` and shows one service, **vested-api** (Free). Click **Deploy Blueprint**.
   No credit card is needed for the free plan.
5. Wait for the deploy to say **Live** (3-5 minutes the first time).
6. Copy the service URL at the top of the page, something like `https://vested-api-xxxx.onrender.com`.
   Check it: opening `https://vested-api-xxxx.onrender.com/api/health` should show `{"ok":true}`.

## 2. Vercel: the website (about 5 minutes)

1. Go to **vercel.com** and choose **Sign Up**, then **Continue with GitHub** (Hobby plan, free).
2. Click **Add New...**, then **Project**, and **Import** the Vested repo.
3. On the configure screen:
   - **Root Directory:** click **Edit** and choose **web**.
   - **Framework Preset:** Next.js (it detects this on its own).
   - **Environment Variables:** add
     - Name: `API_ORIGIN`
     - Value: your Render URL from step 1.6, with **no slash at the end**
       (e.g. `https://vested-api-xxxx.onrender.com`)
4. If you're deploying `pitch-updates` rather than `main`, set it under
   **Settings > Environments > Production > Branch Tracking** after the first deploy, then redeploy.
5. Click **Deploy**. In 1-2 minutes you get a link like `https://vested-xxxx.vercel.app`. That's the link to share.

`API_ORIGIN` is read when the site is **built**. If you ever change it, go to **Deployments**, open the
latest one, click **...**, then **Redeploy**.

## 3. Before you send the link

Render's free service sleeps after about 15 minutes with no visitors. The first visit after that takes
30-60 seconds to wake it. The site shows "Waking up the demo server. This takes about 30 seconds." at the top
and loads on its own when the server is ready. To skip the wait entirely, open your Render health link a minute
beforehand, or have a free monitor (UptimeRobot or cron-job.org) visit `/api/health` every 10 minutes.

Every time Render wakes up or redeploys, the demo data resets to the original fictional St. Agnes data,
so anything clicked during a demo is wiped clean for the next person.

## Note for your professor

> Vested demo: https://vested-xxxx.vercel.app
> The first load can take up to a minute while the free server wakes up.
> Use the "Demo: viewing as" switcher at the bottom left of the sidebar to see the app as the
> parish business manager, the pastor, or the Vested team. All parish data is fictional.
> The public legacy page is under "Legacy page" in the sidebar.

## If something goes wrong

| What you see | Fix |
|---|---|
| Render build fails on `pip install` | Check the log; usually a typo in `requirements.txt` |
| Website loads but says it couldn't load data | Render is asleep (wait a minute) or `API_ORIGIN` is wrong (no trailing slash, starts with `https://`) |
| Vercel build fails | Make sure Root Directory is `web` |
| Changes don't appear | Push to the branch Vercel and Render are tracking |
