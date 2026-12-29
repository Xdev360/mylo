# Mylo app

The new Mylo app, built from the Figma file `V9DfX3Oc3FSM9T9P9YYb7X` (page "Mylo · Launch",
frame "App · Developer handoff"), on the existing Supabase project. Web app first (PWA),
designed at 393 x 852 and working from 360 to 430 wide.

- `npm run dev` serves it on http://localhost:3300
- Every screen keeps its Figma code (C2, E1, CT0...) in a comment, so it can be checked
  against the frame it came from.
- Tokens are the handoff's, in `app/globals.css`, light and dark.

Build order is the handoff's: Phase A (Launch 1) first, each later phase behind its
release flag (launch1, u1_1, u1_2, u1_3, u2_0, u2_1).

## Where things are

| Folder | What is in it |
| --- | --- |
| `app/` | One folder per address in the app. Pages are thin: they pick a screen from `components/`. |
| `components/shell/` | What sits around every screen: sidebar, tab bar, page changes, banners, the tour. `Later.tsx` holds the parts that load after the first screen. |
| `components/ui/` | Shared pieces: icons, sheets, headers, skeletons, confirm boxes, the mic. |
| `components/mylo/` | The Mylo character. |
| `components/today/`, `goals/`, `chat/`, `rooms/`, `social/`, `rewards/`, `profile/`, `world/`, `ai/`, `receipts/`, `settings/`, `signin/` | One folder per part of the app. |
| `components/games/` | Chess, Scrabble, Chance, Mylo Cards, challenges. |
| `components/apps/` | The Apps tab and the Store. `mini/` holds Lift, Resub, Stride and Wake. |
| `lib/` | The logic behind those screens, in matching folders. Each folder's `index.ts` is the way in (`@/lib/rooms`). |
| `lib/core/` | Small helpers with nothing Mylo about them: dates, saved state, springs. |
| `lib/account/` | Signing in, the server connection, syncing, settings, push. |
| `lib/server/` | Runs only on the server: emails and link pictures. |
| `styles/` | One file per part of the app. Colours and text sizes are in `app/globals.css`. |

## Keeping it fast

- A closed sheet draws nothing. `Sheet` and `BareSheet` do this for you (`lib/core/linger.ts`).
- Anything that moves forever should rest off screen: `useSeen()` in `lib/core/seen.ts`.
- Something every screen has but nobody needs at once goes in `components/shell/Later.tsx`.
- Chats are kept on the device (`lib/rooms/cache.ts`) and cleared on sign out. Never add view-once photos or deleted messages to it.
- In a chat, only bubbles that changed draw again. Give `Bubble` steady handlers, not new ones each time.
