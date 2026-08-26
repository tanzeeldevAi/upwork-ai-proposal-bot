// Upwork Radar - side panel UI.

const $ = (id) => document.getElementById(id);

async function init() {
  const { searches = [], pollSeconds = 60, watching = false } =
    await chrome.storage.local.get(["searches", "pollSeconds", "watching"]);
  $("searches").value = searches.join("\n");
  $("pollSeconds").value = pollSeconds;
  setStatus(watching);
  render();
}

function setStatus(watching) {
  const el = $("status");
  el.textContent = watching ? "Watching" : "Stopped";
  el.className = "status " + (watching ? "on" : "off");
}

$("startBtn").onclick = () => chrome.runtime.sendMessage({ type: "start" });
$("stopBtn").onclick = () => chrome.runtime.sendMessage({ type: "stop" });
$("settingsToggle").onclick = () => $("settings").classList.toggle("hidden");
$("onlyPass").onchange = render;

$("saveSettings").onclick = async () => {
  const searches = $("searches").value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const pollSeconds = Math.max(30, parseInt($("pollSeconds").value, 10) || 60);
  await chrome.storage.local.set({ searches, pollSeconds });
  $("settings").classList.add("hidden");
};

chrome.storage.onChanged.addListener((changes) => {
  if (changes.results) render();
  if (changes.watching) setStatus(changes.watching.newValue);
});

function scoreClass(score) {
  if (score >= 70) return "good";
  if (score >= 45) return "mid";
  return "low";
}

function esc(s) {
  return (s || "").replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])
  );
}

async function render() {
  const { results = [] } = await chrome.storage.local.get("results");
  const onlyPass = $("onlyPass").checked;
  const list = onlyPass ? results.filter((r) => r.pass) : results;
  $("count").textContent = list.length + " shown";

  const main = $("jobs");
  if (!list.length) {
    main.innerHTML =
      '<div class="empty">No jobs yet. Click <b>Start watching</b>, keep the helper server running, and matching jobs will appear here.</div>';
    return;
  }

  main.innerHTML = "";
  for (const job of list) {
    const card = document.createElement("div");
    card.className = "card" + (job.pass ? " pass" : "");
    const freshClass = job.minutesAgo != null && job.minutesAgo <= 5 ? "fresh" : "";
    const metaBits = [];
    if (job.budget) metaBits.push(esc(job.budget));
    if (job.minutesAgo != null)
      metaBits.push(`<span class="${freshClass}">${job.minutesAgo}m ago</span>`);
    if (job.proposals != null) metaBits.push(esc(job.proposals) + " proposals");
    if (job.paymentVerified) metaBits.push("✓ payment");

    card.innerHTML = `
      <div class="card-top">
        <div class="score ${scoreClass(job.score)}">${job.score}</div>
        <div class="title"><a href="${esc(job.url)}" target="_blank">${esc(job.title)}</a></div>
      </div>
      <div class="meta">${metaBits.join(" · ")}</div>
      ${job.reasons && job.reasons.length ? `<div class="reasons">${esc(job.reasons.join(" · "))}</div>` : ""}
      ${job.draft ? `<textarea class="draft">${esc(job.draft)}</textarea>` : ""}
      <div class="card-actions">
        ${job.draft ? '<button class="copyBtn primary">Copy</button>' : ""}
        <button class="openBtn">Open job</button>
        <button class="dismissBtn">Dismiss</button>
      </div>`;

    const copyBtn = card.querySelector(".copyBtn");
    if (copyBtn)
      copyBtn.onclick = () => {
        navigator.clipboard.writeText(card.querySelector(".draft").value);
        copyBtn.textContent = "Copied";
        setTimeout(() => (copyBtn.textContent = "Copy"), 1200);
      };
    card.querySelector(".openBtn").onclick = () =>
      chrome.tabs.create({ url: job.url });
    card.querySelector(".dismissBtn").onclick = async () => {
      const { results = [] } = await chrome.storage.local.get("results");
      await chrome.storage.local.set({
        results: results.filter((r) => r.jobId !== job.jobId),
      });
    };
    main.appendChild(card);
  }
}

init();
