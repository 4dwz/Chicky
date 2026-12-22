# Dawam (دوام): restaurant operations demo

A working demo of a daily-operations app for 4 restaurant branches in Amman: opening and closing checklists, photo proof, temperatures, QR checks, alarms for late tasks, a manager daily report, an owner dashboard, and shortage requests to the warehouse.

Arabic first with full right-to-left layout. One tap switches to English.

**All data stays on the phone.** There is no server and no paid service. Names, photos and history are made-up sample data.

## Open it on your phone

You need a computer (Windows, Mac or Linux) and a phone on the **same Wi-Fi**.

1. On the phone, install **Expo Go** from the App Store or Google Play.
2. On the computer, install **Node.js 20 or newer** from nodejs.org.
3. Get the code. The repository is private, so sign in to GitHub first. Either:
   - On github.com/4dwz/Chicky, switch to the branch `claude/restaurant-demo-app-4t0mgi`, then **Code > Download ZIP** and unzip it, or
   - `git clone -b claude/restaurant-demo-app-4t0mgi https://github.com/4dwz/Chicky.git`
4. Open a terminal in that folder and run:
   ```bash
   npm install
   npx expo start
   ```
5. A QR code appears in the terminal.
   - **Android:** open Expo Go and tap "Scan QR code".
   - **iPhone:** open the normal Camera app, point it at the QR code and tap the banner.
6. The first load takes up to a minute. After that it opens fast.

If the phone cannot connect (office Wi-Fi often blocks it), stop the server and run `npx expo start --tunnel` instead.

The app uses Expo SDK 58. If Expo Go says the project is for a different SDK, update Expo Go from the store.

## Demo accounts

Pick a role on the first screen. To type a username instead, every password is `1234`.

| Role | Username | Who |
|---|---|---|
| Owner | `owner` | Sees all 4 branches |
| Branch manager | `rami` | Khalda (next to TOP & TOP) |
| Pizza employee | `yousef` | Khalda, pizza section |
| Dining hall employee | `omar` | Khalda, dining hall |
| Warehouse | `samer` | Prepares shortage requests |

Every other branch has its own manager and employees too (for example the Tabarbour manager is `fadi`). All usernames are in `src/data/seed/catalog.ts`.

## Hidden demo controls

The only "Demo" mark is the small **تجريبي · 10:45** badge at the top. **Press and hold it** to open the demo tools:

- Move the clock forward 1, 5, 15 or 60 minutes, or jump to the next alarm.
- Sign in as any role.
- **Reset demo**: all data goes back to the start (10:45 AM today).

The demo always starts at 10:45 AM Amman time, whatever the real time is, so the same tasks are due every time you show it.

## Demo script

A 5-minute script in Jordanian Arabic is in [`docs/demo-script-ar.md`](docs/demo-script-ar.md).

What was found and changed in the December 2026 audit is in [`docs/audit-2026-12.md`](docs/audit-2026-12.md).

## Why it is built this way

The reasons behind the main decisions (data on the phone, rules, right-to-left, design, alarms, what is demo-only) are in [`docs/WHY.md`](docs/WHY.md).

## What was tested

- 43 unit tests for the rules and the storage (status, alarms, roles, report, shortages, reset, and one per bug fixed in the December 2026 audit): `npm test`
- Two browser runs on the web build at phone size with a fake camera, each in Arabic and in English. Start `npx expo start --web --port 8081` first.
  - `node e2e/demo-walkthrough.cjs ar` (or `en`): all 8 demo steps, role limits, out-of-range temperature, reset. 36 checks.
  - `node e2e/edge-cases.cjs ar` (or `en`): double taps, no internet, full phone storage, unsaved work, wrong links, every page opened by every role, work after midnight. 40 checks.
- Typecheck (`npm run typecheck`) and lint (`npx expo lint`) pass.
- Android and iOS bundles build (`npx expo export -p android -p ios`).

**Not tested yet on a real phone.** The camera, the QR scanner, alarm sound and vibration need a check on an actual iPhone and Android.

## Known limits of this demo

- **Sign-in is for show.** Every password is `1234`, the first screen signs you in as anyone, and holding the demo badge switches to any role. Pages and data are blocked by role inside the app, but real protection needs real accounts and a server. Do not give this version to staff.
- **Old photos are hidden, not erased,** when the retention period ends.
- **The web version needs internet to open.** Once open it keeps working offline; refreshing the page offline does not.
- **Alarms ring only while the app is open.** In the real version, alarms come from the server as push notifications, so they ring even when the app is closed. That needs a server and a separate app build, not Expo Go.
- **iPhone:** while the app is open, the alarm plays even with the silent switch on. When the app is closed, iPhone notifications follow silent mode and Focus. Breaking through silent mode needs Apple's "Critical Alerts" permission, which Apple grants only on request.
- **Android:** "Do not disturb" blocks alarm sounds unless the app is allowed through. Some cheap phones (Xiaomi, Oppo, Realme and others) delay notifications to save battery unless battery saving is turned off for the app.
- **QR codes are not printed yet.** Use the "simulate scan" button, or make a QR code with the text `WC-khalda-top` to test real scanning at the Khalda (TOP & TOP) bathroom.
- Sample photos in the history are simple drawings. Photos you take in the demo are real camera photos and stay on the phone.

## Code layout

```
src/app/          Screens (Expo Router)
src/data/         Data layer: types, rules engine, sample data, local storage
  repository.ts   The interface every screen uses
  local/          Phone-only storage (to be replaced by Supabase)
  rules/          Status and alarm rules, plain TypeScript, reusable on the server
  seed/           Sample branches, staff, checklists and 30 days of history
src/ui/           Shared components, theme, camera, QR scanner, alarm center
src/i18n/         Arabic and English text
```

Screens only talk to the `Repository` interface in `src/data/repository.ts`. To move to Supabase, write a `SupabaseRepository` that implements the same interface; the screens do not change.
