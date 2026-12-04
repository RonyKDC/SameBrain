# Same Brain?

Free mind games with friends, people nearby, or anyone. Version 0.3.

## What is in this version

- Four games, five rounds each, played in turns (no need to be online together):
  Same Brain (think alike), Guess Me (read their mind), Mind Meld (pick the same word),
  Brain Sprint (quick puzzles, fastest wins)
- Daily Brain: five puzzles a day, same for everyone, with leaderboards
- Opponents: anyone, someone in your country, someone nearby (radar), a friend,
  a challenge link (WhatsApp etc.), or a practice bot when nobody is free
- Radar with radius 1 to 100 km; location is optional and only used for the radar
- Friends: both players must tap Add friend after a game
- Ready-made reactions only, no free chat
- Levels, day streaks, ten badges, brain type with a shareable image card
- Leaderboards: friends, nearby, country, world
- Recovery code to continue on another phone (no phone number or email needed)
- Block and report
- Activity page at /admin
- Data saved in a Postgres database (or a local file when testing)

## Settings (environment variables)

| Name | What it does |
|---|---|
| `DATABASE_URL` | Postgres connection string (from Neon). Without it, data goes to `data/state.json`, which Render's free plan wipes on every restart. |
| `ADMIN_KEY` | Password for the activity page: `/admin?key=YOUR_KEY`. |
| `GOOGLE_VERIFY` | Google Search Console "HTML tag" code. |

## Try it on your computer

    npm install
    node server.js

Open http://localhost:3000/?demo in two different browsers (or one normal and one
private window). `?demo` pretends you are in Beirut for the radar.

## Files

- `server.js` the server: players, games, matching, friends, saving, activity page
- `games.js` game rules, Mind Meld categories, puzzle generator
- `questions.json` questions for Same Brain and Guess Me, edit freely
- `public/index.html` the whole app screen
