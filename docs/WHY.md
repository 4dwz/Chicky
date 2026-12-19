# Why Dawam is built this way

This file explains the decisions behind the demo, so anyone picking it up (a person or another AI chat) knows what is deliberate and what is still missing. For setup steps, see `README.md`. For the demo script, see `docs/demo-script-ar.md`.

## What this is

A **working demo** of a daily-operations app for one company with 4 restaurant branches in Amman. It runs in **Expo Go** on a phone, with sample data, and no server. It exists to show the owner how the real app would work before money is spent on a backend.

The 4 branches:

| Branch id | Location | Brands |
|---|---|---|
| `khalda-top` | Khalda, next to TOP & TOP | Chicky + StarWood Pizza |
| `yasmeen` | Dahiyat Al-Yasmeen | Chicky + StarWood Pizza |
| `tabarbour` | Tabarbour | Arab Fried Chicken + StarWood Pizza |
| `khalda-sedeen` | Khalda, next to Sedeen Hotel | Burger Hut |

## The main decisions

### Expo + React Native + TypeScript, opened in Expo Go
- **Why:** the owner asked to try it on a phone without installing anything from a store and without paying for builds. Expo Go opens it from a QR code.
- **Consequence:** Expo Go only includes Expo's own native modules. So the demo uses only those: `expo-camera` (photos and QR), `expo-audio` (alarm sound), `expo-file-system` (saving photos), `@react-native-async-storage/async-storage` (data).
- **SDK 58** was the latest stable Expo SDK when this was built.
- Screens use **Expo Router**: every file in `src/app/` is a screen. Non-screen code lives outside `src/app/`.

### All data on the phone, behind one interface
- **Why:** the brief said "no backend or paid services yet", but the real app will use Supabase.
- `src/data/repository.ts` defines a `Repository` interface. **Screens only talk to that interface**, never to storage directly.
- `src/data/local/LocalRepository.ts` is the phone-only version. It stores one JSON database in AsyncStorage and saves photos as files in the app's document folder (on the web build, as data URLs).
- To move to Supabase: write `SupabaseRepository` with the same methods. The screens should not need to change.
- `LocalRepository` already checks who may see what (an employee sees only their branch and section; restricted photos only for manager and owner). That mirrors the row-level security the Supabase version will need, so the rules are designed once.

### Rules are plain functions
- `src/data/rules/engine.ts` holds task status, alarm timing, report counts and percentages as pure TypeScript with no React and no storage.
- **Why:** the same code can run on the server later (for push alarms and reports), and it is easy to unit test (`npm test`).

### Tasks are calculated, not stored
- A checklist item is a **template** (time or repeat interval, photo/QR/temperature requirements). Each day's tasks are **computed** from templates; only **completions** are stored.
- **Why:** when the owner edits a checklist, every employee sees the change immediately, with nothing to migrate. Each task has a stable key such as `khalda-top_dough_temp@2026-12-16` or `...@2026-12-16@10:15` for repeating tasks.

## Time and status rules

- **Amman time is fixed at UTC+3.** Jordan stopped changing clocks in 2022. A fixed offset avoids depending on time-zone data, which is unreliable on some cheap Android phones.
- **Opening checklist** opens 90 minutes before the branch opens and must be done by opening time. **Closing checklist** runs until 45 minutes after closing.
- **Repeating tasks** (bathroom every 15 minutes, fridge temperatures every 2 hours) can be done a little early: up to 15 minutes, or a third of the interval if that is shorter.
- **Status:**
  - on time: done within 5 minutes of the due time;
  - late: done after that;
  - missed: not done before the next round, or before the checklist window ends;
  - "overdue": not done yet and past the 5 minutes; it counts as late in reports.
- **Alarms:**
  - the employee is alarmed when a task is due, and again 5 minutes late;
  - the manager is alarmed 10 minutes late, or 5 minutes late for 15-minute tasks;
  - only one manager alarm per task;
  - if nobody from that section is on shift, the manager is alarmed instead.
- All these numbers are sample values. The owner can change them in **Settings**, along with opening hours, temperature ranges and photo retention (60 days).

## Arabic first, right to left

- Arabic is the default; one tap switches to English (`src/i18n/`).
- React Native's built-in right-to-left switch (`I18nManager.forceRTL`) needs an app restart. That is bad on a shared kitchen phone and does not work well in Expo Go.
- So the app **flips its own layout**: `useI18n().dir` gives the row direction and text alignment for the chosen language, and every screen uses it.
- Branch landmarks are written in Arabic letters ("بجانب توب آند توب") because English inside Arabic text with brackets breaks the line order.
- Font: **IBM Plex Sans Arabic**, which is clear at small sizes and covers both languages.

## Design rules (from the brief)

- One main color (dark teal `#0E5E55`) and one accent (amber `#E5A031`) on an off-white background (`#F6F4EF`). Defined in `src/ui/theme.ts`.
- **Red only means late, missed or out of range.** Warnings that are not failures (a wrong QR code, a wrong password, "due now") use the amber accent.
- No gradients, shadows, glass effects, emojis or purple. Corner radius is small (6).
- Built for busy kitchens and cheap phones:
  - big buttons;
  - a number pad for temperatures instead of the keyboard;
  - +/− steppers and quick chips for quantities;
  - almost no typing.
