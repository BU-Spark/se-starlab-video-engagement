# Dataset Documentation: STAR Lab Video Engagement

## Project information

- **Project:** STAR Lab Video Engagement Study Platform (BU Spark!, Fall 2026)
- **Client:** STAR Lab, Boston University College of Communication
- **Repository:** [BU-Spark/se-starlab-video-engagement](https://github.com/BU-Spark/se-starlab-video-engagement)

## What the dataset is

This project does not start from an existing dataset. **The platform creates its own data:** researchers build
short-form video studies (TikTok / Reels style) on the researcher website, participants run them on a lab tablet, and
every session's behaviour is recorded.

The data has two kinds:

1. **Study definitions** (made by researchers): settings, the ordered list of blocks (instructions, videos, survey
   questions), the video files and optional custom button icons.
2. **Participant data** (made by the tablet): one **run** per session, with one **block view** for every screen the
   participant saw, plus an optional audio/camera recording and eye-tracking gaze points.

There is **no raw / cleaned / processing split**: the tablet writes clean, structured rows directly, and the export
is produced on demand from the database. No data-processing notebooks or scripts exist.

## Where the data is kept

| Data                                       | Location                                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Studies, blocks, runs, block views, access | Cloud Supabase project **"Starlab Video Project"**, Postgres `public` schema                                                                |
| Study videos and button icons              | Supabase Storage bucket `study-media` (private)                                                                                             |
| Session audio / camera recordings          | Supabase Storage bucket `run-recordings` (private, audio/video only, 50 MB per file)                                                        |
| Schema definition                          | [`supabase/migrations/`](../supabase/migrations) (applied in filename order) and [`docs/database-schema.pdf`](../docs/database-schema.pdf)  |
| Sample / test data                         | [`public/mock/studies.json`](../public/mock/studies.json) and `public/mock/videos/`; local seed [`supabase/seed.sql`](../supabase/seed.sql) |
| Exports                                    | Downloaded on demand from the researcher site (**View data → Download CSV / ZIP / gaze CSV**)                                               |

Participant data is **not** stored in GitHub or Google Drive, because it is research data about real people. Access
goes through the researcher site (researcher accounts only) or the Supabase dashboard (project members only).

## How the data is collected

1. A researcher saves a study on the researcher website. Videos upload to `study-media`.
2. The tablet downloads the study and its videos ahead of time (kept on the tablet in IndexedDB).
3. A participant runs the session. The tablet measures timings from its own clock, per block.
4. At the end, the whole session is uploaded in one transaction through the `submit_run` database function. If the
   tablet is offline, the session waits on the tablet and uploads the next time the app opens online. A retried
   upload of the same session is ignored, so a session is never stored twice.

**Eye tracking** runs MediaPipe face tracking on the tablet itself. Only gaze points (numbers) are uploaded, never
camera images. Accuracy is roughly a tenth of the screen; see the main README's Eye tracking section.

## Tables

### `studies`: one row per study

| Column                                            | Type        | Meaning                                                              |
| ------------------------------------------------- | ----------- | -------------------------------------------------------------------- |
| `id`                                              | uuid        | Study ID                                                             |
| `name`                                            | text        | Study name                                                           |
| `randomized`                                      | boolean     | Randomization on (all blocks or by group; see `blocks.random_group`) |
| `show_video_bar`                                  | boolean     | Video progress bar shown                                             |
| `show_response_buttons`                           | boolean     | Like / dislike buttons shown                                         |
| `left_button_text`, `right_button_text`           | text        | Button labels                                                        |
| `left_button_icon_path`, `right_button_icon_path` | text        | Custom icon file in `study-media`, or null                           |
| `allow_swipe_back`, `allow_pausing`               | boolean     | Participant controls                                                 |
| `show_comments`                                   | boolean     | Comments button shown                                                |
| `audio_record`, `camera_record`                   | boolean     | Session recording                                                    |
| `eye_tracking`                                    | boolean     | Gaze collected                                                       |
| `active_until`                                    | timestamptz | Study shows on tablets until this time (null = inactive)             |
| `created_at`, `updated_at`                        | timestamptz |                                                                      |

### `blocks`: one row per screen of a study

| Column                        | Type         | Meaning                                                                             |
| ----------------------------- | ------------ | ----------------------------------------------------------------------------------- |
| `id`                          | uuid         | Block ID                                                                            |
| `study_id`                    | uuid         | → `studies.id`                                                                      |
| `position`                    | integer      | Order set by the researcher                                                         |
| `type`                        | text         | `instructions`, `video` or `survey`                                                 |
| `label`                       | text         | Researcher's name for the block; identifies it in exports                           |
| `body`                        | text         | Instructions text                                                                   |
| `video_path`, `file_name`     | text         | Video file in `study-media`, and its original file name                             |
| `title`, `description`        | text         | Video caption                                                                       |
| `like_count`, `dislike_count` | text         | Count shown on the buttons, e.g. `1234` or `1.2K`; null shows the label             |
| `comments`                    | jsonb        | Researcher-written comments shown under the video (name, text, optional like count) |
| `prompt`, `options`           | text, text[] | Survey question and answer options                                                  |
| `random_group`                | text         | By-group randomization: blocks with the same group move together                    |
| `shuffle_in_group`            | boolean      | Also shuffle the blocks inside that group                                           |
| `locked`                      | boolean      | Shuffle-all randomization: block keeps its position                                 |
| `created_at`                  | timestamptz  |                                                                                     |

### `runs`: one row per participant session

| Column                 | Type        | Meaning                                                                   |
| ---------------------- | ----------- | ------------------------------------------------------------------------- |
| `id`                   | uuid        | Run ID                                                                    |
| `study_id`             | uuid        | → `studies.id`                                                            |
| `participant_id`       | text        | Typed by the researcher on the tablet. **No names; use codes like P001.** |
| `started_at`           | timestamptz | Session start (tablet clock)                                              |
| `completed_at`         | timestamptz | Session end; null if the session did not reach the end                    |
| `synced_at`            | timestamptz | When the upload arrived                                                   |
| `recording_path`       | text        | Recording file in `run-recordings`, or null                               |
| `recording_started_at` | timestamptz | When the recorder started, to line the recording up with block times      |
| `gaze_error`           | real        | Eye-tracking calibration error in screen widths (above 0.1 is poor)       |

### `block_views`: one row per screen viewed (the main analysis table)

A participant who swipes back to a block gets **a new row for that return visit**. All `*_ms` durations are
milliseconds from when the block appeared.

| Column                     | Type        | Meaning                                                                                                                                                                                            |
| -------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                       | bigint      | Row ID                                                                                                                                                                                             |
| `run_id`                   | uuid        | → `runs.id`                                                                                                                                                                                        |
| `block_id`                 | uuid        | → `blocks.id`                                                                                                                                                                                      |
| `view_order`               | integer     | 1, 2, 3… in the order this participant saw screens (differs from `position` when randomized)                                                                                                       |
| `stimulus`                 | text        | Video file name, or the block label                                                                                                                                                                |
| `started_at`               | timestamptz | When the block appeared                                                                                                                                                                            |
| `watch_time_ms`            | integer     | Time on the block                                                                                                                                                                                  |
| `swiped_back`              | boolean     | Left this block by swiping back                                                                                                                                                                    |
| `video_start_at`           | timestamptz | First video frame played (videos only)                                                                                                                                                             |
| `video_end_at`             | timestamptz | When they left the video (videos loop)                                                                                                                                                             |
| `pause_count`, `paused_ms` | integer     | Tap-to-pause count and total paused time                                                                                                                                                           |
| `like_dislike`             | text        | `Like`, `Dislike` or null. Participants can change or take back their choice; this is the final one                                                                                                |
| `like_dislike_time_ms`     | integer     | Time of the press (null when `like_dislike` is null)                                                                                                                                               |
| `survey_answer`            | text        | Option picked (survey blocks)                                                                                                                                                                      |
| `survey_time_ms`           | integer     | Time of the answer                                                                                                                                                                                 |
| `comment_time_ms`          | integer     | First time the comments panel was opened, or null                                                                                                                                                  |
| `comments_open_ms`         | integer     | Total time the comments panel was open                                                                                                                                                             |
| `comment_likes`            | jsonb       | Every heart tap, in order: `{"comment": 0, "liked": true, "timeMs": 4210}`. `comment` counts from 0 in the researcher's comment order; `"own": true` marks a like on the participant's own comment |
| `written_comments`         | jsonb       | Comments the participant posted: `{"text": "...", "timeMs": 9120}`                                                                                                                                 |
| `gaze`                     | jsonb       | Eye tracking: list of `[t_ms, video_ms, x, y]`, x and y from 0 to 1 measured from the video picture's top-left corner                                                                              |

### Supporting tables

| Table              | Purpose                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `researchers`      | Accounts allowed into the researcher site (`user_id`, `email`, `invited_by`, `invite_code`) |
| `invite_codes`     | One-time sign-up codes: creator, expiry (7 days), who used it and when                      |
| `tablet_downloads` | Per tablet and study: how many videos are downloaded (`videos_ready` / `videos_total`)      |
| `export_rows`      | View joining runs and block views in the original design document's column layout           |

Access rules (Row Level Security) let only listed researchers read participant data; the tablet can only read active
studies and submit runs.

## Exports

From **View data** on the researcher site:

- **Download CSV:** one file for the study, one row per block view. Columns, in order: `study_name`, `study_id`,
  `participant_id`, `run_id`, `run_started_at`, `run_completed_at`, `view_order`, `block_label`, `block_type`,
  `stimulus`, `view_started_at`, `watch_time_ms`, `like_dislike`, `like_dislike_time_ms`, `survey_answer`,
  `survey_time_ms`, `video_start_at`, `video_end_at`, `swiped_back`, `pause_count`, `paused_ms`, `comment_time_ms`,
  `comments_open_ms`, `comment_likes`, `written_comments`, `recording_path`, `recording_started_at`, `gaze_error`.
  They match the `block_views` and `runs` columns above; the two comment columns hold JSON text. Defined in
  [`app/researcher/_components/csv.ts`](../app/researcher/_components/csv.ts).
- **Download ZIP:** the same combined CSV plus one CSV per session (`runs/`).
- **Download gaze CSV:** one row per gaze point: `participant_id`, `run_id`, `gaze_error`, `block_label`,
  `view_order`, `t_ms`, `video_ms`, `x`, `y`.
- **Recordings:** downloaded one at a time or as a ZIP (WebM or MP4, depending on the tablet).

Files are UTF-8 with a byte-order mark so Excel opens non-English text correctly.

## Privacy and handling

- Participant IDs should be codes, not names. The platform never asks for names or contact details.
- Recordings contain participants' faces and voices. Keep them in the private bucket; download only to approved,
  secure storage, and delete them (**Delete recordings**) when the study protocol says to.
- Eye tracking stores only gaze coordinates, never images.
- Deleting a run removes its block views and recording permanently.

## Known limitations of the data

- Timings come from the tablet's clock. Keep **Automatic date and time** on, so timestamps across tablets agree.
- Gaze accuracy is about 10% of the screen; read heatmaps as regions. Exclude sessions with `gaze_error` above 0.1.
- An ended-early session (researcher PIN exit) is not saved at all. A session that uploaded without reaching the end
  has `completed_at` null.
- `like_dislike` is the participant's final choice on that viewing; changes in between are not kept.
