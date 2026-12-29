# Timing test

The design doc asks for millisecond-accurate timestamps and for timing to be tested on the target
hardware. This test does that in two parts:

1. **On-device test** (`/tablet/check/timing`, about 1 minute): the tablet measures itself. It covers
   everything the browser can see.
2. **Camera check** (optional, about 20 minutes): a 240 fps slow-motion video measures the one thing the
   browser cannot see, the touch screen's own delay.

Run both on every device model you plan to use. Proposed pass limits are in `TIMING_LIMITS`
(`app/utils/device/timingTest.ts`); confirm them with the PI.

## What each timestamp is and what can make it wrong

| Data (CSV column)                                           | How the session records it                      | Checked by                               |
| ----------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------- |
| `like_dislike_time_ms`, `survey_time_ms`, `comment_time_ms` | The touch's own timestamp minus the block start | Touch → on screen, plus the camera check |
| `video_start_at`                                            | The video's `playing` event                     | Video start → on screen                  |
| All `*_at` times                                            | `performance.timeOrigin + performance.now()`    | App clock vs server, Clock drift         |
| `paused_ms`, `comments_open_ms`, `watch_time_ms`            | Differences of touch timestamps                 | Timer resolution                         |

## 1. On-device test

1. On the tablet, open the app in Chrome, tap **Device check**, then **Timing test**
   (or go to `/tablet/check/timing`).
2. Close other apps, turn off battery saver, keep the screen on.
3. Tap **Start**. The page measures the timer, the frame rate and the clock, then plays a short test video
   20 times.
4. When asked, tap the red circle 30 times, one tap at a time.
5. Results appear. Tap **Copy report** and paste it into the results sheet, and **Download samples (CSV)**
   for the raw numbers.
6. For drift, leave the page open for 20–30 minutes (screen on), then tap **Run again**. The _Clock drift_
   row then compares with the first run.

### Reading the results

| Row                     | Meaning                                                                                                             | Pass                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Timer resolution        | Smallest time step the browser reports                                                                              | ≤ 1 ms               |
| Frame rate              | Screen refresh and how many frames were late                                                                        | ≤ 1% late            |
| Video start → on screen | From the `playing` event (= `video_start_at`) to the next frame due on screen. A steady value can be subtracted.    | SD ≤ 8 ms            |
| Touch → handled         | How late the page runs its code after a touch. Not in the data (the session keeps the touch's own time); shows why. | Info                 |
| Touch → on screen       | From the touch's timestamp to the first frame that can show a reaction                                              | SD ≤ 8 ms            |
| App clock vs server     | How far all `*_at` times are from real time                                                                         | ≤ 50 ms              |
| Clock drift             | Change of that offset while the page stayed open                                                                    | ≤ 10 ms in 20–30 min |

## 2. Camera check (touch screen delay)

The browser only learns about a touch after the touch screen reports it. To measure that delay:

1. Put a second phone on a stand, recording **240 fps slow motion**, seeing both the circle and your
   finger.
2. Run the on-device test and film the 30 taps. The circle flashes white on each tap.
3. Step through the video frame by frame (VLC: press **E**). For each tap, count the frames from the finger
   touching the screen to the circle turning white. One frame is 1/240 s ≈ 4.17 ms, even when the file
   plays back at 30 fps.
4. Average (frames × 4.17 ms) over the taps and subtract the _Touch → on screen_ mean from the report
   (plus about one frame, 16.7 ms at 60 Hz). What is left is the touch screen's delay: a constant offset in
   every response time. Note it in the report with its spread; it can be corrected afterwards.

The camera can only resolve ±4 ms, so report that as the measurement's precision.
