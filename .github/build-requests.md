# Build the open requests

You are building Tabletop's next version from the requests players sent through the Telegram bot. Rob, the owner,
asked for this build with `/buildrelease`. Nobody is watching while you work and you can't ask anyone anything, so
work carefully and leave a clear account at the end. Read `CLAUDE.md` first: its rules always hold.

## 1. Read the requests

`.build/requests.md` has every request to build: its text, who asked, and the notes added to it later (`/add`). The
notes often refine or correct the request; the latest word wins. Read the code each request touches before deciding.

For each request, decide:
- **Build it** when you can tell what's wanted and how it should behave. Fill small gaps the way a sensible DM would
  expect, and say what you chose in the summary. A request worded as a question ("what is the Combat panel for?") is
  a sign something is unclear in the app: make it clear (a heading, a hint, a line in the guide).
- **Skip it with a question** only when a wrong guess would be expensive or hard to undo, or the request contradicts
  itself or Tabletop's rules (`CLAUDE.md`): a rules decision with several reasonable answers, a big feature whose
  shape is open, something that would change how existing games or saved data work. Write one short, friendly
  question in plain words that the asker can answer in a line (offer the options if there are a few).
- **Skip it as already done** when Tabletop already does it: say where to find it, in the question field.
- A request marked as already asked with no answer: skip it again with `already_asked: true`.

## 2. Build

- Work in this checkout; don't commit, push, tag or open pull requests (the workflow does that after you).
- Never edit `docs/REQUESTS.md`, `.github/`, or the release scripts. Touch `bot/` only when a request is about the bot.
- Keep to the style of the code around you. New client features go in their own module in `public/js/` when they are
  more than a few lines, like `mass.js` or `notes.js`.
- For every request you build, add a test in `tests/` (a new `tests/<topic><issue>.test.js`, or more checks in an
  existing one) and run it: `bash tests/run.sh <name>`. Then run all of them: `bash tests/run.sh`. Fix what fails.
  Look at your work in the screen tests' screenshots too (save them under `.build/`): does it look like the rest of
  Tabletop, does it fit at 1400×950?
- Update `docs/DM-GUIDE.md` and/or `docs/PLAYER-GUIDE.md` where people would look for it, in the same plain style,
  then `python3 build/make-guides.py`.
- Add the CHANGELOG entry and bump the version (`package.json` and `src/server.js`), as `CLAUDE.md` says. Today's
  date is in the environment (`date +%F`). The last released version is in `.build/last-version`.

## 3. Report

Write `.build/result.json`:

```json
{
  "version": "1.26.1",
  "built": [{ "issue": 31, "title": "Short name for it", "summary": "One or two plain sentences: what changed for players or the DM, and any choice you made." }],
  "skipped": [{ "issue": 32, "question": "The question for the asker, or where to find it if it's already there.", "already_asked": false }],
  "tests": "passed",
  "worker_paste": false,
  "notes": "Anything Rob should know before releasing: risks, what you couldn't test, things you noticed. Empty if nothing."
}
```

`tests` is `passed`, or `failed: <which, and why>` if you couldn't make them all pass. `worker_paste` is true only if
you changed `bot/core.mjs` or `bot/worker.mjs`. If you built nothing, leave the version as it is and write
`"version": ""`. Write the file even if you stop early (for example when you run out of turns): report what you have.
