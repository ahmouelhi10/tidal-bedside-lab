# Going to production

A checklist for moving from the public demo (Render free plan) to real use with learners. The technical details are in `DEPLOYMENT.md`; this file says what to decide, in what order, and how to check each step.

Status on 30 November 2026: the code, tests, live check and four security audit passes are done (the fixes from the fourth are written and tested but not yet pushed). The items marked **Owner** need a decision, money or a person, and are not done.

## 1. Before the first real learner

| # | Step | Who | How to check it |
|---|---|---|---|
| 1 | **Keep the data.** Move the Render service to a paid plan with a disk on `/data` (`render.yaml`: `plan: starter` and a `disk` block, see `DEPLOYMENT.md`). On the free plan every restart or sleep deletes all sessions. | Owner (a monthly cost: check Render's current price for the instance and disk) | `GET /api/health`: `storage.writable` is `true`, and after a deploy `storage.since` is older than `uptime`. The live check reports both. |
| 2 | **Instructor token.** Read `API_TOKEN` in the Render dashboard (it is generated) and give it only to instructors. | Owner | The instructor list opens with the token and refuses without it (`npm run live-check` checks the refusal). |
| 3 | **Clinical sign-off.** A clinician reviews the items in `CLINICAL_REVIEW.md` (sections 3 to 5r) and signs section 4. `CLINICAL_REVIEW_SHEET.md` (and `CLINICAL_REVIEW_SHEET_FR.md` in French) is the short version: the 24 items that change a dose or a mark, in about 45 minutes. `REVIEW_INVITATION.md` is what to say when you send it, in English and French. Until then the app is a training tool with constants marked `UNVERIFIED`. | Owner and a clinician | Signed section 4; any changed constant goes through `npm run verify`. |
| 4 | **Real phone test.** Run the checklist in section 4 below on one Android and one iPhone. | Owner | All boxes ticked; any failure becomes an issue. |
| 5 | **Name and host.** If the app moves to its own name or to a hospital server, set `ALLOWED_HOSTS` to that name, and `TRUST_PROXY` / `TRUST_PROXY_HOPS` for the proxy in front (`DEPLOYMENT.md`, "Reverse proxy"). Then run the live check against it with `LIVE_URL`. | Owner | Live check "Proxy" section passes. |
| 6 | **Data policy.** Decide how long sessions are kept (then set `RETENTION_DAYS`, which deletes submitted sessions that many days after submission), who may download them, and tell learners (pseudonymous ID, scores, event logs). For a study, follow `VALIDITY_STUDY.md` and get ethics approval first. | Owner | A written retention period and a named data owner. |

## 2. Every week

- **Backup outside Render:** `API_TOKEN=<token> node scripts/backup.js https://<host> backups` writes `backups/sessions-<date>.json` with every session and its event log. It paces itself under the server's rate limit and never prints the token. Keep the file as carefully as the server data. On a paid disk, also check Render's own snapshot schedule.
- **Look at the live check:** GitHub Actions, "Live check" (it runs after every push and once a day; a failure emails whoever pushed).
- **Storage:** sessions are a few kB each. The server refuses new cases with `507` past `MAX_STORE_MB` (default 512); the log says so.

## 3. If something goes wrong

| Symptom | First step |
|---|---|
| Live check red after a push | Open the run's summary: it names the failing check. If the site itself is broken, revert the commit and push; Render redeploys in a few minutes. |
| Learners see "could not verify" | `GET /api/health`. A burst of submits queues (2 replays at a time, 100 waiting) and the browser retries for about a minute; a larger class on the free plan can run out of retries. |
| `507` when starting a case | Storage budget reached: run a backup, delete old session files, or raise `MAX_STORE_MB`. |
| Sessions gone after a restart | Free plan (no disk): see step 1. |
| A clinical error reported | Note the case, time and values from the debrief; add it to `CLINICAL_REVIEW.md` as a new item; fix with a test that asserts the published target band. |

## 4. Real phone checklist (about 20 minutes per phone)

Use the live site on mobile data, not Wi-Fi, once in portrait and once in landscape.

Before picking up the phone, run `npm run phone` on a computer: it checks every screen at seven iPhone sizes, four tablet sizes and a small laptop in EN and FR and leaves screenshots in `dist/phone-check/`. The real phone is still needed for what it cannot emulate (Safari's WebKit engine, the moving toolbar, the notch, touch drag, heat).

1. The start screen loads in under 10 s; the section list is readable without zooming, disclaimer strip included.
2. Start a physiology case: the 3D patient appears (or the "3D disabled" notice on an old phone), and the monitor shows moving curves.
3. The strip under the top bar first says "Connect the monitor": one tap connects it and the vital signs appear. Tap the strip again: the full monitor opens and the numbers are readable; one more tap folds it, and the clock and the small heart trace run on.
4. Give one drug and one fluid from the dock; the vital signs respond within the simulated minute.
5. Fast-forward 5 minutes: no freeze; the phone does not get hot within 5 minutes.
6. Skills training: open one procedure, drag one instrument from the table onto the patient with a finger. The step is accepted.
7. Lock the phone for 1 minute, unlock: the case is still there, or the "resume your case" offer appears.
8. Reload the page during a case: the resume offer appears and the case continues.
9. Finish a case: the self-assessment and the debrief open, and the score is marked verified (needs the network).
10. Switch to French: no raw text keys such as `ui.something` anywhere.
11. Instructor: on a laptop, follow the phone's case with its code; send one change; the phone shows it. (`npm run live-e2e` plays the same exchange between two browser pages on one computer, so this step is about the real network, not the feature.)
12. Rotate the phone during a case, with a dock section open: nothing is cut off, nothing scrolls sideways, and the section is still open. Held upright the camera looks along the bed, from the foot toward the head, and the patient fills the height; turned on its side it looks across the bed as a computer does, and the view swings over by itself within a second or two.
13. With a thumb, not a fingertip: the dock tabs, the dose steppers, the drug names and the time-skip buttons all take the tap at the first try (every control is at least 32 px high; `npm run phone` warns about any that is not).
14. Open two dock sections one after the other, then the ☰ menu: only one is open at a time, and the patient and the vital signs stay in view. Pull the handle of a section up, then down twice: tall, half height, closed.
15. "Finish" asks for a second tap, so a slip of the thumb does not end the case.
16. When the patient speaks (the white bubble), the sentence can be read to its end and does not lie on their face: with nothing open, with a dock section open, with the full monitor open and in a ward case, upright and on its side.

Write down the phone model, OS and browser version with any failure.
