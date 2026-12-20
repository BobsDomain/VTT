# Tabletop: notes for Claude

Tabletop is a self-hosted D&D virtual tabletop: a Node server (`server.js` → `src/server.js`) and two Windows Electron
apps, **Tabletop DM** (`apps/dm`) and **Tabletop Player** (`apps/player`), sharing one web page (`public/`). Windows only.
The owner is Rob (GitHub BobsDomain). Players ask for features in a Telegram group; the bot (`bot/`) turns them into
GitHub issues labelled `feature-request` and keeps `docs/REQUESTS.md`.

## Rules that always hold

- **Never edit `docs/REQUESTS.md`.** The bot owns it.
- **2014 D&D rules** everywhere (Player's Handbook 2014, SRD 5.1 monsters). No 2024 rules and no setting to choose them.
  One table rule on top: damage at 0 HP costs at most one failed death save a round (two on a critical hit).
- **DM rolls are never shown to players.** Anything a monster or the DM rolls stays DM-only unless the DM shares it.
- **Players use the Tabletop Player app.** Docs never tell players to use a web browser or Tailscale.
- Decided against, don't add: code signing, tablet/touch support, TaleSpire import, macOS/Linux apps.
- **Guides:** when `docs/DM-GUIDE.md` or `docs/PLAYER-GUIDE.md` changes, rebuild the PDFs with
  `python3 build/make-guides.py` (they live in `public/guides/` and must be committed with the change).
- **Changelog:** every change gets an entry at the top of `CHANGELOG.md`, `## [X.Y.Z] - YYYY-MM-DD`, then `### Added`,
  `### Changed`, `### Fixed`. Each top-level bullet starts with a short **bold headline**, then a colon and plain words
  for players and DMs (not code). Cite the request: `**Mass attacks for the DM (#25):** …`. The Telegram announcement is
  made from these headlines, so they must read well on their own.
- **Version:** `package.json` `version` and `const VERSION` in `src/server.js` always match. A new feature bumps the
  minor (1.26.0 → 1.27.0); fixes and small changes bump the patch (1.26.0 → 1.26.1).
- **Bot code:** after changing `bot/core.mjs` or `bot/worker.mjs`, run `node bot/build.mjs` (makes `bot/worker.js`),
  and say clearly that Rob must paste the new `bot/worker.js` into the Cloudflare Worker. Otherwise never say so.

## How the code is laid out

- `src/server.js`: one big `startServer()`. Everything is in the `state` object (saved to `data/state.json`); clients
  talk over a websocket, and `handle(ws, msg)` is one `switch (msg.type)`. A client gets everything it may see in the
  `welcome` message (`viewFor`). Server-side rules: `src/spellrules.js` (spells, zones), `src/features.js` (class
  features), `src/summons.js`, `src/dice.js` (`rollDice`).
- Token messages use `id` for the token, e.g. `{ type: 'hpChange', sceneId, id, amount }`.
- `public/index.html` (markup and all CSS), `public/js/app.js` (the client; one big module), with feature modules beside it:
  `panels.js` (side panels: dock, float, hide; the `PANELS` list), `mass.js`, `campaigns.js`, `notes.js`, `adventure.js` (the Adventure panel), `advimport.js` (the PDF import wizard; loads PDF.js from `public/vendor/pdfjs` only when used) and `advparse.js` (reads an adventure from PDF text: pure, testable in Node).
- A side panel is a `<section id="…Sec">` in the right-hand sidebar; DM-only ones have `class="dm-only"`. Add new ones to
  `PANELS` (and `WHEN`) in `public/js/panels.js`.
- Campaigns (1.26): `data/state.json` is the campaign being played; the others are in `data/campaigns/<id>.json`. The keys in
  `SHARED` (server.js) belong to the table, everything else to the campaign.
- A `<label class="check">` ignores the `hidden` attribute (its display rule wins): hide it with `style.display`.

## Tests

`bash tests/run.sh` runs every `tests/*.test.js` against a fresh server (port 3999, DM key `k1`); `bash tests/run.sh camp30`
runs one. A test is a plain Node script: websocket clients (`ws`) for server behaviour, Playwright (`chromium`) for the
screens; it prints `PASS …`/`FAIL …` per check and `ALL PASS` at the end. Copy the shape of `tests/camp30.test.js` (server)
and `tests/camp30ui.test.js` (screens). Pages: the DM at `http://localhost:3999/?dm=k1`, a player at `/?name=Ann`; wait for
`window.tabletopReady === true` before clicking. There is no D&D Beyond stand-in in the repo yet, so features that need an
imported character can only be tested on the server side.

## Releasing (Rob does this)

A version tag `vX.Y.Z` pushed to GitHub builds the Windows installers and the release (`.github/workflows/release.yml`),
with notes from that version's CHANGELOG section, and announces it in Telegram. Issues are closed by `Fixes #n` lines.
