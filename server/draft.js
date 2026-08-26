// Drafting: build the proposal prompt from your proof pack + the job,
// then run it through Claude Code (`claude -p`) using your Claude Max plan.
// No API key needed. Calls are serialized so we never hammer the CLI.

const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PROOF_PATH = path.join(__dirname, "proof-pack.md");

let warnedAboutProofPack = false;
function readProofPack() {
  try {
    return fs.readFileSync(PROOF_PATH, "utf8");
  } catch (e) {
    // Deliberately NOT falling back to proof-pack.example.md. Drafting from
    // placeholders would produce a proposal full of "<fill in>" that looks
    // ready to send. Better to say plainly that the step was skipped.
    if (!warnedAboutProofPack) {
      warnedAboutProofPack = true;
      console.warn(
        "\n  server/proof-pack.md not found - drafts will be generic." +
          "\n  Copy server/proof-pack.example.md to server/proof-pack.md and fill it in." +
          "\n  This is the single biggest factor in whether the drafts sound like you.\n"
      );
    }
    return "(Proof pack missing - copy server/proof-pack.example.md to server/proof-pack.md and fill it in.)";
  }
}

function buildPrompt(job, proof) {
  return `You are writing an Upwork proposal AS the freelancer described in the PROFILE below.
Output ONLY the proposal text - no preamble, no sign-off block, no notes, no quotes around it.

Hard rules:
- 110 to 160 words. Plain, professional English. Sound like a real person, not a template.
- No "Dear Sir/Madam". No emojis. No em dashes. No hype words (best, expert, guru, passionate, world-class).
- No generic filler like "I will provide high-quality work". Be specific to THIS job.
- Never invent facts, results, or tools not present in the PROFILE.

Write it as 4 short flowing paragraphs in this order (do NOT label them):
1. One sentence that proves you read THIS job, mirroring their specific problem in their own words.
2. Two or three sentences with a concrete approach to solve it, specific to their request and stack.
3. One sharp, specific insight or smart question only an experienced person would raise about this job.
4. One sentence on the first concrete step you would take, then one short low-pressure line inviting a quick chat.

=== PROFILE / PROOF PACK ===
${proof}

=== THE JOB ===
Title: ${job.title}
Posted: ${job.postedRaw || "recently"}
Details:
${job.text}
`;
}

function runClaude(prompt, claudeCfg) {
  return new Promise((resolve) => {
    let out = "";
    let done = false;
    const finish = (val) => {
      if (!done) {
        done = true;
        resolve(val);
      }
    };
    let child;
    try {
      child = spawn(claudeCfg.command || "claude", ["-p"], { shell: true });
    } catch (e) {
      return finish(null);
    }
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch (e) {}
      finish(null);
    }, (claudeCfg.timeoutSeconds || 90) * 1000);

    child.stdout.on("data", (d) => (out += d.toString()));
    child.on("error", () => {
      clearTimeout(timer);
      finish(null);
    });
    child.on("close", () => {
      clearTimeout(timer);
      finish(out.trim() || null);
    });
    try {
      child.stdin.write(prompt);
      child.stdin.end();
    } catch (e) {
      clearTimeout(timer);
      finish(null);
    }
  });
}

// Serialize drafting so concurrent jobs don't spawn many CLI sessions at once.
let queue = Promise.resolve();
function draft(job, config) {
  const run = async () => {
    if (!config.claude || !config.claude.enabled) return "";
    const prompt = buildPrompt(job, readProofPack());
    const text = await runClaude(prompt, config.claude);
    return text || "(Claude draft unavailable - is Claude Code installed and logged in? Run `claude` once in a terminal to check.)";
  };
  const result = queue.then(run, run);
  queue = result.catch(() => {});
  return result;
}

module.exports = { draft };
