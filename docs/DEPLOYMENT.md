# Deployment

The server is a single Node >= 20 process with **no npm dependencies**. It serves the client, the engine modules (the same files the server uses for replay) and a small JSON API.

## Run

```bash
npm run build                       # optional: self-contained dist/ + BUILD.json
PORT=8080 DATA_DIR=/var/lib/tbl API_TOKEN=<long random string> node src/server/server.js
```

| Variable | Default | Meaning |
|---|---|---|
| `PORT`, `HOST` | 8080, 0.0.0.0 | Listen address |
| `DATA_DIR` | `./data` | Session store (atomic JSON files). Mount a persistent volume |
| `API_TOKEN` | unset | Enables instructor endpoints (`GET /api/sessions`, `?log=1`) with `Authorization: Bearer <token>`. Unset = those endpoints return 403 |
| `TRUST_PROXY` | unset | Set to `1` behind a reverse proxy you control: the first `X-Forwarded-For` entry becomes the client address for rate limiting (right for a proxy that replaces the header, as the nginx example below does). Leave unset when the server is directly exposed (the header is client-controlled). A value that is not an IP address is ignored |
| `TRUST_PROXY_HOPS` | unset | With `TRUST_PROXY=1`, behind a proxy that *appends* to the header the client sent: the number of trusted proxies, so the entry that many places from the right is used (`1`: the last entry). Otherwise a client can choose its own rate-limit key by sending `X-Forwarded-For` itself. To find out which applies, send one request with a made-up `X-Forwarded-For: 192.0.2.77` to `GET /api/health` and read its `proxy` field, which shows no address: `xffEntries: 2` with `limitKeyIsFirstEntry: true` means the proxy appends one entry and the rate limits currently key on the invented value (set `TRUST_PROXY_HOPS=1`). Each further entry the proxy adds raises the count by one. `cfMatchesLimitKey` says whether a Cloudflare `CF-Connecting-IP` header agrees with the chosen address |
| `ALLOWED_HOSTS` | unset | Comma-separated host names the server answers to. Unset and directly exposed (no `TRUST_PROXY`), it answers only to an IP address or `localhost`, which stops a page on another site from reaching a LAN or loopback server through DNS rebinding; any other name gets `421`. Set it when learners reach the server by a name (for example `sim.hospital.lan`). Behind a trusted proxy it applies only when set, so set it there too (for example `ALLOWED_HOSTS=sim.hospital.org`) unless the proxy itself answers only for your site's name, as Render does |
| `CERT_SECRET` | unset | A long random string: the server signs each learner record with it, which is what shows a record came from this server (see "The learner's record"). Unset = the score can still be replayed, but no record is ever called genuine |
| `RATE_PER_MINUTE` | 600 | Requests a minute per client address |
| `MAX_STORE_MB` | 512 | Budget for all session files together (see Operations) |
| `RETENTION_DAYS` | unset | Delete submitted sessions that many days after submission; unset = keep them |
| `WEB_DIR` | `src/web` | Serve a different client directory |
| `LOG_LEVEL` | info | `debug` logs each request |

## Docker

```bash
docker build -t tidal-bedside-lab .
docker run -d --name tbl -p 8080:8080 -v tbl-data:/data -e API_TOKEN=... tidal-bedside-lab
```
The image runs as the unprivileged `node` user and has a `/api/health` health check. The `docker` job in `.github/workflows/ci.yml` builds the image and runs `bash scripts/docker-smoke.sh` against it on every push (green since 25 November 2026); run the script yourself on a machine with Docker to check a local build. The script builds the image, starts it, and checks the health endpoint, the `Cache-Control: no-cache` header, the token-gated instructor API, session creation and the container health status.

## Reverse proxy and TLS

Terminate TLS (and, for exams, authentication/SSO) in a reverse proxy such as nginx, Caddy or your hospital gateway. Set `TRUST_PROXY=1` and forward `X-Forwarded-For`; otherwise every learner behind the proxy shares one socket address and the built-in limit (120 API requests/minute per client address) would throttle the whole class. Example nginx location:

```nginx
server { listen 443 ssl; server_name sim.hospital.org;   # your own name (and set ALLOWED_HOSTS=sim.hospital.org)
  location / { proxy_pass http://127.0.0.1:8080; proxy_set_header Host $host; proxy_set_header X-Forwarded-For $remote_addr; proxy_set_header X-Forwarded-Proto $scheme; client_max_body_size 2m; } }
# nginx sends a request for any other name to the first server on the port, so close that door explicitly
server { listen 80 default_server; listen 443 ssl default_server; ssl_reject_handshake on; return 444; }   # nginx >= 1.19.4
```
The app sets a strict CSP (`script-src 'self'`), `X-Frame-Options: DENY`, `nosniff`, no-referrer and a restrictive Permissions-Policy. On HTTPS it also sends `Strict-Transport-Security: max-age=31536000`: when the server terminates TLS itself, or behind a trusted proxy (`TRUST_PROXY=1`) that sends `X-Forwarded-Proto: https`. Never on plain HTTP, so local use is unchanged. Static files use `Cache-Control: no-cache` with ETags, so a new release is picked up immediately and the client and engine can never be a stale mix.

