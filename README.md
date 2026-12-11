# STAR Lab Video Engagement Study Platform

A platform for running short-form video studies (like TikTok, Reels or YouTube Shorts) on a lab tablet.
Researchers build studies on a website; participants watch and respond on the tablet; the responses come back to the
website to download.

- **Part 1, [Using the platform](#part-1-using-the-platform):** for researchers and lab staff. No coding needed.
- **Part 2, [For developers](#part-2-for-developers):** running, changing and deploying the code.

# Part 1: Using the platform

## The two parts

| Part                | Who uses it  | Address                                                                                                                                      |
| ------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Researcher site** | Researchers  | [se-starlab-video-engagement-production.up.railway.app/researcher](https://se-starlab-video-engagement-production.up.railway.app/researcher) |
| **Participant app** | Participants | [se-starlab-video-engagement-production.up.railway.app](https://se-starlab-video-engagement-production.up.railway.app), on the lab tablet    |

Bookmark the researcher site. The participant app has no link to it, so participants never see it.

## 1. Sign in

1. Go to the researcher site and enter the email and password a lab admin gave you.
2. You land on your **studies list**.
3. To sign out or change your password, use the menu with your email at the top of the page.

**Forgot your password?** Select **Forgot password?** on the sign-in page, enter your email, and select **Send reset
link**. The email's link opens a page where you choose a new password. If no email arrives within a few minutes, ask a
lab admin.

**No account yet?** Ask a researcher who already has one for an **invite code**, then select **Create an account
with an invite code** on the sign-in page (see [Inviting researchers](#inviting-researchers)).

## 2. Create a study

On the studies list, select **Create new**.

1. **Name the study.**
2. **Choose the settings:**
   - **Randomization:** show blocks in the order you set, shuffle all of them, or shuffle by group.
     - **Shuffle all:** each block card gets a lock icon. A locked block stays at its position for every
       participant (for example the first instructions screen); the rest are shuffled around it.
     - **By group:** select **Assign groups**, pick a group (A, B, …) and click the blocks that belong to it. The
       groups trade places for each participant; blocks in no group stay where they are. Each group also has a
       **Shuffle inside** switch:
       - **Off:** the group's blocks keep your order. Use this for blocks that belong together, like a video
         followed by its survey question.
       - **On:** the group's blocks also come in a random order. Use this for a set that can come in any order,
         like several videos between a fixed intro and a fixed final survey; one group is enough for that.
     - **Shuffle preview** (Shuffle all) or **Shuffle** in the Assign groups popup (By group) shows one example of
       the order a participant could see. Every participant gets a new shuffle. Select **Back to my order** to keep
       editing.
   - **Progress bar, swipe back, pause:** whether participants see a video progress bar, can swipe back to
     an earlier video, and can tap to pause.
   - **Response buttons:** the like / dislike buttons beside each video. You can change their labels or icons, or
     turn them off.
   - **Comments:** a comments button beside each video. Tapping it opens a panel with comments you write for that
     video (see Video below). Participants can like them (tap the heart; tap again to take it back) and post their
     own. A participant's own comments are shown only to them, for the rest of their session; later participants
     still see only yours. Turn it off to hide the button.
   - **Recording:** optionally record the participant's audio and/or camera for the whole session.
   - **Eye tracking:** the tablet's front camera estimates where on each video the participant looks. Before the
     first block, the participant follows a dot around the screen for about 25 seconds (calibration). Only the gaze
     points are saved, never camera images. See [Eye tracking](#eye-tracking).
3. **Add blocks.** A study is a list of blocks, shown one per screen:
   - **Instructions:** text the participant reads.
   - **Video:** a video file from your computer, with an optional caption. Any shape works: a video that isn't
     vertical (9:16) is shown whole with black bars, as on YouTube Shorts, never cropped. With **Response
     buttons** on, you can set a **Like count** and **Dislike count** for the video (for example `1234` or `1.2K`;
     leave blank to show the words Like / Dislike). A whole number goes up by one when the participant likes it.
     With **Comments** on, add the comments
     participants see under **Add comment**: a name, the comment, and an optional like count (leave it blank to hide
     it). The data shows when each participant first opened a video's comments, how long they kept them open,
     which comments they liked (numbered from 1 in the order you added them; "own" for likes on their own
     comments) and what they wrote, with times. A video's like / dislike stays shown when a participant comes back
     to it, and they can tap it again to take it back or switch sides; the data records each press on the
     viewing in which it happened.
   - **Survey:** a question with two or more answer options.

   Every block needs a **label**. It identifies that block in the downloaded data. Blocks appear as small cards, three
   per row, in the order participants see them (left to right, then the next row). Select a card or its pencil icon to
   edit it in a popup. Drag a card to move it, or use the ← → arrows on it.

   **Reuse earlier work:** select **Import from library** next to Add block, or open the **Block library** tab. Each
   earlier study is one card; select it to see its blocks (instructions, videos and surveys, in order) and button
   icons in a list. Tick the blocks you want (choose icons with **Use for Like / Use for Dislike**) and select
   **Done**; you can pick from several studies. Then choose **At the end** or the spot to put them and select
   **Import**. Imported blocks are copies: change them freely, then select Save. Their videos are copied into the new
   study, so deleting the old study does not affect them.

4. Select **Save study**. Videos upload while it saves, which can take a minute for large files. When it's done you
   go back to the studies list.

**You can keep editing a study after participants have run it.** Open it with **Edit**, make your changes and select
**Save changes** at the bottom. Changes apply to the next participants; responses already collected keep what those
participants saw. The one thing you can't do is remove a block that already has participant data.

## 3. Run a session on the tablet

1. Open the **STAR Lab** app on the tablet. (First time on a new tablet? See
   [Set up a tablet](#5-set-up-a-tablet-once-per-device).)
2. **Pick the study.** The app downloads all its videos first, so playback never stalls. Wait for it to finish.
   If the study records audio or video, allow the camera/microphone when asked.
3. **Enter the Participant ID**, then hand the tablet to the participant. With eye tracking on, they first see
   **Follow the dot**: once it says **Face found**, they tap Start and look at each dot until it moves on. If the
   tablet could not follow their eyes well enough, they can **Try again** or **Continue without eye tracking**.
4. The participant swipes **up** for the next screen (and **down** to go back, if the study allows it), and taps
   the buttons to respond.
5. At the end they see **"Thank you!"**. Tap to continue: the app returns to the study list, ready for the next
   participant.

**Ending a session early:** tap the **top-left corner 5 times quickly** and enter the researcher PIN. Responses from
an ended session are not saved.

**No internet?** The tablet keeps the responses ("Saved on this tablet") and uploads them automatically the next time
the app is opened online. Don't clear Chrome's site data on the tablet, or waiting responses are lost.

## 4. Get the data

On the studies list, select **View data** for a study.

- Each row is one session: participant, start time, **Completed** or **Incomplete**, and duration.
- **Inspect** shows what that participant did on each block.
- **Download CSV** gives one spreadsheet. **Download ZIP** gives the combined spreadsheet plus one file per session.
  Both open in Excel.
- **Recording** opens a session's audio/video, if the study recorded.
- **Delete:** tick sessions, then **Delete runs** removes them with all their data and recordings, or **Delete
  recordings** removes only the audio/video and keeps the data. Both ask you to confirm and cannot be undone.
- **Eye tracking heatmap** (studies with eye tracking): pick a video to see where participants looked, over a frame
  you choose with the video's slider. Red is where they spent the most time. Narrow it to one participant, to runs
  with a good calibration, or to the moment shown. **Download gaze CSV** gives every gaze point (time, video
  position, and x/y on the picture from 0 to 1).

Each spreadsheet row is one block a participant viewed, with: watch time, like/dislike and how long it took, survey
answer and how long it took, pauses, and whether they swiped back. A block viewed twice (after swiping back) gets two
rows.

## 5. Set up a tablet (once per device)

The lab tablets are **Android tablets with Google Chrome**. iPads work for demos; see
[On an iPad](#on-an-ipad) below.

1. In Chrome, open **se-starlab-video-engagement-production.up.railway.app**, then **⋮ menu → Install app**. Open it from the home
   screen from now on: it runs fullscreen in portrait.
2. Open **Device check** (bottom of the app's study list). Tap **Request** next to persistent storage, then
   **Copy report** and send it to the team.
3. **Lock the tablet to the app:** Settings → Security → More security settings → **App pinning**, on, with
   **Ask for PIN before unpinning**. To pin: open the app, open Recents, tap the app's icon, choose **Pin**.
4. Recommended settings, so every participant gets the same experience:
   - **Do Not Disturb** on, notifications off
   - Auto-brightness off; screen timeout at its longest
   - Battery saver off for Chrome; keep the tablet charging during sessions
   - Automatic date and time on
   - Volume fixed at one level (mark it with a label)
   - Automatic updates for Chrome and Android off during a study

### On an iPad

The app works in Safari on an iPad, with two differences:

- **No fullscreen.** Safari leaves fullscreen as soon as someone types a comment or swipes down, so the app doesn't
  use it on iPads and iPhones. **Share → Add to Home Screen** hides Safari's address bar instead.
- **No app pinning.** To keep a participant in the app, open it, then turn on **Guided Access** (Settings →
  Accessibility → Guided Access, then triple-click the side or top button).

The volume slider has no effect on an iPad (only the hardware buttons change volume); mute still works.

## Eye tracking

Eye tracking uses the tablet's front camera and Google's MediaPipe face tracking, which runs on the tablet itself;
no camera images leave it. It is much less precise than a lab eye tracker: expect it to be off by about a tenth of
the screen. Read the heatmap as regions (top or bottom, the person's face or the captions), not exact spots.

For the best results:

- Put the tablet in a **stand** at eye level, about an arm's length away, and ask the participant to keep their head
  still after calibrating.
- Light the participant's face from the front; avoid a bright window behind them. Glasses can work; strong
  reflections on them don't.
- Each session stores its calibration error (shown in the heatmap's participant list and the CSV's `gaze_error`
  column, in screen widths). Sessions above 0.1 are worth excluding.

**Try it on a new tablet first:** Device check → **Eye tracking test**. Calibrate, and a circle follows where the
tablet thinks you look, with the measured accuracy and the tracking speed (aim for 10 or more frames per second).

**On an iPad (demos):** set it up as in [On an iPad](#on-an-ipad).

## 6. Before each session

1. Tablet charged, on Wi-Fi, Do Not Disturb on.
2. Open the app, pick the study, wait for the download to finish.
3. Pin the app.
4. Enter the Participant ID and hand the tablet over.
5. Afterwards, check the session appears on the study's **View data** page.

## Managing researcher access (admins)

### Inviting researchers

Any researcher can invite another one from the website:

1. On the studies list, scroll to **Invite researchers** and select **Create invite code**.
2. Select **Copy code** or **Copy sign-up link** and send it to the new researcher. Each code works **once** and
   **expires after 7 days**.
3. They open the sign-up page (the link, or **Create an account with an invite code** on the sign-in page), enter
   the code, their email and a password, and confirm their email if asked. Their account goes straight onto the
   researcher list.

The **Invite researchers** table shows every code, who created it and whether it is **Waiting**, **Used** or
**Expired**. A waiting code can be revoked there.

**One-time Supabase setup for invites.** In the [Supabase dashboard](https://supabase.com/dashboard), open the
project "Starlab Video Project" (you need the Owner, Administrator or Developer role):

1. **Allow sign-ups:** Authentication → Sign In / Providers → turn **Allow new users to sign up** **on**, and select
   **Save**. Leave the **Email** provider on. This is safe: the database rejects any sign-up without a valid,
   unused invite code.
2. **Decide on confirmation emails:** in the same place, under **Email**, the **Confirm email** switch.
   - **Off (simplest):** a new researcher is signed in as soon as they sign up. Nothing else to set up.
   - **On:** they must click a link in an email before signing in. Supabase's built-in email sends only a few
     messages an hour, so also connect a lab or university email account under Authentication → SMTP Settings,
     and do step 3.
3. **Redirect URLs** (needed for password-reset emails, and for confirmation emails if those are on):
   Authentication → URL Configuration → set **Site URL** to
   `https://se-starlab-video-engagement-production.up.railway.app` and add these under **Redirect URLs**:
   - `https://se-starlab-video-engagement-production.up.railway.app/researcher/login`
   - `https://se-starlab-video-engagement-production.up.railway.app/researcher/reset-password`
4. **Test it:** on the website, select **Create invite code**, open the sign-up link in a private window and create
   an account with a spare email. You should land on (or be able to sign in to) the studies list. The code then
   shows as **Used**.

The invite-code tables come from `supabase/migrations/20261207000100_invite_codes.sql`, pushed to the cloud on
2026-12-06.

### Other admin tasks (Supabase dashboard)

**Add a researcher without the website:** create an invite code (above) and send it to them. Creating users under
**Authentication → Users → Add user** does not work once invite codes are on: the database rejects any account
made through Supabase Auth without a valid code. Researchers who signed up before invite codes are already on the
list. To put an existing account on the list by hand, run this in the **SQL Editor**:

```sql
insert into public.researchers (user_id, email)
select id, email from auth.users
where email = 'name@bu.edu';   -- several: where email in ('a@bu.edu', 'b@bu.edu')
```

**Remove a researcher:** in the SQL Editor, run `delete from public.researchers where email = 'name@bu.edu';`. To
delete their account too, delete the user under Authentication → Users.

**Reset someone's password by hand:** Authentication → Users → the user's menu. Researchers can also reset their own
with **Forgot password?**.

**Email (sign-up confirmations and password resets):** set the Redirect URLs as in step 3 above. Supabase's
built-in email sends only a few messages an hour and is meant for testing; for real use, connect a lab or university
email account under **Authentication → SMTP Settings**.

## Troubleshooting

| You see                                                    | What to do                                                                            |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| "Invalid login credentials"                                | Check the email and password, or use **Forgot password?**                             |
| A reset or invite link "has expired or was already used"   | Request a new one with **Forgot password?**                                           |
| "This account is not on the researcher list"               | An admin adds you to the list (above)                                                 |
| "This code is not valid, was already used, or has expired" | Ask a researcher for a new invite code                                                |
| "A valid invite code is required…" when signing up         | The code was used or expired while you signed up; ask for a new one                   |
| "Email not confirmed"                                      | An admin confirms the account under Authentication → Users                            |
| "Could not reach the server"                               | Check the internet; if it persists, an admin checks the Supabase project isn't paused |
| An old `vercel.app` address or login page                  | You opened an old link. Use the addresses in [The two parts](#the-two-parts)          |
| "No studies available." on the tablet                      | No study has been saved yet, or the tablet is offline                                 |
| "Loading failed" on the tablet                             | Check the Wi-Fi and pick the study again                                              |
| "Block … has participant data and cannot be removed"       | Undo removing that block, then save                                                   |

# Part 2: For developers

A single [Next.js](https://nextjs.org/docs) app serves both the researcher website (`/researcher`) and the
participant tablet app (`/tablet`), on top of Supabase. Code style is enforced with ESLint (`eslint.config.mjs`) and
Prettier (`.prettierrc`).

**Deployment:** the live site is hosted on Railway and uses the cloud Supabase project. Railway needs
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_RESEARCHER_PIN` (never the secret
key). These values are built into the app, so changing one requires a new build. New migrations go to the cloud with `npx supabase db push` after `npx supabase link`. The allow-list table
behind researcher login comes from `supabase/migrations/20261114000100_researcher_access.sql`.

## Tech stack

| Layer              | What we use                                                                                                                                                                                                                                        |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend framework | [Next.js 15](https://nextjs.org/docs) (App Router) with React 19 and TypeScript; one app serves both front ends                                                                                                                                    |
| Styling            | Plain CSS Modules (`*.module.css` next to each component) and `clsx`; no UI component library or design system                                                                                                                                     |
| Database and auth  | [Supabase](https://supabase.com/docs): Postgres with Row Level Security, Auth (email + password, invite codes), Storage (videos, icons, recordings) and Realtime (live study and download updates)                                                 |
| Backend logic      | No custom API routes: the front ends call Supabase directly. Server-side rules are SQL in `supabase/migrations/` (RLS policies, `submit_run`, `delete_runs`, invite functions and triggers)                                                        |
| Python backend     | FastAPI in Docker (`backend/`), only a `/health` endpoint so far; kept for future server-side work                                                                                                                                                 |
| On the tablet      | IndexedDB (downloaded videos, waiting recordings), localStorage (queued uploads), MediaRecorder (audio/camera), [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (eye tracking, runs on the device) |
| Testing            | Jest + React Testing Library (unit and component), Playwright (researcher end-to-end), pytest (Python backend)                                                                                                                                     |
| Tooling and CI     | ESLint, Prettier, Husky + lint-staged; GitHub Actions (`.github/workflows/`) run lint, tests and build on pushes and PRs to `dev` and `main`                                                                                                       |
| Hosting            | [Railway](https://railway.com) (the Next.js app) and Supabase Cloud (project "Starlab Video Project")                                                                                                                                              |

No ORM is used; the database types are in `app/utils/supabase/database.types.ts`. Third-party services: Supabase,
Railway and Google MediaPipe (model files are copied into `public/mediapipe/` by `scripts/copy-mediapipe.mjs`, so
the tablet loads them from our own site).

## Where to find the keys

- **Supabase URL and publishable key:** Supabase dashboard → project "Starlab Video Project" → Project Settings → API
  Keys. The same page has the **secret key** (server only; never put it in a `NEXT_PUBLIC_` variable or commit it).
- **Railway variables:** Railway dashboard → the project → the web service → **Variables**.
- **Researcher PIN for the tablet exit:** the `NEXT_PUBLIC_RESEARCHER_PIN` value on Railway.
- **Logins** (Supabase and Railway accounts, the researcher PIN, test accounts): in the secrets document in the
  Spark! Google Drive project folder: _[add link]_. Ask the BU Spark! team for access.
- **Local development** needs no shared secrets: `npx supabase status` prints local keys, and the seed adds
  `researcher@starlab.test` / `starlab-local`.

Data collected by the platform (tables, export columns, privacy) is described in
[dataset-documentation/README.md](dataset-documentation/README.md).

## Running the Whole Platform Locally

Three parts run on your machine:

| Part           | What it is                                              | Address                                                                   |
| -------------- | ------------------------------------------------------- | ------------------------------------------------------------------------- |
| Supabase       | Postgres, Storage and the API, in Docker                | API http://127.0.0.1:54321, Studio http://127.0.0.1:54323                 |
| Next.js app    | Researcher website and participant tablet app (one app) | http://localhost:3000/researcher/studies and http://localhost:3000/tablet |
| Python backend | FastAPI in Docker (`/health` only for now)              | http://localhost:8000                                                     |

Both front ends talk to Supabase directly with the publishable key. Access rules (RLS), the `submit_run`
function and a lock-after-runs trigger in `supabase/migrations/` act as the backend. See
[docs/supabase-alignment.md](docs/supabase-alignment.md) for the contract between the apps and the tables.

Prerequisites: Node (see `.nvmrc`) and Docker Desktop, running.

```bash
npm install
npx supabase start                    # first run downloads the Supabase images
cp .env.example .env.local            # then fill in the two NEXT_PUBLIC_SUPABASE_* values
cp backend/.env.example backend/.env  # then fill in SUPABASE_SECRET_KEY
npx supabase status                   # prints the API URL, Publishable key and Secret key to copy
docker compose up -d                  # Python backend
npm run dev                           # researcher website + tablet app
```

`npx supabase start` creates the tables from `supabase/migrations/` and then runs `supabase/seed.sql`.
The seed creates a **local-only** test researcher, `researcher@starlab.test` / `starlab-local`, already on the
allow-list. It is never sent to the cloud project (`npx supabase db push` does not run the seed). To wipe local data
and rebuild the database from scratch, run `npx supabase db reset`. If you only ran `npx supabase migration up` on an
existing database, the seed did not run: load it with
`docker exec -i supabase_db_se-starlab-video-engagement psql -U postgres < supabase/seed.sql`.

Try it end to end: sign in at `/researcher`, create and save a study, open `/tablet`, pick the study, run it
with any Participant ID, then open the study's **View data** page (or the `export_rows` view in Studio).

Without the `NEXT_PUBLIC_SUPABASE_*` values the tablet falls back to the mock study in
`public/mock/studies.json` and the researcher pages run as a preview with saving disabled.

## Editor setup

Install the [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) and
[Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode) extensions and turn on
format-on-save. `.vscode/` is ignored by git, so editor settings stay on your machine.

## Environment variables

Copy `.env.example` to `.env.local` (never commit it) and fill in:

| Variable                               | Needed | What it is                                                                     |
| -------------------------------------- | ------ | ------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`             | Yes\*  | Supabase API URL (local: `npx supabase status`; cloud: Project Settings → API) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes\*  | Supabase publishable key, safe in the browser                                  |
| `NEXT_PUBLIC_RESEARCHER_PIN`           | No     | PIN for the tablet's hidden researcher exit (default `0000`)                   |
| `NEXT_PUBLIC_SUPABASE_STUDY_BUCKET`    | No     | Storage bucket for videos and icons (default `study-media`)                    |
| `SUPABASE_SECRET_KEY`                  | Local  | Server-only key for the Python backend. Never prefix it with `NEXT_PUBLIC_`    |

\* Without them the tablet runs on mock data and the researcher pages run as a preview with saving disabled.
`NEXT_PUBLIC_*` values are built into the app, so changing one on Railway needs a new build.

## Tests

| Command                   | What it runs                                                               |
| ------------------------- | -------------------------------------------------------------------------- |
| `npm test`                | All Jest unit and component tests (`*.test.ts(x)`, next to the code)       |
| `npm run test:watch`      | Jest in watch mode                                                         |
| `npm run researcher:test` | Playwright end-to-end tests for the researcher pages (`tests/researcher/`) |
| `npm run researcher:ci`   | What CI runs for the researcher pages: lint, unit, e2e and build           |
| `npm run lint`            | ESLint with autofix                                                        |

Git hooks (Husky): **pre-commit** runs lint-staged (ESLint + Prettier on staged files) and `npm test`; **pre-push**
runs `npm test`. A failing test stops the commit or push. More in [docs/researcher-tests.md](docs/researcher-tests.md).

## Participant Tablet App (`/tablet`)

The participant app is a web app at `/tablet`, built for Android tablets running Chrome (fullscreen) and also
usable in Safari on iPads (no fullscreen; see `shouldUseFullscreen` in `app/hooks/useKiosk.ts`).
The flow is: pick a study → all videos download up front → enter a Participant ID → swipe through the blocks → results upload.

- **Studies** come from Supabase when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set (the same project the researcher pages at `/researcher/studies` write to); otherwise from `public/mock/studies.json` (sample videos in `public/mock/videos/`).
  See [Connecting the researcher front end](#connecting-the-researcher-front-end).
- **Swipe direction:** TikTok-style. Swipe **up** for the next block and **down** to go back (when the study allows it).
  To reverse it, set `NEXT_GESTURE` in `app/components/ReelsViewport/ReelsViewport.tsx` to `'down'`.
- **Laptop testing:** open `localhost:3000/tablet`. On a laptop the app shows as a phone-shaped column, like YouTube Shorts; on a touch tablet it fills the screen.
  Move between blocks by dragging with the mouse, scrolling with the trackpad or mouse wheel, or pressing the ↓ / ↑ arrow keys.
  Use Chrome for laptop testing: desktop Safari blocks typing while a page is fullscreen.
- **Researcher exit:** tap the top-left corner 5 times quickly, then enter the PIN (`NEXT_PUBLIC_RESEARCHER_PIN`, default `0000`).
- **Results:** each finished session is saved on the tablet first, then uploaded. Failed uploads retry when the app is next opened.

### How a study is defined

The tablet app has **no study content built in**. Everything a participant sees comes from one `Study` object, which the researcher front end creates.
The exact format is in [`app/types/study.types.ts`](app/types/study.types.ts); that file is the contract between the two front ends.

A study is a list of **blocks**, shown in order (unless randomized). There are three kinds:

| `type`         | What it shows                    | Fields                                                  |
| -------------- | -------------------------------- | ------------------------------------------------------- |
| `instructions` | A text screen                    | `text`                                                  |
| `video`        | A full-screen looping video      | `videoUrl`, `fileName`, optional `title`, `description` |
| `survey`       | A question with tappable options | `prompt`, `options` (list of answer strings)            |

Every block also has an `id` (unique within the study), a `label` (the name used in the results, e.g. `"survey1"`), and an optional `randomGroup` (see below).

**To add, remove or reorder videos and surveys, edit the `blocks` list.** Nothing in the tablet code refers to a particular block.

A minimal study:

```json
{
  "id": "my-study",
  "name": "My Study",
  "randomized": false,
  "display": { "videoBar": true, "leftText": "Dislike", "rightText": "Like" },
  "controls": {
    "swipeUp": true,
    "responseButtons": true,
    "pausing": true,
    "audioRecord": false,
    "cameraRecord": false
  },
  "blocks": [
    { "id": "b1", "type": "instructions", "label": "instruction1", "text": "Swipe up to begin." },
    {
      "id": "b2",
      "type": "video",
      "label": "video1",
      "videoUrl": "https://example.com/videos/cat.mp4",
      "fileName": "cat.mp4",
      "title": "My cat",
      "description": "Caption text under the title"
    },
    { "id": "b3", "type": "survey", "label": "survey1", "prompt": "Did you enjoy it?", "options": ["Yes", "No"] }
  ]
}
```

`public/mock/studies.json` has a fuller example with every feature turned on.

#### Turning features on and off

The newer settings (`randomGroup`, `shuffleInGroup` and captions) can be left out entirely: left out means **off**, or the default shown, so older studies keep working. The rest are required.

| Setting                          | Where      | What it does                                                                                         |
| -------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------- |
| `display.videoBar`               | `display`  | Thin progress bar along the bottom of each video                                                     |
| `display.leftText` / `rightText` | `display`  | Labels under the dislike / like buttons (`""` for none)                                              |
| `display.leftIcon` / `rightIcon` | `display`  | Image URLs to replace the thumbs-down / thumbs-up icons                                              |
| `controls.responseButtons`       | `controls` | Show the like / dislike buttons (the main recorded response)                                         |
| `controls.pausing`               | `controls` | Tapping the video pauses / resumes it; pause count and paused time are recorded                      |
| `controls.swipeUp`               | `controls` | Participants can swipe back to the previous block                                                    |
| `randomized`                     | study      | Shuffle every block for each participant                                                             |
| `randomGroup`                    | block      | Blocks with the same `randomGroup` form a group; groups trade places as units, other blocks stay put |
| `shuffleInGroup`                 | block      | With `randomGroup`: also shuffle the blocks inside that group (true on any block turns it on)        |
| video `title` / `description`    | block      | Caption in the bottom-left of the video. Blank hides it                                              |

Captions are just text. There are no share or save buttons: the responses on a video are like / dislike, tap-to-pause, swiping and (when comments are on) liking and posting comments.

### Connecting the researcher front end

The researcher front end (a separate app) and the tablet only need to agree on two things, both defined in `app/types/study.types.ts`:

1. **`Study`**: what the researcher front end saves and the tablet reads.
2. **`RunResult`**: what the tablet produces for each participant and the backend stores.

The tablet talks to the backend through one interface, `StudyRepository` in `app/utils/studies/StudyRepository.ts`:

```ts
interface StudyRepository {
  listStudies(): Promise<{ id: string; name: string }[]>; // the "Please Select Study" list
  getStudy(id: string): Promise<Study>; // the full study, fetched when it's selected
  submitRun(run: RunResult, recording?: Blob | null): Promise<void>; // one finished session (+ its recording); reject on failure so it is retried
}
```

**The Supabase implementation is in place:** `app/utils/studies/supabaseRepository.ts`, using the row ↔ `Study` / `RunResult` conversions in `app/utils/studies/supabaseMapping.ts`. `app/utils/studies/index.ts` picks it automatically when the two Supabase env vars are set, and falls back to the mock otherwise. Runs are uploaded through the `submit_run` database function, which ignores a retried upload of the same session. Field-by-field mapping, migrations and access rules: [`docs/supabase-alignment.md`](docs/supabase-alignment.md).

To use a different backend instead:

1. Write a new implementation next to `mockRepository.ts`. For a plain REST API it is about this much code:

   ```ts
   // app/utils/studies/httpRepository.ts
   import type { RunResult, Study } from '@/app/types';
   import type { StudyRepository, StudySummary } from './StudyRepository';

   const API = process.env.NEXT_PUBLIC_API_URL;

   async function request<T>(path: string, init?: RequestInit): Promise<T> {
     const response = await fetch(`${API}${path}`, init);
     if (!response.ok) throw new Error(`${path} failed (${response.status})`);
     return response.status === 204 ? (undefined as T) : response.json();
   }

   export const httpRepository: StudyRepository = {
     listStudies: () => request<StudySummary[]>('/studies'),
     getStudy: (id) => request<Study>(`/studies/${encodeURIComponent(id)}`),
     submitRun: (run: RunResult) =>
       request<void>('/runs', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify(run),
       }),
   };
   ```

   Firebase or anything else works the same way: just fill in those three functions.

2. Change `app/utils/studies/index.ts` to `export const studyRepository = httpRepository;`.

Things to keep in mind:

- **Edits apply from the next session.** The tablet fetches the study when it is selected, so changes made in the researcher front end show up for the next participant.
- **Video and icon URLs are downloaded with `fetch`** before the session starts, so the server hosting them must allow the tablet's origin (CORS), and the URLs must be reachable from the tablet.
- **New block types need tablet code.** Researchers can use instructions, video and survey blocks in any number and order; a brand-new kind of block (e.g. an image or free-text question) needs a new slide component.

### Getting the results (CSV / data)

> The researcher site's **Download CSV** uses its own, fuller layout (comments, recordings, gaze error); its columns
> are listed in [dataset-documentation/README.md](dataset-documentation/README.md#exports). This section describes
> the tablet's `RunResult` and the per-session `toCsv` helper.

When a participant finishes, the tablet calls `submitRun(run)` with a `RunResult`. That JSON object is the raw data; store it as-is (e.g. one row in a `runs` table, or one document per run).

```jsonc
{
  "studyId": "my-study",
  "studyName": "My Study",
  "participantId": "P001",
  "startedAtIso": "2026-10-26T15:00:00.000Z",
  "completedAtIso": "2026-10-26T15:04:12.000Z",
  "blockOrder": ["b1", "b2", "b3"], // order this participant saw (differs when randomized)
  "rows": [
    {
      "blockId": "b2",
      "order": 2,
      "stimulus": "cat.mp4", // video fileName, or the block label
      "watchTimeMs": 8123,
      "swipedUp": 0, // 1 if they left by swiping back
      "likeDislike": "Like", // videos: "Like" (top button) or "Dislike" (bottom button); null if neither
      "likeDislikeTimeMs": 2410,
      "surveyAnswer": null, // surveys: the option picked; null on other blocks
      "surveyTimeMs": null,
      "videoStartAtIso": "2026-10-26T15:00:05.112Z", // first frame played; null for non-video blocks
      "videoEndAtIso": "2026-10-26T15:00:13.123Z", // when they left the video (videos loop)
      "pauseCount": 1, // tap-to-pause count
      "pausedMs": 1450, // total time paused by those taps
      "startedAtIso": "2026-10-26T15:00:05.000Z",
    },
  ],
  "recording": { "mimeType": "video/webm", "startedAtIso": "2026-10-26T15:00:04.950Z" }, // only when the study records
}
```

There is **one row per viewing**: if a participant swipes back to a block, that return visit is a new row. All times are milliseconds measured from when the block appeared.

**To turn a run into a CSV**, use the helpers in `app/utils/runner/toCsvRows.ts` (a TypeScript researcher front end or Node backend can import them directly):

```ts
import { toCsv } from '@/app/utils/runner';

const csvText = toCsv(run); // one CSV per participant session
```

The CSV follows the design document's layout, with the side-button columns added at the end:

| Column                  | From                | Notes                                              |
| ----------------------- | ------------------- | -------------------------------------------------- |
| `Blocks`                | `blockId`           | First two rows are `Study_ID` and `Participant_ID` |
| `Order`                 | `order + 2`         |                                                    |
| `Stimuli`               | `stimulus`          |                                                    |
| `Watch_time`            | `watchTimeMs`       | e.g. `8123 ms`                                     |
| `Swipe_up?`             | `swipedUp`          | `0` / `1`                                          |
| `Like_dislike`          | `likeDislike`       | `Like` / `Dislike`, `0` if none                    |
| `Like_dislike_time`     | `likeDislikeTimeMs` | `0` if none                                        |
| `Survey_answer`         | `surveyAnswer`      | The option picked, `0` if none                     |
| `Survey_time`           | `surveyTimeMs`      | `0` if none                                        |
| `Video_start_timestamp` | `videoStartAtIso`   | ISO time, `0` if none                              |
| `Video_end_timestamp`   | `videoEndAtIso`     | ISO time, `0` if none                              |
| `Pause_count`           | `pauseCount`        |                                                    |
| `Paused_time`           | `pausedMs`          | e.g. `1450 ms`                                     |

If the backend is in another language (e.g. Python), store the JSON and rebuild the CSV from this table; it is a straight field-by-field mapping.

**While still on the mock backend**, finished runs are kept in the browser's localStorage. To grab them, open DevTools on the tablet page and run:

```js
JSON.parse(localStorage.getItem('mock-submitted-runs'));
```

### Tablet setup (kiosk mode)

Installing the app and locking the tablet are covered in
[Part 1: Set up a tablet](#5-set-up-a-tablet-once-per-device). For stricter labs, a kiosk browser such as Fully Kiosk
Browser can lock the tablet further.

Fullscreen and keep-screen-awake only work over HTTPS (or `localhost`). To test on a tablet against your laptop, either:

- connect over USB and use `chrome://inspect` → **Port forwarding** (`3000 → localhost:3000`), then open `localhost:3000/tablet` on the tablet, or
- run `npx next dev --experimental-https -H 0.0.0.0` and open `https://<your-laptop-ip>:3000/tablet`.

## Known issues

- **The cloud Supabase project pauses when idle.** On the free plan, Supabase pauses a project after about a week
  without use. The site then shows "Could not reach the server". Restore it from the Supabase dashboard (takes a few
  minutes). A paid plan, or regular use, avoids this.
- **"Watch recording" may not play in Safari.** Android tablets record WebM, which desktop Safari cannot play.
  **Download recording** and open it in Chrome or VLC instead.
- **Recordings are limited to 50 MB each** (`run-recordings` bucket). A long session with camera recording can go over
  this; the upload is then rejected and the whole session stays queued on the tablet, failing on every retry. Raise
  the bucket limit in Supabase Storage before running long recorded studies (the free plan caps files at 50 MB).
- **Supabase's built-in email** sends only a few messages an hour. Connect lab or university SMTP before relying on
  password-reset or confirmation emails.
- **iPads are for demos only:** no fullscreen and no app pinning (use Guided Access); see Part 1.
- **Eye tracking is approximate** (about a tenth of the screen) and depends on lighting and a steady tablet.
- **Clearing Chrome's site data on a tablet** deletes sessions still waiting to upload and the downloaded videos.
- **New migrations must reach the cloud before the code that uses them is deployed** (`npx supabase db push`), or the
  live site breaks against the old schema.

## Handoff notes for the next team

### What exists now

- **Researcher site** (`app/researcher/`): sign-in, invite-code sign-up, studies list (activate / deactivate,
  duplicate, delete, tablet download counts), study builder (blocks, randomization with locks and groups, like and
  dislike counts, comments, recording, eye tracking, block library), data page (CSV / ZIP / gaze exports, heatmap,
  recordings, deleting runs).
- **Tablet app** (`app/tablet/`, `app/components/`): background video downloads, swipe interface, like / dislike,
  comments, surveys, recording, eye-tracking calibration, offline upload queue, device check.
- **Database** (`supabase/migrations/`): schema, access rules and server functions. Start with
  [docs/supabase-alignment.md](docs/supabase-alignment.md).

### Where to start

1. Run everything locally (see [Running the Whole Platform Locally](#running-the-whole-platform-locally)) and do the
   end-to-end test: create a study, run it at `/tablet`, download the CSV.
2. Read `app/types/study.types.ts` (the `Study` and `RunResult` contract between the two front ends), then
   `app/tablet/TabletApp.tsx` and `app/researcher/_components/StudyBuilder.tsx`.
3. Get access to the Supabase and Railway projects from BU Spark!, and confirm the cloud database is on the latest
   migration (`npx supabase migration list`).

### Next tasks (requested by the client, not built yet)

- **Uploader metadata on videos:** a profile picture and name per video, like a real feed. Needs columns on `blocks`,
  fields in the builder, and the overlay in `app/components/VideoSlide/`.
- **Verification badge** next to the uploader name (to test the effect of verified accounts).
- **In-page recording player** that works in every browser (or convert recordings to MP4).
- **Faster first download:** compress or transcode videos on upload, so tablets download less.
- **Move ownership** of the Railway and Supabase projects to BU Spark! accounts, if not done yet.
