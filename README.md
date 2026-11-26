# Orbit Courier: one CSV for the whole study

Every accepted submission adds 30 rows to **`data/orbit-courier-trials.csv`**. Nothing else is created. It is one file for all participants.

## Trial timing

Fixation cross 533 ms → **grid shown for 2 s** → delay (2.67 s silent, or 2.67 s / 5.33 s with odd/even judgments) → **10 s to place the words and submit**. A countdown is shown. When it hits zero, the words placed so far are submitted and scored, and `Recall_RT_ms` is recorded as `10000`.

The backend only accepts sessions run with these timings. If you collected any rows with an older version, delete them before collecting real data.

## Columns in the CSV (22)

| Columns | What they hold |
|---|---|
| A–O | The 15 trial fields: `Participant_ID` … `Distractor_RT_ms` |
| P `Tab_Interrupted` | 1 if the participant switched tabs or apps during that trial, otherwise 0 |
| Q–U `Age`, `Gender`, `Course`, `Sleep_Hours`, `Alertness` | The registration answers, repeated on each of that participant's 30 rows |
| V `Participant_Email` | Lower-cased email, used for the duplicate check. Always the last column |

## Duplicate rules

- **Same email submits again** (any capitalization or extra spaces): the file is not touched. The participant sees *Already submitted*.
- **Repeat email at registration**: the app checks the email before practice starts. A returning participant is stopped before doing 30 trials. The check runs again when results are submitted, so it cannot be bypassed.
- **Same participant retries a submission** (e.g. Wi-Fi dropped): the file stays byte-for-byte identical.
- Two people submitting at the same moment are queued, so no rows are lost or interleaved.

## Run it

Needs Node.js 20 or later. No `npm install` is needed.

```sh
npm start
```

Open http://127.0.0.1:3000. Use http://127.0.0.1:3000/?pilot=1 to test without writing to the CSV.

## Get participants onto it (pick one)

1. **In person on your laptop (simplest).** Run `npm start` and let each participant sit at your laptop. No hosting is needed.
2. **Same Wi-Fi.** Start the server so other devices can reach it:
   - macOS / Linux: `HOST=0.0.0.0 npm start`
   - Windows PowerShell: `$env:HOST="0.0.0.0"; npm start`

   The terminal prints a `Same Wi-Fi: http://192.168.x.x:3000` address. Share that address. Campus Wi-Fi often blocks device-to-device traffic. If it doesn't load on a friend's phone, use option 3.
3. **Public link from your laptop.** Keep `npm start` running. In a second terminal, run `cloudflared tunnel --url http://localhost:3000` after installing cloudflared. It prints an `https://….trycloudflare.com` link to share. The CSV still saves on your laptop.

For options 2 and 3, your laptop must stay on, awake and online the whole time. If the server is off, participants can't submit. Their session stays saved in their browser so they can reopen it and click Submit later.

## Put it online (GitHub + Railway)

Vercel and GitHub Pages can't keep a CSV file between requests, so they won't work for this. Railway can, if you attach a volume (a persistent disk).

1. **Push to GitHub (private repo).** In this folder run:
   ```sh
   git init && git add . && git commit -m "Orbit Courier"
   git branch -M main
   git remote add origin https://github.com/<you>/orbit-courier.git
   git push -u origin main
   ```
   `data/` is in `.gitignore`, so participant data never goes to GitHub.
2. **Railway:** railway.com → New Project → Deploy from GitHub repo → pick the repo.
3. **Add a volume** to the service with mount path `/data`.
4. **Variables** on the service:
   - `HOST` = `0.0.0.0`
   - `ORBIT_DATA_DIR` = `/data`
   - `ORBIT_ADMIN_KEY` = a long random password (16+ characters), for example the output of `openssl rand -hex 16`
5. **Settings → Networking → Generate Domain.** Share that `https://….up.railway.app` link with participants.
6. **Download the combined CSV** any time from `https://….up.railway.app/download?key=<your ORBIT_ADMIN_KEY>`. Without the right key, the link returns "Not found".

Pushing code changes redeploys the app. The CSV on the volume is kept.

## Rules while collecting

- **Don't open the live CSV in Excel and save it.** On Windows, Excel also locks the file while it's open, and submissions fail until you close it. To look at the data, copy the file first and open the copy.
- To start fresh after testing, delete the rows (or the whole file). An empty or missing file is recreated with the header on the next submission.
- Back up `data/orbit-courier-trials.csv` now and then (e.g. copy it to Drive).
- `.gitignore` excludes `data/`, so participant emails never get pushed to GitHub.

## Analyze

1. Copy `orbit-courier-trials.csv` and open the copy in Excel.
2. Select columns **A–U** (every column except the last one, the email). Copy the rows without the header.
3. Paste values into `study/Orbit_Courier_Analysis.xlsx` → **Trials** tab, cell **A2**. Keep the CSV's row order.
4. **Participants** fills in each person's condition means, plus age, course, gender, sleep, alertness, interrupted-trial count and timed-out-trial count automatically. **Results** gives condition means, paired t-tests, Cohen's dz and correlations, with charts.

`study/Orbit_Courier_Report.md` has the study design, analysis plan and results template.
