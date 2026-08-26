// Upwork Radar - content script.
// Runs ONLY on your Upwork search pages (pages you are already logged into).
// It reads the visible job cards, sends new ones to the background worker,
// then schedules a gentle self-reload so the feed stays fresh.
// It NEVER clicks Apply or submits anything.

(function () {
  const DEFAULT_POLL = 60; // seconds

  function parseMinutesAgo(text) {
    const m = text.match(/(\d+)\s+(second|minute|hour|day|month)s?\s+ago/i);
    if (m) {
      const n = parseInt(m[1], 10);
      const unit = m[2].toLowerCase();
      const mult = { second: 0, minute: 1, hour: 60, day: 1440, month: 43200 }[unit] || 0;
      return { minutes: n * mult, raw: m[0] };
    }
    if (/just now|less than a minute|seconds ago|a minute ago/i.test(text)) {
      return { minutes: 0, raw: "just now" };
    }
    return { minutes: null, raw: "" };
  }

  function scrapeJobs() {
    let tiles = [
      ...document.querySelectorAll(
        'article[data-test="job-tile"], article.job-tile, [data-test="JobTile"], section[data-test="JobsList"] article'
      ),
    ];
    if (!tiles.length) {
      tiles = [...document.querySelectorAll("article")].filter((a) =>
        a.querySelector('a[href*="/jobs/"]')
      );
    }
    const jobs = [];
    const seenInPass = new Set();
    for (const t of tiles) {
      const link = t.querySelector('a[href*="/jobs/"]');
      if (!link) continue;
      const href = link.href.split("?")[0];
      const idMatch = href.match(/~([0-9a-zA-Z]+)/);
      const jobId = idMatch ? idMatch[1] : href;
      if (seenInPass.has(jobId)) continue;
      seenInPass.add(jobId);

      const text = (t.innerText || "").replace(/ /g, " ").trim();
      const title =
        (link.innerText || "").trim() || (text.split("\n")[0] || "").trim();
      const posted = parseMinutesAgo(text);

      jobs.push({
        jobId,
        url: href,
        title: title.slice(0, 200),
        text: text.slice(0, 4000),
        minutesAgo: posted.minutes,
        postedRaw: posted.raw,
        search: location.href,
      });
    }
    return jobs;
  }

  // True only while this content script's extension context is still valid.
  // After you reload/update the extension, old tabs' contexts are invalidated;
  // we bail quietly instead of throwing "Extension context invalidated".
  function alive() {
    try {
      return !!(chrome.runtime && chrome.runtime.id);
    } catch (e) {
      return false;
    }
  }

  // Only send each job once per page load, so one tab can't fire the same
  // job 2-3 times (which double-drafts and double-buzzes your phone).
  const sentThisPage = new Set();
  function send() {
    if (!alive()) return;
    try {
      const jobs = scrapeJobs().filter((j) => !sentThisPage.has(j.jobId));
      for (const j of jobs) sentThisPage.add(j.jobId);
      if (jobs.length) {
        chrome.runtime.sendMessage({ type: "jobs", jobs }).catch(() => {});
      }
    } catch (e) {
      /* page not ready or context gone */
    }
  }

  async function scheduleReload() {
    if (!alive()) return;
    let watching = false,
      pollSeconds = DEFAULT_POLL;
    try {
      ({ watching = false, pollSeconds = DEFAULT_POLL } =
        await chrome.storage.local.get(["watching", "pollSeconds"]));
    } catch (e) {
      return; // context gone
    }
    if (!watching) return;
    const jitter = Math.floor(Math.random() * 20000) - 5000; // -5s..+15s
    const delay = Math.max(30, pollSeconds) * 1000 + jitter;
    setTimeout(async () => {
      if (!alive()) return;
      try {
        const { watching: still } = await chrome.storage.local.get("watching");
        if (still && location.href.includes("/search/jobs")) location.reload();
      } catch (e) {
        /* context gone - stop quietly */
      }
    }, delay);
  }

  // Give the SPA time to render full job cards (budget, payment-verified,
  // proposals) before reading - partial reads cause unstable scores.
  // Each job is still sent only once thanks to sentThisPage.
  setTimeout(send, 7000);
  setTimeout(send, 14000);
  setTimeout(() => {
    send();
    scheduleReload();
  }, 22000);
})();
