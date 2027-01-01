# Cramless

Landing page and v1 of the APUSH study loop.

- `/` is the landing page. Its buttons go to the free diagnostic.
- `/diagnostic` is a free 10-question diagnostic. No login. It ends with the student's weakest units.
- `/login` sends a Supabase login email containing a link and a login code. Cloudflare Turnstile checks each request, so bots can't burn the email quota.
- `/study` shows progress per unit and the days left until the exam (May 7, 2027).
- `/session` is the daily session: 15 questions, 9 of them from the 3 weakest units. A 15-minute timer shows a notice when time is up but doesn't stop the session.
- `/admin` shows weekly active students. It only works for emails in the `admins` table.

## Study app setup (Supabase)

Do these steps once, in this order.

### 1. Create the database

1. Create a project at supabase.com.
2. Open the SQL editor and run all of `supabase/migrations/20261202000000_study_loop.sql`. It creates the tables, Row Level Security policies, grading triggers and admin functions.
3. Then run the other migrations in `supabase/migrations/`, in filename order:
   - `20261203000000_weekly_actives_and_resume.sql`: session resume and the weekly-actives numbers.
   - `20261203000001_grants.sql`: table access for the browser. New Supabase projects don't grant this automatically; without it every request fails with "permission denied".
   - `20261203000002_daily_session_rules.sql`: a daily session counts only with at least 10 answers, only to its own picked questions, dated by its last answer.
   - `20261203000003_time_zone.sql`: the student's time zone on their profile.
   - `20261214000000_weekly_report.sql`: the weekly report on the admin page.
   - `20270101000000_lock_rls_auto_enable.sql`: stops the browser roles calling `rls_auto_enable()`. Does nothing if the project doesn't have it, and stops with an error if it isn't an event trigger.
   - `20270101000001_daily_session_limit.sql`: at most 20 new sessions per account in any 24 hours.

   Every migration is safe to run again. To rebuild, run them all in order.
4. In the SQL editor, run all of `supabase/seed.sql`. This loads the 135 questions. Run it again whenever the questions change.

If you use the Supabase CLI instead: `supabase link`, then `supabase db push`, then run `seed.sql` in the SQL editor.

### 2. Set up login

In Supabase, go to Authentication:

- **URL Configuration**: set Site URL to `https://trycramless.com`. Add `https://trycramless.com/**` and `http://localhost:5173/**` to Redirect URLs.
- **Email Templates**: edit both "Magic Link" and "Confirm signup" so the email shows the code as well as the link. Don't say how many digits it has. The subject can be `Your Cramless code: {{ .Token }}`. Students who open Cramless inside TikTok or Instagram should type the code, because a tapped link opens in a different browser that does not have their diagnostic.

  ```html
  <h2>Your Cramless login</h2>
  <p>Your code: <strong>{{ .Token }}</strong></p>
  <p>Or tap this link: <a href="{{ .ConfirmationURL }}">Log in to Cramless</a></p>
  ```

- **SMTP Settings**: use custom SMTP (Resend, sending from hello@trycramless.com). Supabase's built-in email is only for testing.
- **Email OTP length**: 8 digits. The code box accepts 6 or 8 (`CODE_LENGTHS` in `src/study/plan.js`).

### 3. Connect the site

Under Project Settings > API, copy the Project URL and the **anon** (or **publishable**) key. Never use the `service_role` or secret key.

- Locally: copy `.env.example` to `.env.local` and fill in both values.
- On Netlify: go to Site configuration > Environment variables, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, then redeploy.

Account deletion runs in a Netlify Function (`netlify/functions/delete-account.mjs`) that needs two more variables, set only in Netlify (Site configuration > Environment variables), never in `.env.local` files that get committed and never with a `VITE_` prefix:

- `SUPABASE_URL`: the same Project URL.
- `SUPABASE_SERVICE_ROLE_KEY`: the service role (or secret) key. It never reaches the browser. The function checks the student's login token and deletes only that user; their profile, sessions and answers are removed with them.

The build adds your Supabase URL to the Content-Security-Policy automatically. It stops with an error if a key looks like a service role or secret key. If the variables are missing, the landing page still builds and the study app says it isn't connected.

### 4. Turn on bot protection (Cloudflare Turnstile)

Every "email me a code" request (first send, "Send a new code", and the expired-link screen) carries a Turnstile token. Supabase checks it with the secret key.

- The **site key** is public. It is committed in `.env.production` as `VITE_TURNSTILE_SITE_KEY`, because Netlify forces that variable to be secret, which hides it from local builds. Production builds (`vite build`) read it from there.
- The **secret key** goes only in Supabase: Authentication > Bot and Abuse Protection > Enable CAPTCHA protection > Turnstile. Never in the repo or in Netlify.
- Order matters. Deploy a build that has the site key first, then turn captcha on in Supabase. Once it is on, any build without the site key can't send login codes.
- The widget's hostname list must include every address that shows login: `trycramless.com` (covers `www.`) and each Netlify draft alias such as `study-loop-v1--trycramless.netlify.app`. Random draft addresses like `<hash>--trycramless.netlify.app` aren't covered, so deploy drafts with `--alias`.
- For local tests without the real key, use Cloudflare's test site key `1x00000000000000000000AA` with captcha off in your Supabase project.

