# Mylo, the 3D website

Astro site. The home page is a world you drive through; the other pages are plain and fast.

Double click **Start website.command** (Mac), or:

    npm install
    npm run dev      # http://localhost:4330

## Where things are
| Path | What |
| --- | --- |
| `src/world/world.js` | The world: car, roads, houses, rooms, themes, camera |
| `src/world/gfx.js` | The look: surfaces, sky, water, snow, particles, film pass |
| `src/site/app.js` | Buttons, cards, menus and driving |
| `src/pages` | Home and the plain pages |
| `src/lib/content.ts` | The words on the plain pages (copied from the live site) |
| `public/w` | Pictures and the two Mylo models |

## Staying light
- Words, links and one picture show first. The world loads after that.
- Every surface (grass, snow, wood, brick, knit) is made by code on the visitor's device. None are downloaded.
- Four quality levels, picked per device. Add `?q=0` to `?q=3` to the address to see each one.
- If the speed drops, the picture gets slightly softer by itself, then the extra effects switch off.
- On data saver or 2G the world only loads when the visitor taps Hop in.

## Forms
| Address | Does |
| --- | --- |
| `/api/waitlist` | Saves an email in Supabase (`waitlist`, source `site:<what they want>`) and tells the team. |
| `/api/bug` | Files a bug report. **The Mylo app uses this too, keep the address.** |
| `/api/inquiry` | Saves "Want one like this?" in `bug_reports` (kind `inquiry`) and emails hello@wintechstudio.com once mail is set up (`INQUIRY_EMAIL` changes it). If both fail the page offers WhatsApp. |

Mail needs `RESEND_API_KEY` or `BREVO_API_KEY` in Vercel.

## New apps show up by themselves
`scripts/apps.mjs` runs before every build. It reads names, descriptions and what is out from
`mylo-app/lib/apps/catalogue.ts` and `unlocks.ts`, so releasing an app there updates the garage on the next deploy.
A brand new app also needs an icon on the shelf (`ids` in `src/world/world.js` and `APPS` in `src/site/app.js`).

## Still to come
Comic pages for Episode 1, and Episodes 2 and 3.
