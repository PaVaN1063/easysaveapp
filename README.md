# EasySave

A personal site for viewing Instagram profiles, downloading reels, and viewing LinkedIn profiles. YouTube is turned off for now.

## Run it on your PC

1. Install Node.js 22 or newer.
2. Copy `.env.example` to `.env.local` and fill in the three values.
3. Run `npm install`, then `npm run dev`.
4. Open http://localhost:3000.

## Put it on Vercel

Import the repository in Vercel. Add `SITE_PASSWORD`, `SESSION_SECRET` and `APIFY_TOKEN` under Settings > Environment Variables, then deploy again.

## How it works

| Tool | Apify tool used |
|---|---|
| Instagram reel | `apify/instagram-scraper` |
| Instagram profile, picture and latest posts | `apify/instagram-profile-scraper` |
| Instagram stories and highlights | `goat255/instagram-stories-highlights-scraper` |
| LinkedIn profile | `cornersight/linkedin-profile-details` |

- The Apify token stays on the server. Each lookup is capped at $0.05.
- `lib/shape.ts` turns Apify's answers into what the screen shows. If you switch to another Apify tool, change it there and in the matching file under `app/api`.
- The name is in `lib/site.ts`.

Run `npm test` to check the link handling, login and lookups against a fake Apify server.

## License

MIT, see `LICENSE`.
