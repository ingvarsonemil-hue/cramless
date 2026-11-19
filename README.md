# Cramless

Landing page, fake demo and waitlist. It exists to test one thing: will 10 US high school students with a real exam date join within 30 days of the TikTok and Instagram videos?

The page is aimed at AP US History students. There is no demo: it explains what is being built and collects waitlist signups.

## Before you deploy

Set `CONTACT_EMAIL` in `src/config.js`. It is shown on the privacy page and in the footer, and `npm run build` fails while it is empty. For a local build without it, run `ALLOW_PLACEHOLDER=1 npm run build`.

If the site address changes, update `SITE_URL` in the same file so share previews point at the right place.

## Run locally

```bash
npm install
npm run dev
```

There is no Netlify in local dev, so `vite.config.js` answers form posts with a 200 and logs the payload in the terminal as `[waitlist] ...`. Nothing is saved.

## Deploy to Netlify

1. Push this folder to a Git repo.
2. In Netlify, choose Add new project and import the repo. `netlify.toml` sets the build command (`npm run build`) and publish folder (`dist`).
3. Open Project configuration > Forms and enable form detection. If it is off, signups fail with a 404.
4. Redeploy, because Netlify only finds the form during a build.
5. Submit one test signup on the live URL and confirm it appears.

## See form submissions

In Netlify, open your project, then Forms, then `waitlist`. You can export to CSV there. Each entry has `email`, `exam_date`, `subject` and `source`.

Netlify Forms cannot block duplicate emails. The localStorage flag only stops repeat signups on the same device, so remove duplicates when you export and count unique emails.

## Track videos

Give each video its own link, such as `https://your-site.netlify.app/?src=tt1`. The `src` value is saved as `source`. Links with no `src` are saved as `direct`.

## Rename the app

Edit `APP_NAME` in `src/config.js`. `TAGLINE` in the same file sets the headline. The page, browser title and footer all read from there.

## Share image

`public/og.png` is a screenshot of `tools/og-card.html` at 1200x630. To remake it, run `npm run dev`, open `/tools/og-card.html` and screenshot it at that size.

## Security headers

`netlify.toml` sets a Content-Security-Policy and related headers. If you add an outside script, font or analytics tool, allow it there or the browser will block it.
