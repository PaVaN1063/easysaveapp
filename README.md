# EasySave

A personal site for viewing Instagram profiles, downloading reels, viewing LinkedIn profiles, merging video clips, and resizing photos. YouTube is turned off for now.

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

### Merge clips

Videos are joined in the browser with [Mediabunny](https://mediabunny.dev) (MPL-2.0), so nothing is uploaded and it costs nothing. The result is an MP4 (H.264 and AAC) in the shape of the first clip, up to 1080p and 60 frames a second. `lib/merge.ts` joins the pictures and `lib/join-audio.ts` joins the sound. It needs a recent Chrome, Edge or Safari, and very long videos may run out of memory on a phone.

### Photo resizer

Crops a photo and saves it as a JPG at an exact size, for example 413 × 531 pixels and 50 KB. `lib/photo.ts` looks for the best quality that fits, then fills the last bytes with empty comments, so the file is exactly that size and the picture doesn't change. 1 KB is 1,000 bytes. This also runs on the device.

### Adding a tool

Add it to `TABS` in `components/Toolkit.tsx`. With `extra: true` it goes behind the More tab on phones. Keep three tools on the bar.

### Good to know

- The Apify token stays on the server. Each lookup is capped at $0.05.
- `lib/shape.ts` turns Apify's answers into what the screen shows. If you switch to another Apify tool, change it there and in the matching file under `app/api`.
- The name is in `lib/site.ts`.

Run `npm test` to check the link handling, login, sound joining and lookups against a fake Apify server.

## License

MIT, see `LICENSE`.