If Turnstile can't load (blocked network, old in-app browser), the login form says so and shows a Try again button.

### 5. Make yourself an admin

Log in once on the site with your email, then run this in the SQL editor. Only emails in `public.admins` can load `/admin`: the database functions behind it refuse everyone else, and the page shows a 404.

```sql
insert into public.admins (email) values ('you@example.com');
```

Then open `/admin`.

## Weekly active students

A student is active in a week if they completed at least one **daily session** in it. Weeks run Monday 12:00 a.m. to Sunday 11:59 p.m. in America/New_York. The goal is 300.

- Students who only finished the diagnostic that week are shown separately as "Diag. only" and are never counted as active.
- "Weeks in a row at 300+" counts finished weeks back from last week. The current week adds 1 once it has already reached 300.
- On the site: `/admin` shows the last 12 weeks, the rolling last 7 days and the streak of weeks at 300+.
- In the Supabase SQL editor:

  ```sql
  select * from public.weekly_actives order by week_start desc;
  ```

Students' own streaks and "today" use the time zone saved on their profile. It is taken from the phone at signup and follows the phone after that, but changes at most once every 24 hours (enforced in `set_my_time_zone()`).

A daily session counts for a day once it has at least 10 answers. Students can end a session from 10 answers. If the final save fails, the app completes the session the next time it loads: right away if every question was answered, or later if it has 10+ answers from an earlier day. The day is the day of the last answer, and answer times come from the database.

## Security model

- Every table has Row Level Security enabled. Students can only read their own profile, sessions and answers.
- Questions are public, because the diagnostic works without login. That includes the answer key, so a determined student could look up answers. They would only be fooling themselves.
- The database grades every answer and counts every score. The browser can't mark an answer correct or change a score.
- `admins` and the `weekly_actives` view can't be read from the browser. The admin page goes through `admin_summary()` and `admin_weekly_actives()`, which first check that the caller's confirmed email is in `admins`.
- An account can start at most 20 sessions in any 24 hours, diagnostics included (`limit_daily_sessions` trigger). Resuming and finishing are never blocked.
- `/api/delete-account` allows 5 requests a minute per IP address (Netlify rate limiting, set in the function). The Free plan allows 2 such rules per project; this is the only one.
- Only the anon key is in the frontend. The service role key lives only in Netlify's environment variables, used by the delete-account function.

## Questions

The questions live in `content/questions/unit-1.js` to `unit-9.js`: 15 per unit, in sets built around a short source. Each file explains how to edit it. After editing, run:

```bash
npm run seed
```

This checks every question (4 choices, a valid answer, unique ids, 10 diagnostic questions in total) and rewrites `supabase/seed.sql`. Then run `seed.sql` in Supabase again.

Students see the answer choices in a shuffled order. Quoted sources come from public-domain texts (old translations and U.S. government documents) and were written from memory. Check each quote against its source before launch.

## Tests

```bash
npm test
```

This runs the question-picking and streak tests (weakest-unit ranking, the 60/40 split, preferring unseen questions, pasted codes, streaks across time zones).

## Before you deploy

`CONTACT_EMAIL` in `src/config.js` is hello@trycramless.com. It is shown on the privacy page, the footer, the account page and the error screens.

If the site address changes, update `SITE_URL` in the same file so share previews point at the right place.

## Run locally

```bash
npm install
npm run dev
```

## Deploy to Netlify

1. Push this folder to a Git repo.
2. In Netlify, choose Add new project and import the repo. `netlify.toml` sets the build command (`npm run build`) and publish folder (`dist`).

## Old waitlist signups

The waitlist is closed. `index.html` keeps a hidden copy of the form so Netlify keeps showing the signups already collected: open your project, then Forms, then `waitlist`, and export to CSV.

## Track videos

Give each video its own link, such as `https://trycramless.com/?src=tt1`. The landing page buttons carry `src` on to `/diagnostic`, and the browser remembers the first one it saw. When the student makes an account, it is saved in their signup data as `source` (`direct` if there was none). To count signups per link, run this in the Supabase SQL editor:

```sql
select raw_user_meta_data ->> 'source' as source, count(*)
from auth.users
group by 1
order by 2 desc;
```

## Rename the app

Edit `APP_NAME` in `src/config.js`. `TAGLINE` in the same file sets the headline. The page, browser title and footer all read from there.

## Share image

`public/og.png` is a screenshot of `tools/og-card.html` at 1200x630. To remake it, run `npm run dev`, open `/tools/og-card.html` and screenshot it at that size.

## Security headers

`netlify.toml` sets the basic security headers. The Content-Security-Policy is written to `dist/_headers` by `vite.config.js`, so it can allow your Supabase project. If you add an outside script, font or analytics tool, allow it in `src/securityHeaders.js`, or the browser will block it. PostHog (anonymous usage stats, see `src/analytics.js`) is already allowed there.
