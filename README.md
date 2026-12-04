# Same Brain? / نفس المخ؟

Free mind games in English and Arabic. Version 0.5.

## Games and features

- Free: Same Brain, Mind Meld, Brain Sprint, Daily Brain, Brain Hour
- Full access (free on request during launch, approved in the admin area): Guess Me, Shou Hayda?!
- Shou Hayda?!: party charades on one phone, two teams, act / describe / draw / one word, golden cards
- Brain Hour: live quiz every day at 21:00 Beirut time, ten questions, results by player and area
- Area Wars: game points go to your area (Lebanese areas, other countries count as a whole), weekly winner
- Groups with invite links and a weekly leaderboard
- Player-written questions, reviewed in the admin area, shown with the author's name
- Seasons of 4 weeks: season leaderboard, medals for the top 10, a season avatar at 300 xp
- Accounts with email confirmation and password reset (needed only to ask for full access)
- English and Arabic, with right-to-left layout
- Search pages: /games/same-brain, /games/mind-meld, /games/brain-sprint, /games/guess-me,
  /games/shou-hayda, /brain-hour, /play-with-people-nearby, and Arabic versions under /ar
- Admin area at /admin: overview, history, log, messages, access requests, players, accounts,
  questions, Brain Hour (start a test now), groups and Area Wars, reports, announcement

## Settings (environment variables)

| Name | What it does |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string. Without it, data goes to a file Render wipes on restart. |
| `ADMIN_PASSWORD` | Admin password (falls back to `ADMIN_KEY`). |
| `ADMIN_USER` | Admin username, default `admin`. |
| `ADMIN_TZ` | Time zone for admin times, e.g. `Asia/Beirut`. |
| `RESEND_API_KEY` | Resend.com API key for confirmation and password emails. Without it, confirm accounts by hand in Admin > Accounts. |
| `MAIL_FROM` | Sender, e.g. `Same Brain <hello@playsamebrain.com>`. The domain must be verified in Resend. |
| `SITE_URL` | `https://playsamebrain.com`, used in email links and search pages. |
| `BRAIN_HOUR` | Daily start time, default `21:00`. |
| `BRAIN_HOUR_TZ` | Time zone for Brain Hour, default `Asia/Beirut`. |
| `GOOGLE_VERIFY` | Google Search Console HTML-tag code. |

## Try it on your computer

    npm install
    node server.js

Open http://localhost:3000/?demo in two different browsers.

## Files

- `server.js` the server
- `games.js` game rules and round building
- `content.js` Mind Meld categories, Shou Hayda?! cards, Lebanese areas (English and Arabic)
- `questions.json` questions for Same Brain, Guess Me and Brain Hour (English and Arabic)
- `pages.js` the search-engine pages
- `store.js` saving to Postgres
- `admin.js` the admin area
- `public/index.html` the app screen