## Capacity

Interactive play runs entirely in the browser; the server only creates sessions and verifies submissions. Verification replays the log in a worker thread (`LIMITS` in `src/server/server.js`: 2 at a time, 100 more waiting, 120 s timeout, 120 API requests a minute per address). When the queue is full the server answers `503` with `Retry-After`, and the browser sends the case again after 2, 4, 8, 16 and 16 s (`src/web/retry.js`; a refused submit leaves the session open, so this is safe), while the learner fills in the self-assessment.

Measured with `npm run load-test` (25 November 2026; 20-CPU workstation, Node 24; realistic sessions played to the end by the scripted experts, 10-45 minutes of patient time; each burst from distinct addresses, sent through the browser's retry):

| Simultaneous submits | Final answers | Verified | Wait p50 / p95 / max | All done | Throughput | Had to retry |
|---|---|---|---|---|---|---|
| 1 | 1 × 200 | 1 | 0.19 / 0.19 / 0.19 s | 0.19 s | ~310 / min | 0 |
| 8 | 8 × 200 | 8 | 0.89 / 2.41 / 2.41 s | 2.41 s | ~200 / min | 0 |
| 30 | 30 × 200 | 30 | 3.33 / 6.66 / 6.67 s | 6.67 s | ~270 / min | 0 |
| 60 | 60 × 200 | 60 | 6.79 / 13.32 / 13.64 s | 13.64 s | ~265 / min | 0 |
| 102 | 102 × 200 | 102 | 11.47 / 22.06 / 22.98 s | 22.98 s | ~265 / min | 0 |
| 130 | 130 × 200 | 130 | 14.90 / 27.92 / 29.36 s | 29.36 s | ~265 / min | 28 |

- A replay costs about 0.3-0.4 s per hour of patient time here (the longest allowed session, 4 h, 1.3 s), far under the 120 s timeout.
- The queue, not speed, bounds a burst: up to 102 submits at the same moment are all queued; beyond that the extra learners are refused once and get through on a retry. Before this change (queue 20, no retry) a burst of 30 left 8 learners with an error.
- The wait grows with the burst (about 0.23 s per learner ahead in the queue here). The retries cover a minute; a class far larger than the table, on a slow host, could still run out of them and see the error.
- A queued submit holds its log in memory (at most 1 MB each, typically a few kB): 100 waiting is at most ~100 MB.
- A smaller host is slower in proportion to its CPU (a fraction of a core on a small cloud instance: expect several times the waits above); throughput scales with `replayConcurrency` up to the number of cores.
- Not measured: the live instructor channel (Server-Sent Events) under many viewers, and the production host itself (no load was sent to it).
- Per client address, sized for a whole class behind one school address (`LIMITS` in `src/server/server.js`): at most 50 cases being verified at once (the 51st gets `503` and the browser retries) and 600 new cases an hour. An IPv6 client is counted by its /64 prefix. The verification queue is shared fairly: the next replay goes to the address with the fewest running, and when the queue is full a newcomer takes the place of the newest job of the address holding the most (that client retries).
- Live channel limits (`LIVE_LIMITS` in `src/server/live.js`): per client address at most 60 open live cases and 150 open streams; at most 500 open cases, 8 instructors and 4 learner tabs per case; 20 wrong join codes a minute per client address; a stream whose reader stops reading is dropped after 256 KB of unsent data; a case's channel closes when it is submitted; at most 200 instructor changes per case and one every 0.5 s. With API_TOKEN set, sending a change needs the instructor token (entered in the instructor panel); a joined instructor's console carries a watcher token, so the wrong-code limit does not lock it out.

## The learner's record: a score that outlives the server

A finished case can be downloaded as one file (the "Save replay file" button in the debrief, or
`GET /api/sessions/:id/record`): the body, the seed, every event the learner dispatched, `until`, and the server's
verdict. The engine is deterministic and public, so anyone can replay it and see that the log reaches that score:

```bash
curl -s -X POST -H 'content-type: application/json' --data-binary @record.json https://your-host/api/verify
CERT_SECRET=... node scripts/verify-record.js record.json       # the same check, offline
```

**A replay alone does not show where a record came from.** For the same reason that anyone can check one, anyone can
make one: pick a seed, compose a perfect log at home, write any name on it. Set `CERT_SECRET` so the server signs each
record; only a valid signature makes the verdict `genuine`.

| Verdict | Exit code | Meaning |
|---|---|---|
| `genuine` | 0 | The score replays and this server signed the record, so nothing in it was changed since |
| `origin-unproven` | 2 | The score replays, but the record is unsigned or there is no `CERT_SECRET` here to check it. Do not grade on it |
| `rejected` | 1 | The hash, the score or the signature does not match, or the server had not verified the case |

Even a genuine record does not show who was at the keyboard: the name is what the learner typed. For a graded exam,
supervise the session.

Use a long random secret (for example `node -p "crypto.randomBytes(32).toString('hex')"`), and keep it out of the
repository and the client. Records downloaded before it was set stay unsigned. If you change it, records signed with
the old one read `signature bad` and are rejected, although `scoreReplays` stays true.

## Render: persistent disk and backups

On the free plan (`plan: free` in `render.yaml`) there is no disk: every restart, and every sleep after a quiet period, deletes all sessions. To keep them, move to a paid instance with a disk on `/data` (`DATA_DIR`), in `render.yaml` or in the dashboard:

```yaml
    plan: starter
    disk:
      name: tbl-data
      mountPath: /data
      sizeGB: 1        # a session is a few kB
```

Saved sessions then survive restarts and deploys, and the service no longer sleeps. A service with a disk runs as a single instance, so each deploy has a short pause.

- **Disk ownership:** a mounted disk may belong to `root`. The image starts the server as root only to give `/data` to the `node` user (uid 1000, `RUN_AS_UID`), then drops to that user for good before serving (`dropPrivileges` in `src/server/server.js`). `scripts/docker-smoke.sh` checks this with a root-owned `/data`.
- **Is it working?** `GET /api/health` has `storage.writable` and `storage.since`, the time the data folder was first used. A `since` older than the process uptime means the sessions survived a restart. The live check (below) reports both.
- **Backups:** look in the service's Disk settings on Render for its snapshot schedule and restore option. For a copy outside Render, download every session with its log using the instructor token: `API_TOKEN=<token> node scripts/backup.js https://<host> backups` writes `backups/sessions-<date>.json` (it reads each session with `?log=1`, paced under the API rate limit, and never prints the token; the plain session list carries no logs). Keep the copies as carefully as the data itself (pseudonymous learner IDs, scores, logs) and apply your retention policy.

## Live check after every push

`.github/workflows/live-check.yml` runs `npm run live-check` (`scripts/live-check.js`) after every push to `main`, and once a day. It waits until the live site serves the pushed commit (`/api/health` reports `commit` from Render's `RENDER_GIT_COMMIT`; without it, until every served file matches), then checks:

- **Deploy and integrity:** health is up, and every file of `src/web` and `src/engine` is served byte for byte as in the repository.
- **API:** the scenario list matches the engine. The instructor list and the research export refuse a caller without the token.
- **Headers:** CSP, framing, sniffing, referrer, caching. A missing HSTS header is a warning.
- **Proxy:** the per-address limits use the real client address, also when the client invents an `X-Forwarded-For`. If Render changes its proxy chain, this check fails.
- **Browser** (headless Chrome):
  - the page loads with no console or network error;
  - every case runs 5 simulated minutes with finite vital signs and no raw translation key;
  - at phone size (375 px) nothing scrolls sideways and the monitor button fits.

The cases are played offline in the page, so the check creates no session in the production data. It sends no load and no attack traffic. The report is the run's job summary on GitHub and is also kept as an artifact (`live-check-report-<commit>`). A failure fails the run, and GitHub then emails the person who pushed. Run it by hand with `npm run live-check` (`LIVE_URL`, `LIVE_COMMIT`, `LIVE_WAIT_MIN`, `LIVE_BROWSER=0`); the report goes to `reports/live-check.md`.

## Operations

- **Abandoned sessions**: a session created and never submitted is deleted 48 hours after its creation (at start and every hour). Submitted sessions are kept, unless `RETENTION_DAYS` is set.
- **Retention**: `RETENTION_DAYS=<n>` deletes submitted sessions `n` days after their submission (checked at start and every hour). Unset, they are kept until you delete them. They contain pseudonymous learner IDs, scores and event logs: set it to your data policy, and take a backup first (`scripts/backup.js`).
- **Storage budget**: all session files together are kept under `MAX_STORE_MB` (default 512). New cases stop at 90 % of it (`507`), so the cases already started can still be submitted; a submit that would pass the budget is refused with `507` too and the case stays open. An error is logged each time: run a backup, delete old sessions (or set `RETENTION_DAYS`) or raise the budget. One client address can save at most 32 MB of logs an hour (`429` beyond; a class of 100 saves a few MB), so one client cannot fill the budget alone. Before refusing, the server counts the files on disk again, so space freed by deleting files by hand counts at once.
- **API requests**: every POST must be `application/json`, and no API request may be marked cross-site by the browser (`Sec-Fetch-Site`), so a page on another site can neither send blind writes through a learner's browser nor use up the class's shared per-address limits. Tools such as `curl` send no such header and are unaffected.
- **Backups**: `scripts/backup.js` (above), or copy `DATA_DIR`.
- **Upgrades**: replace the container/folder, restart. In-flight sessions whose engine changed mid-session will report *unverified* on submit; schedule upgrades outside exam windows.
- **Monitoring**: `GET /api/health` returns status, version, uptime. Logs are JSON lines on stdout.
- **Browser requirements**: evergreen Chrome/Edge/Firefox/Safari with WebGL2 for the 3D view; without it the 3D view is disabled and everything else works.