- Loading placeholders (grey skeleton bars) instead of blank screens.

## Photos, QR codes and temperatures

- **Live camera only, no gallery**, so a photo always proves the task was done now.
- **Bathroom photos** show a "make sure nobody is in the picture" notice first.
- **Staff appearance photos** (uniform, beard, neatness) are visible to managers and the owner only.
- **QR codes** prove the employee was standing at the place, such as inside the bathroom. Codes are not printed yet, so the demo has a "simulate scan" button. A QR code with the text `WC-khalda-top` works for a real scan at that branch. The web build has no scanner, only the simulate button.
- **Out-of-range temperature:**
  - the result screen turns red and shows fix steps;
  - the manager gets an alarm;
  - a re-check task appears, due within 15 minutes.

## Alarms on a real phone

- The demo plays the alarm sound and vibrates **only while the app is open**. It uses `playsInSilentMode`, so an open app rings even with the iPhone silent switch on.
- Alarms with the app closed need **push notifications sent from a server**, plus a proper app build (not Expo Go). That is part of the full version.
- **iPhone:** closed-app notifications obey silent mode and Focus. Ringing through them needs Apple's "Critical Alerts" permission, which Apple must approve.
- **Android:** "Do not disturb" blocks sound unless the app is allowed. Battery saving on brands like Xiaomi or Oppo can delay alarms.

## Shortages

- An employee sees only items that their branch's brands use and their own section uses. For example, a pizza employee sees mozzarella but not burger-only Swiss cheese.
- Status steps: new → preparing → sent → received. The warehouse moves the steps; the branch can confirm "received".
- Any step pressed by mistake can be undone ("Undo last step"). The undo is kept in the request's history, so nothing disappears quietly.
- When moving to "sent", the warehouse enters what actually left (it starts at the requested amount). If 40 kg was asked for and only 30 kg was left, the card shows "Requested 40 · Sent 30" and "10 kg short". The warehouse can still correct the amount until the branch confirms receipt.
- The warehouse can record a send nobody asked for ("Send without a request"). It starts at "sent", is marked "Not requested", and the branch confirms it like any other delivery, so the owner sees every movement.
- This replaces the shortages WhatsApp group. The other 7 WhatsApp groups appear in the app as "in the full version".

## Demo-only parts (removed in the real app)

- **The only "Demo" mark** is the small «تجريبي» badge at the top, as requested. Press and hold it to open the hidden demo tools: move time forward, jump to the next alarm, sign in as any role, reset.
- **The demo clock** always starts at 10:45 AM today, so the same tasks are due every time it is shown. It moves with real time after that. Alarms only fire for tasks due after the demo started, so opening the app does not set off a flood of old alarms.
- **Sample data** (`src/data/seed/`): made-up staff names, today's history with some late and missed tasks, 30 days of daily results, and seeded shortages. Tabarbour is the weakest branch on purpose, so the owner screen has something to show.
- **Sample photos** are simple flat drawings generated by `scripts/generate-assets.py` (no stock photos). The same script makes the app icon, splash image and alarm sound.
- Every demo account uses the password `1234`. The real app will use proper sign-in.

## How it was tested

- `npm test`: 24 unit tests on the rules (status, alarms, roles, report, shortages, reset).
- `e2e/demo-walkthrough.cjs`: a Playwright run on the web build at phone size with a fake camera, covering all 8 demo steps, the role limits, the out-of-range temperature and the reset: 32 checks. Screens carry `testID`s for this.
- Typecheck (`npm run typecheck`), lint (`npx expo lint`) and Android/iOS bundling (`npx expo export -p android -p ios`).
- **Not yet tested on a real phone.** The camera, QR scanner, sound, vibration and right-to-left layout need a check on a real iPhone and Android.

## Not built yet, on purpose

These are in the full spec but wait for the owner's feedback and a budget decision:

- Supabase backend, real accounts, company isolation, private photo storage, audit log on the server.
- Push notifications for closed-app alarms (needs a server and a development build).
- WhatsApp group replacements other than shortages.
- AI daily summary.
- Printed QR stickers.

New features are suggested to the owner first, not added on their own.

## File map

```
src/app/                 Screens (Expo Router). _layout.tsx sets up fonts, language, data and alarms.
src/data/repository.ts   The interface every screen uses
src/data/local/          Phone-only storage (to be replaced by Supabase)
src/data/rules/          Status and alarm rules, plus their tests
src/data/seed/           Branches, staff, checklists, devices, shortage items, sample history
src/data/types.ts        All data types
src/i18n/                Arabic and English text, right-to-left helpers
src/ui/                  Shared components, theme, camera, QR scanner, number pad, alarm center, demo panel
src/lib/                 Amman time helpers, seeded random
assets/                  Icon, splash, sample photos, alarm sound
scripts/                 Generates the assets above
e2e/                     Browser walkthrough test
docs/                    This file and the Arabic demo script
```
