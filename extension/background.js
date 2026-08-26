// Upwork Radar - background service worker.
// Receives scraped jobs, dedupes them, asks the local helper to score + draft,
// stores results for the side panel, and fires a desktop notification on good fits.

const HELPER = "http://localhost:3000";

const DEFAULT_SEARCHES = [
  "https://www.upwork.com/nx/search/jobs/?q=local%20business%20website&sort=recency",
  "https://www.upwork.com/nx/search/jobs/?q=website%20design&sort=recency",
  "https://www.upwork.com/nx/search/jobs/?q=wordpress%20website&sort=recency",
  "https://www.upwork.com/nx/search/jobs/?q=landing%20page&sort=recency",
  "https://www.upwork.com/nx/search/jobs/?q=local%20seo&sort=recency",
  "https://www.upwork.com/nx/search/jobs/?q=google%20business%20profile&sort=recency",
];

const ICON = "icon128.png";

chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get(["searches", "pollSeconds", "watching"]);
  await chrome.storage.local.set({
    searches: cur.searches || DEFAULT_SEARCHES,
    pollSeconds: cur.pollSeconds || 60,
    watching: cur.watching || false,
  });
});

chrome.action.onClicked.addListener((tab) => {
  if (tab && tab.windowId != null) chrome.sidePanel.open({ windowId: tab.windowId });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "jobs") {
    processJobs(msg.jobs || []);
  } else if (msg.type === "start") {
    startWatching().then(() => sendResponse({ ok: true }));
    return true;
  } else if (msg.type === "stop") {
    stopWatching().then(() => sendResponse({ ok: true }));
    return true;
  }
});

// Serialize job processing so simultaneous scrapes from multiple tabs can't
// slip the same job past the dedupe check (which would double-draft it).
let processChain = Promise.resolve();
function processJobs(jobs) {
  processChain = processChain.then(() => _processJobs(jobs)).catch(() => {});
  return processChain;
}

async function _processJobs(jobs) {
  const store = await chrome.storage.local.get(["seen", "results"]);
  const seen = store.seen || {};
  let results = store.results || [];
  let changed = false;

  for (const job of jobs) {
    if (seen[job.jobId]) continue;
    seen[job.jobId] = Date.now();
    changed = true;

    let scored = { ...job, score: 0, reasons: ["helper offline"], draft: "", pass: false };
    try {
      const r = await fetch(HELPER + "/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(job),
      });
      if (r.ok) scored = { ...job, ...(await r.json()) };
    } catch (e) {
      /* helper not running - keep the offline placeholder */
    }

    scored.ts = Date.now();
    results.unshift(scored);
    if (scored.pass) notify(scored);
  }

  if (changed) {
    results = results.slice(0, 150);
    const cutoff = Date.now() - 2 * 86400000;
    for (const k in seen) if (seen[k] < cutoff) delete seen[k];
    await chrome.storage.local.set({ seen, results });
  }
}

function notify(job) {
  const meta = [];
  if (job.budget) meta.push(job.budget);
  if (job.minutesAgo != null) meta.push(job.minutesAgo + "m ago");
  if (job.reasons && job.reasons.length) meta.push(job.reasons.slice(0, 2).join(" · "));
  chrome.notifications.create("ur-" + job.jobId, {
    type: "basic",
    iconUrl: ICON,
    title: ("Score " + job.score + " | " + job.title).slice(0, 110),
    message: meta.join("  ·  ").slice(0, 200) || "New matching job",
    contextMessage: "Upwork Radar - click to open the job",
    priority: 2,
    requireInteraction: true,
    buttons: [{ title: "Open job" }],
  });
}

async function openJobFromNotif(id) {
  const jobId = id.replace(/^ur-/, "");
  const { results = [] } = await chrome.storage.local.get("results");
  const job = results.find((r) => r.jobId === jobId);
  if (job) chrome.tabs.create({ url: job.url });
  chrome.notifications.clear(id);
}

chrome.notifications.onClicked.addListener(openJobFromNotif);
chrome.notifications.onButtonClicked.addListener((id) => openJobFromNotif(id));

async function startWatching() {
  // Close any existing watcher window first, so repeated Start clicks never
  // leave orphan windows all scraping the same feeds (the duplicate-buzz bug).
  const prev = await chrome.storage.local.get("watcherWindow");
  if (prev.watcherWindow != null) {
    try {
      await chrome.windows.remove(prev.watcherWindow);
    } catch (e) {
      /* already gone */
    }
  }
  const { searches = DEFAULT_SEARCHES } = await chrome.storage.local.get("searches");
  await chrome.storage.local.set({ watching: true });
  const win = await chrome.windows.create({
    url: searches[0],
    focused: false,
    state: "minimized",
  });
  const tabIds = win.tabs ? [win.tabs[0].id] : [];
  for (let i = 1; i < searches.length; i++) {
    const tab = await chrome.tabs.create({ windowId: win.id, url: searches[i], active: false });
    tabIds.push(tab.id);
  }
  await chrome.storage.local.set({ watcherWindow: win.id, watcherTabs: tabIds });
}

async function stopWatching() {
  await chrome.storage.local.set({ watching: false });
  const { watcherWindow } = await chrome.storage.local.get("watcherWindow");
  if (watcherWindow != null) {
    try {
      await chrome.windows.remove(watcherWindow);
    } catch (e) {
      /* already closed */
    }
  }
  await chrome.storage.local.set({ watcherWindow: null, watcherTabs: [] });
}
