# The Telegram bot

The Tabletop bot lives in your Telegram group. It turns feature requests into GitHub issues and a list in [REQUESTS.md](REQUESTS.md), and it answers "what's new?" and "where do I download it?".

It runs on **Cloudflare Workers** (free), so it answers within a second or two and nothing has to run on your PC. Until the Worker is set up, a slower backup on GitHub answers every 10 minutes or so; it stands down by itself once the Worker is working.

## What people in the group can do

| Type | What happens |
| --- | --- |
| `/request Let players draw on the map` | A new request (#42), or a vote for an open one that looks the same. If it adds details the open one doesn't have, they're added to it as a note |
| `/newrequest Let players draw on the map with colours` | A new request even if it looks like one already asked (it says which one it's related to) |
| `/add 42 It should work for the DM too` | Adds details to #42 as a note |
| `/requests` | The open requests, most votes first |
| `/upvote 42` | A vote for #42 (one each) |
| `/status 42` | Requested, Planned, Done or Closed |
| `/new` or "what's new?" | The headlines of the latest release, with its link |
| `/download` or "where do I download it?" | The Player and DM installers and the player guide (PDF) |
| `/help` | The list of commands |

**Spam control:**
- **Who:** only your group counts, plus private messages from its members.
- **How many:** each person can send 10 requests a day; the group's owner and admins have no limit. To change it, add a variable `REQUESTS_PER_DAY` in Cloudflare (and on GitHub) with the number you want, or `0` for no limit.
- **How short:** requests need at least 10 characters.

Plain questions ("what's new?") get an answer when they end in a question mark, mention the bot, or reply to it.

## Part 1: the bot and the GitHub backup (done already)

1. **Make the bot.** With **@BotFather**: `/newbot`, then `/setprivacy` → your bot → **Disable** (so it sees "what's new?", not only commands).
2. **Add it to your group.** It has to be a group: members can't post in a channel. A channel's discussion group works.
3. **On GitHub,** under **Settings → Secrets and variables → Actions**:
   - **Secret** `TELEGRAM_TOKEN`: the bot's token. If you ever make a new token in @BotFather, update it here **and** in Cloudflare, or the release announcements stop.
   - If Telegram ever turns the group into a **supergroup** (it can happen when you change some group settings, make someone an admin, or the group grows), the group gets a new id starting with `-100`. The **Announce a release** run prints the new id as a warning; put it in `TELEGRAM_CHAT_ID` here and in Cloudflare.
   - **Variable** `TELEGRAM_CHAT_ID`: the group's id (`-944196680`).

   To find a group's id, send a message there and open `https://api.telegram.org/bot<token>/getUpdates` in your browser; look for `"chat":{"id":…`.

## Part 2: instant answers with Cloudflare (about 15 minutes)

### A GitHub token for the bot

The Worker creates the request issues on GitHub, so it needs its own key.

1. On GitHub, click your picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Token name:** `Tabletop bot`.
3. **Expiration:** the longest it offers. Put a reminder in your calendar to make a new one before then.
4. **Resource owner:** **BobsDomain**.
5. **Repository access:** **Only select repositories → VTT**.
6. **Permissions → Repository permissions:** **Issues: Read and write**, **Contents: Read-only**.
7. Click **Generate token** and copy it (it starts with `github_pat_`).

If BobsDomain is an organisation, it may have to allow the token first: in the organisation's **Settings → Personal access tokens**, approve the pending request.

### The Worker

1. Make a free account at [dash.cloudflare.com](https://dash.cloudflare.com).
2. **Workers & Pages → Create → Create Worker** (Hello World). Name it `tabletop-bot` and click **Deploy**.
3. Click **Edit code**. Delete everything in the editor, paste the whole of [`bot/worker.js`](../bot/worker.js) from the repository, and click **Deploy**.
4. Back on the Worker's page: **Settings → Variables and Secrets → Add**, five times:

   | Type | Name | Value |
   | --- | --- | --- |
   | Secret | `TELEGRAM_TOKEN` | the bot's token from @BotFather |
   | Secret | `GITHUB_TOKEN` | the `github_pat_…` token from above |
   | Secret | `WEBHOOK_SECRET` | any 30 or so random letters and numbers (no spaces); only Telegram and the Worker know it |
   | Text | `TELEGRAM_CHAT_ID` | `-944196680` |
   | Text | `GITHUB_REPOSITORY` | `BobsDomain/VTT` |

   Click **Deploy** (or **Save and deploy**) when they're all in.
5. Copy the Worker's address from its page. It looks like `https://tabletop-bot.yourname.workers.dev`.
6. **Switch Telegram over.** In your browser, open that address with `/setup?key=` and your `WEBHOOK_SECRET` added. For example:
   `https://tabletop-bot.yourname.workers.dev/setup?key=YourLongRandomWord`

   It should show four ✔ lines. A ✖ line says what's wrong: usually a token pasted wrong, or a missing setting.
7. Send `/help` in the group: the answer comes straight away.

From now on, the GitHub backup sees that the Worker is answering and leaves the group alone. It still rebuilds `docs/REQUESTS.md` whenever a request changes.

### When the bot changes

When a new Tabletop version changes the bot, the release notes say so. Open the Worker → **Edit code**, paste the new `bot/worker.js` and **Deploy**. Your settings stay.

## New versions in the group

When you publish a release (tag and push), the release workflow posts it in the group. The post has the headlines from the changelog, the requests it finishes (the `(#2)` numbers), and links to the installers and the player guide. It uses the same `TELEGRAM_TOKEN` secret and `TELEGRAM_CHAT_ID` variable as the bot on GitHub, so there's nothing to set up.

**To post in your channel as well, or instead:**
1. Add the bot to the channel as an **administrator**, with permission to post messages.
2. On GitHub, under **Settings → Secrets and variables → Actions → Variables**, add `TELEGRAM_ANNOUNCE_CHAT_ID`. Its value is where to post: the channel's public name (like `@tabletopvtt`), its `-100…` id, or several separated by commas. For the group and the channel, use `-944196680,@tabletopvtt`.

If the post fails (the bot isn't in the chat, say), the release still goes out; the workflow's **Tell the Telegram group** step shows why.

## Looking after the requests

Every request is a GitHub issue with the **feature-request** label.

- **Planned:** add a `planned` label. The list and `/status` show 📅 Planned.
- **Done:** close it as **completed**. It shows ✅ Done.
- **Not doing it:** close it as **not planned**. It drops off the list.
- **To build it:** move it into the [roadmap](ROADMAP.md) as part of a release.

The list `docs/REQUESTS.md` is committed by GitHub itself, so in GitHub Desktop click **Fetch origin / Pull origin** before you commit, as GitHub Desktop will remind you.

## Automatic builds: /buildrelease (just for you)

The group's owner can have Claude build the open requests straight from Telegram. Nobody else can: not members, not other admins.

- **/buildrelease** builds every open request; **/buildrelease 31 32** builds just those. Send it in a private chat with the bot, so the reports come to you rather than the group. The bot says when it starts, and reports when it's done (often 20–60 minutes): what it built, what it skipped and why, whether the tests pass, and a link to the changes.
- **/release** ships it: the changes go into `main`, the version is tagged, the installers build, and the group gets the usual announcement. The requests close by themselves.
- **/discard** throws the build away; the requests stay open.

How it works: `/buildrelease` starts the **Build requests** workflow (`.github/workflows/build-requests.yml`). Claude Code reads the requests and their `/add` notes, builds them following `CLAUDE.md` and `.github/build-requests.md`, writes tests and runs them all, updates the guides and the changelog, and bumps the version. The workflow then opens a pull request "Release X.Y.Z". When a request is unclear, Claude skips it and asks a question on the request instead of guessing; answer with `/add <number> your answer` and the next `/buildrelease` picks it up. The workflow can also be run by hand: **Actions → Build requests → Run workflow**.

It runs on your Claude plan, not a paid API: each build uses your plan's usage, the same as chatting with Claude. A big request can run into the usage limit partway; the build then reports that it stopped, nothing is changed, and you can run it again later. GitHub Actions is free for this public repository.

### Setting it up (once)

1. **Claude Code on your PC.** In PowerShell: `irm https://claude.ai/install.ps1 | iex`. Open a new PowerShell window and run `claude setup-token`. It opens your browser to sign in with your Claude account, then prints a long token (it lasts a year: put a reminder in your calendar). Copy it.
2. **The token in GitHub.** In the VTT repository: **Settings → Secrets and variables → Actions → New repository secret**. Name `CLAUDE_CODE_OAUTH_TOKEN`, paste the token, **Add secret**.
3. **Let the workflow open pull requests.** **Settings → Actions → General → Workflow permissions:** tick **Allow GitHub Actions to create and approve pull requests**, then **Save**.
4. **More permissions for the bot's GitHub token.** **Settings (your picture) → Developer settings → Personal access tokens → Fine-grained tokens → Tabletop bot → Edit**. Under **Repository permissions** set **Actions: Read and write**, **Contents: Read and write**, **Pull requests: Read and write** (keep **Issues: Read and write**). **Update**. The token itself doesn't change, so Cloudflare needs nothing new for it.
5. **The new bot in Cloudflare.** Paste the new `bot/worker.js` into the Worker (**Edit code**, replace everything, **Deploy**), as in *When the bot changes* above. Then open `https://<your worker>.workers.dev/setup?key=<WEBHOOK_SECRET>` once.
6. **Optional:** the owner is whoever created the group. To pick someone else (or yourself, if you didn't create it), add a text variable `BOT_OWNER_ID` in the Worker with the Telegram user id (several: separate them with commas).

Then send the bot `/help` in a private chat: the owner commands show at the bottom.

## If something's wrong

- **No answer at all:** open the Worker's `/setup?key=…` address again. Its last line shows Telegram's view, including any error.
- **Going back to the GitHub backup only:** open `https://api.telegram.org/bot<token>/deleteWebhook` in your browser.
- **The group's id changed:** linking the group to a channel, or growing past 200 members, gives it a new `-100…` id. Update `TELEGRAM_CHAT_ID` in both places, on the Worker and on GitHub.
- **Free limits:** Cloudflare's free plan allows 100,000 messages a day, far more than a group sends. GitHub pauses the backup's schedule after 60 days without activity in the repository; **Actions → Telegram bot → Enable workflow** turns it back on.
