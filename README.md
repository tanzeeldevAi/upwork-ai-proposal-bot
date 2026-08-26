<div align="center">

# Upwork Radar — AI Job Alerts and Proposal Drafts

**Catches good Upwork jobs within a minute of them being posted, scores them against your niche,
and has a proposal already written by the time you open your phone.**

You read the draft, change a line, and send it yourself. It never clicks Apply, never logs in as
you, and never submits anything. Being first with a proposal that actually sounds human is the
whole edge.

[![Node](https://img.shields.io/badge/Node-18%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Chrome Extension](https://img.shields.io/badge/Chrome-Extension%20MV3-4285F4?logo=googlechrome&logoColor=white)](#step-5--load-the-extension)
[![Developed by Tanzeel](https://img.shields.io/badge/Developed%20by-Tanzeel-6C3EF5)](https://github.com/tanzeeldevAi)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

</div>

---

## What is this?

On Upwork, the proposals sent in the first few minutes get read. The ones sent three hours later
mostly don't. But you can't sit refreshing a search page all day.

Upwork Radar does the refreshing. It's two small pieces:

- a **Chrome extension** that watches your own Upwork searches in a minimized window
- a **tiny local server** that scores each new job, drafts a proposal, and pings your phone

A job gets posted. Within about a minute you get a notification on your phone that says
*"Score 88: Redesign local plumber website"* — and when you open the side panel, the proposal is
already written, in your voice, referencing that specific job.

```
Your logged-in Upwork  ──►  Extension  ──►  Local server  ──►  Claude  ──►  draft
                                                │
                                                └──►  phone alert (ntfy)
```

> **You are always the one who sends it.** The tool stops at "here's a draft". That is a design
> decision, not a missing feature — see [Staying safe](#staying-safe) below.

---

## What it does

| | |
|---|---|
| ⏱️ **Catches jobs fast** | Polls your searches about every 60 seconds, so you see jobs minutes old |
| 🎯 **Scores against your niche** | Strong keywords, nice-to-haves and red flags, all in one config file |
| 💰 **Filters junk budgets** | Fixed-price jobs under your floor lose points automatically |
| ✍️ **Drafts a real proposal** | 110–160 words, specific to that job, using your real results — no hype, no "Dear Sir" |
| 📱 **Alerts your phone** | Free push through [ntfy](https://ntfy.sh) — no account, no app store subscription |
| 🖥️ **Desktop notification too** | So you catch it whichever screen you're looking at |
| 📋 **One-click copy** | Read the draft in the side panel, tweak it, copy, paste, send |
| 🚫 **Never auto-applies** | No headless browser, no stored password, no automated submit |

---

## Staying safe

This is the part most "Upwork bots" get wrong, so it's worth being explicit. Upwork bans accounts
for automation. This tool is built to not be that:

- It reads **only the search pages you are already logged into** in your own Chrome. There is no
  second login, no headless browser, and it never touches your password.
- It polls at **human speed** (~60s, with random jitter) in a minimized window.
- It **never clicks Apply** and never submits a proposal. Drafting and sending stay in your hands.
- It talks only to a server on **your own machine** (`localhost`) and to ntfy.sh for the push.

Nothing here bypasses Upwork or scrapes anyone else's data. It is a personal assistant sitting on
top of your own session. You are still responsible for what you send.

---

## Requirements

Before you start, make sure you have:

- **Google Chrome** (or any Chromium browser — Edge, Brave)
- **[Node.js 18 or newer](https://nodejs.org)** — the local server needs it
- **An Upwork account** you are logged into in that browser
- **A Claude subscription** (Claude Pro/Max) with the
  [Claude Code CLI](https://docs.claude.com/en/docs/claude-code) installed and signed in

> Drafting runs through `claude -p` on your **existing subscription**, so there is no API key and
> no per-proposal bill. If you'd rather use an API key, swap the `spawn` call in `server/draft.js`.

---

## Install — step by step

It takes about **10 minutes**. You do not need to write any code.

### Step 1 — Download

```bash
git clone https://github.com/tanzeeldevAi/upwork-ai-proposal-bot.git
```

No git? Click the green **Code** button above → **Download ZIP** → unzip it somewhere like
`D:\upwork-radar`.

### Step 2 — Fill in your proof pack

**This is the most important step.** It's what makes drafts sound like you instead of like every
other AI proposal in the client's inbox.

Copy the example, then open your copy and replace every `<placeholder>` with real facts — your
services, real results you can prove, your tools, your process, your rates:

```bash
cd server
copy proof-pack.example.md proof-pack.md      # Windows
cp   proof-pack.example.md proof-pack.md      # macOS / Linux
```

Write facts a client could check on a call. No hype. Your real file is gitignored, so it never
leaves your machine.

### Step 3 — Set up phone alerts

[ntfy](https://ntfy.sh) is free push notifications with no account needed.

1. Install the **ntfy** app on your phone (Android / iOS)
2. Make up a **unique, hard-to-guess topic name** — for example `upwork-radar-k9x4m2p`
3. In the app tap **+** and subscribe to that exact topic
4. Copy the config file and put your topic in it:

   ```bash
   cd server
   copy config.example.json config.json      # Windows
   cp   config.example.json config.json      # macOS / Linux
   ```

   Then open `config.json` and change:
   ```json
   "topic": "CHANGE-ME-to-something-random-abc123"
   ```
   to your topic.

   > ⚠️ **Anyone who knows your topic name can read your alerts.** ntfy topics have no password —
   > the name *is* the secret. Make it long and random, and don't post it anywhere. `config.json`
   > is gitignored for this reason.

### Step 4 — Start the server

```bash
cd server
node server.js
```

You should see `Upwork Radar helper running on http://localhost:3000`.

Leave this terminal **open** while you work. Closing it stops the scoring and drafting.

### Step 5 — Load the extension

1. In Chrome go to `chrome://extensions`
2. Turn on **Developer mode** (top-right toggle)
3. Click **Load unpacked** and select the **`extension/`** folder from this project
4. Pin the extension, then click its icon to open the side panel

### Step 6 — Start watching

In the side panel, click **Start watching**.

It opens your search feeds in a minimized window and refreshes them every ~60 seconds. When a job
scores above your threshold you get a desktop notification, a phone alert, and the job plus its
draft proposal appear in the side panel.

**That's it — you're running.** 🎉

---

## Daily use

1. Start the server (`node server.js`) and click **Start watching**
2. Get an alert on your phone
3. Open the side panel, read the draft, change the line that isn't quite right
4. Click **Copy**, open the job on Upwork, paste, send

The whole loop is about 90 seconds, which is what lets you be early without living in the browser.

---

## Tuning

Everything is in `server/config.json`. It's re-read on every job, so you don't need to restart the
server after changing it.

| Setting | What it does |
|---|---|
| `threshold` | Minimum score before you get alerted. Start at `70` — raise it if you're getting noise, lower it if it's too quiet |
| `minBudgetFixed` | Fixed-price jobs below this lose points |
| `maxAgeMinutes` | Set to `5` to only alert on jobs under 5 minutes old. `0` means no age limit |
| `scoring.strongKeywords` | Your core niche. A hit here is worth a lot of points |
| `scoring.niceKeywords` | Adjacent skills — worth some points |
| `scoring.redFlags` | Instant point loss: "lowest bid", "revenue share", "unpaid", and so on |

The searches themselves and the poll interval are edited in the side panel under **Settings**.

---

## Troubleshooting

<details>
<summary><b>No jobs are being detected at all</b></summary>

Three things to check, in order:

1. Is the server running? The side panel needs `http://localhost:3000` to be up.
2. Are you actually logged into Upwork in that Chrome profile? Open one of your search URLs
   manually and confirm you see jobs.
3. Upwork occasionally changes its page markup. If it broke after working before, the selectors in
   `extension/content.js` (`scrapeJobs`) need a small update — open an issue and paste what you see.
</details>

<details>
<summary><b>Jobs are found but I get no phone alert</b></summary>

Your ntfy topic is still `CHANGE-ME-...`, or `config.json` doesn't exist yet. The server skips the
push on purpose when it sees the placeholder, so it can't spam a topic somebody else owns. Do
Step 3.
</details>

<details>
<summary><b>The drafts are generic and don't sound like me</b></summary>

`server/proof-pack.md` is missing or still full of placeholders. The server prints a warning about
this on the first draft. Do Step 2 properly — it is the whole difference.
</details>

<details>
<summary><b>"claude: command not found" in the server log</b></summary>

The Claude Code CLI isn't installed or isn't on your PATH. Run `claude` in a terminal first and
confirm you're signed in. Drafting is the only thing that needs it — scoring and alerts still work
without it.
</details>

<details>
<summary><b>I keep seeing jobs that are "30 min ago"</b></summary>

The tool finds jobs within about a minute of posting, but it can't create jobs nobody posted. If
your niche is quiet, widen it — add more search URLs in **Settings**. Volume is highest during US
business hours.
</details>

<details>
<summary><b>Too many alerts / too few</b></summary>

Raise or lower `threshold` in `server/config.json`. Also check your `strongKeywords` actually match
how clients phrase your niche — clients write "need a website for my plumbing company", not
"local business web development".
</details>

---

## How it works

- **`extension/content.js`** runs on Upwork search pages and reads the job cards that are already
  rendered on screen. No network interception, no private API.
- **`extension/background.js`** manages the minimized watch window, the poll timer, and
  de-duplication so you're not alerted twice for the same job.
- **`server/score.js`** scores each job: keyword hits, budget, freshness, red flags.
- **`server/draft.js`** builds a prompt from your proof pack plus the job text and runs it through
  the Claude CLI. Calls are serialized so the CLI is never hammered.
- **`server/server.js`** ties it together and pushes to ntfy.

No database, no build step, no dependencies in the server beyond Node itself.

---

## Contributing

Issues and pull requests are welcome — especially resilient Upwork selectors, support for other
freelance platforms, and alternative drafting backends.

## License

[MIT](LICENSE) — free to use, change and share. If it helps you, a ⭐ on the repo is appreciated.

---

<div align="center">

**Built by [@tanzeeldevAi](https://github.com/tanzeeldevAi)**

*upwork bot · upwork automation · upwork proposal generator · freelance job alerts · AI proposal writer
job scraper · chrome extension · manifest v3 · Claude AI · ntfy push notifications · Node.js
freelancing tools · cover letter generator · lead alerts · upwork scanner*

</div>
