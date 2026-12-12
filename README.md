# AIP-C01 trainer

A study site for the **AWS Certified Generative AI Developer – Professional (AIP-C01)** exam. Open `index.html`, or the GitHub Pages site once Pages is on.

## What's inside

- **Dashboard:** today's practice time, daily streak, a five-room readiness plan weighted by exam domain, a 20-week calendar, accuracy by domain and weakest services.
- **Exam tools:**
  - **Mock exam:** 75 questions (65 scored + 10 unscored) in 180 minutes, with an estimated scaled score (pass at 750). There are also 20-question drills by domain or weak spot.
  - **Review queue:** due cards from all five memory palaces, on the palaces' Leitner schedule.
  - **Answer Spotter:** all 396 questions with the deciding words marked (constraints, requirements, distractor bait), the matching phrase in each right option linked back to its cue, the killer phrase struck through in each wrong option, and the rule behind the answer. Modes: Study, Spot (tap the cue words yourself, then answer and get scored) and Pattern drill (questions grouped by rule). Misses go to the shared missed-question list.
  - **Coverage map:** all 98 official skills, checked against the questions.
- **Per domain:** a memory palace, an 80/20 cram guide and a cue sheet. Some domains also have a quick-recall drill, a crash guide or a study guide. The original first versions are kept as an archive.

## Progress

Everything saves in your browser's localStorage, and nothing is sent anywhere. To move progress to another device, go to **Backup** on the dashboard, download a backup file, then load it on the other device.

## Layout

- `index.html` is the dashboard.
- `g/` holds the guides. Each guide has a small bridge script that reports saves and activity to the dashboard.
- `g/bank.js` is the shared question bank used by the mock exam, the review queue and the weak-spot panels.
- `src/` holds the build scripts that produced the site. They are kept for reference, and the original data inputs are not included.
- `src/spotter/` holds the Answer Spotter sources: one annotation file per batch of questions (`ann/`), the rule list (`patterns.txt`), a validator (`parse.js`) and the build script (`build.js`).
- `src/decoder/` holds the Keyword Decoder sources: cue, combo, trap and look-alike definitions (`defs.js`, `combodefs.js`, `trapdefs.js`, `splitdefs.js` plus text files), `build_data.js` (counts every hit rate from `g/bank.js` and the Spotter annotations) and `build.js`.
