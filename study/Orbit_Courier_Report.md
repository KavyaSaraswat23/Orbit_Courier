# Orbit Courier
## Spatial-semantic memory under executive interference

**Research question.** How does odd/even interference affect the ability to bind concrete nouns to their grid locations after a 2,667 ms delay? How does performance change when the interference interval lasts 5,333 ms?

| Condition | Trials per participant | Retention interval |
|---|---:|---|
| Baseline 2667 ms | 10 | 2,667 ms of silent retention |
| Odd/even 2667 ms | 10 | 2,667 ms with odd/even judgments |
| Odd/even 5333 ms | 10 | 5,333 ms with odd/even judgments |

Each trial begins with a 533 ms fixation cross, then a 2,000 ms display of concrete nouns in distinct cells of a grid. In interference trials, a new number appears about every 833 ms. Participants respond with F for Odd or J for Even, or tap a button. The final number window ends when the configured delay ends and can therefore be shorter than 833 ms. The recall screen shows an empty grid, a shuffled bank of equal numbers of targets and lures, and a visible 10-second countdown. Participants can submit once they have placed as many words as were shown. When the 10 seconds run out, whatever has been placed is scored automatically and unplaced words count as incorrect. Timed-out trials are recorded with `Recall_RT_ms` = 10000. After each practice and scored trial, participants see their count of correct word–cell matches out of the number shown. Feedback gives the score only. Two practice trials use the 4×4 grid. Each of the three scored sets contains three or four trials per delay condition in randomized order, for ten trials per condition overall.

| Set | Trials | Grid | Target words | Word bank |
|---|---|---|---:|---:|
| 1 | 1–10 | 4×4 | 4 | 8 |
| 2 | 11–20 | 5×5 | 5 | 10 |
| 3 | 21–30 | 6×6 | 6 | 12 |


### Measures and dataset

The primary outcome is **binding accuracy**, the number of exact word–cell matches divided by the number of target words. **Spatial accuracy** measures correctly occupied target cells irrespective of the word. **Item accuracy** measures correctly recalled words irrespective of position. Each accuracy is expressed as a proportion. Recall time is measured in milliseconds. Distractor load is the number of odd/even prompts shown. Distractor accuracy uses all presented prompts, and distractor response time is the mean across answered prompts. Silent trials leave distractor accuracy and response time blank.

Each completed submission adds 30 trial rows to the server’s single CSV. Each row holds the 15 trial fields and a per-trial `Tab_Interrupted` flag. It also repeats the participant’s registration details (`Age`, `Gender`, `Course`, `Sleep_Hours`, `Alertness`) and ends with `Participant_Email` for duplicate checking. The server compares emails after trimming spaces and converting them to lowercase. It also checks participant IDs so a retry does not add another copy. The word and cell lists are paired by their positions in each list. The analysis workbook uses columns A–U, everything except the email.

### Collection procedure

1. Run a human pilot on the intended device using `?pilot=1`. Verify the instructions, grid sizes, odd/even controls and final trial score.
2. Recruit at least 20 consenting adults with usable data. Share the regular HTTPS URL with participants. Ask them to complete both practice rounds and all 30 trials and click **Submit results** at the end.
3. The registration form collects age, gender, course/major, hours of sleep and current alertness (1–10) before practice. These are saved with the trial data in the same CSV. An email that already completed the study is turned away at registration.
4. Preserve the backend CSV as the source record. Open a copy and paste columns A–U (all but the email) into the workbook’s **Trials** tab in collection order. Demographics appear on **Participants** automatically. The email column stays in the private source CSV.

### Analysis plan

- **Inclusion.** Use a single complete record per participant with 30 valid binding scores, including 10 trials per condition. Report the share of trials that timed out (`Recall_RT_ms` = 10000) per condition and set size, because a 10-second limit is tight for the 6-word grid. `Tab_Interrupted` marks trials where the participant left the page. The **Participants** tab counts them per person, so decide an exclusion rule before looking at the results (e.g. exclude anyone with more than 3 interrupted trials).
- **Primary comparison.** Compute each participant’s mean binding accuracy in each condition. Use a two-sided paired t-test for the 2,667 ms silent baseline minus 2,667 ms odd/even interference. Report the mean difference in percentage points, t, degrees of freedom, two-sided p and paired Cohen’s dz.
- **Exploratory comparison.** Compare binding accuracy in the two odd/even conditions using the same paired method. The longer condition has more time for distractor prompts, so this contrast combines retention duration and additional interference.
- **Exploratory correlations.** Report Pearson r and the number of paired observations for age, sleep or alertness. Summarize course or gender descriptively where group sizes are sufficient.
- **Interpretation.** Set order progresses from smaller to larger grids, so set comparisons combine task size, practice and fatigue. A small or narrowly aged convenience sample limits conclusions about individual differences.

### Results to complete after collection

| Measure | Result |
|---|---|
| Participants included and excluded | Pending data collection |
| Sample: age (mean, SD, range), gender counts, courses | Pending data collection |
| Mean binding accuracy by condition | Pending data collection |
| Primary paired comparison | Pending data collection |
| Longer-delay paired comparison | Pending data collection |
| Exploratory correlations (age, sleep, alertness) | Pending data collection |

Use the condition chart in **Results** for the report and insert the age scatterplot if age data were collected. The bundle contains no participant data or estimated findings. Automated checks covered the trial flow, one-file storage and duplicate rejection. A human pilot and real data collection remain pending.
