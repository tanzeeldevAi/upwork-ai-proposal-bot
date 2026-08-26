// Upwork Radar - local helper server (no dependencies, Node 18+).
// Run: node server.js
// The Chrome extension POSTs new jobs here; we score them, draft a proposal
// for good fits via Claude, and push a mobile alert through ntfy.sh.

const http = require("http");
const fs = require("fs");
const path = require("path");
const { score } = require("./score");
const { draft } = require("./draft");

const CONFIG_PATH = path.join(__dirname, "config.json");
const CONFIG_EXAMPLE_PATH = path.join(__dirname, "config.example.json");

// First run: nobody has copied config.example.json yet. Fall back to it so the
// server starts and can be tested, and say clearly what is missing. Phone
// alerts stay off until a real topic is set (pushMobile skips "CHANGE-ME").
let warnedAboutExample = false;
function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) {
    if (!warnedAboutExample) {
      warnedAboutExample = true;
      console.warn(
        "\n  config.json not found - using config.example.json for now." +
          "\n  Copy it to config.json and set your own ntfy topic to get phone alerts:" +
          "\n     cd server && copy config.example.json config.json      (Windows)" +
          "\n     cd server && cp   config.example.json config.json      (macOS/Linux)\n"
      );
    }
    return JSON.parse(fs.readFileSync(CONFIG_EXAMPLE_PATH, "utf8"));
  }
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
}

async function pushMobile(job, scored, config) {
  const n = config.ntfy;
  if (!n || !n.enabled || /CHANGE-ME/.test(n.topic)) return;
  try {
    const body =
      (scored.budget ? scored.budget + " · " : "") +
      (job.minutesAgo != null ? job.minutesAgo + "m ago\n" : "\n") +
      (scored.draft ? scored.draft.slice(0, 240) : scored.reasons.join(" · "));
    // HTTP headers must be ASCII - strip emojis/special chars from the title.
    const title = `Score ${scored.score}: ${job.title}`
      .replace(/[^\x20-\x7E]/g, "")
      .slice(0, 120);
    await fetch(`${n.server}/${n.topic}`, {
      method: "POST",
      headers: {
        Title: title,
        Priority: scored.score >= 85 ? "high" : "default",
        Click: job.url,
        Tags: "briefcase",
      },
      body,
    });
  } catch (e) {
    console.error("ntfy push failed:", e.message);
  }
}

function send(res, code, obj) {
  res.writeHead(code, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  });
  res.end(JSON.stringify(obj));
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});

  if (req.method === "GET" && req.url === "/health") {
    return send(res, 200, { ok: true, time: Date.now() });
  }

  if (req.method === "POST" && req.url === "/score") {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", async () => {
      let config;
      try {
        config = loadConfig();
      } catch (e) {
        return send(res, 500, { error: "bad config.json: " + e.message });
      }
      let job;
      try {
        job = JSON.parse(raw);
      } catch (e) {
        return send(res, 400, { error: "bad job json" });
      }

      const scored = score(job, config);
      if (scored.pass) {
        scored.draft = await draft(job, config);
        await pushMobile(job, scored, config);
        console.log(`PASS  ${scored.score}  ${job.title}`);
      } else {
        scored.draft = "";
        console.log(`skip  ${scored.score}  ${job.title}`);
      }
      send(res, 200, scored);
    });
    return;
  }

  send(res, 404, { error: "not found" });
});

const PORT = 3000;
server.listen(PORT, () => {
  let cfg = {};
  try {
    cfg = loadConfig();
  } catch (e) {
    console.error("WARNING: config.json failed to load:", e.message);
  }
  console.log(`Upwork Radar helper running on http://localhost:${PORT}`);
  console.log(`  threshold: ${cfg.threshold}  |  claude: ${cfg.claude && cfg.claude.enabled ? "on" : "off"}  |  ntfy: ${cfg.ntfy && cfg.ntfy.enabled && !/CHANGE-ME/.test(cfg.ntfy.topic) ? cfg.ntfy.topic : "NOT SET"}`);
  if (cfg.ntfy && /CHANGE-ME/.test(cfg.ntfy.topic))
    console.log("  -> Set a unique ntfy topic in config.json for phone alerts.");
});
