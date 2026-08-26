// Fit-scoring: turn a raw job into a 0-100 score with human-readable reasons.
// The whole point is to protect your limited connects - only high scores notify you.

function extract(text) {
  const t = text || "";
  const out = {};

  // Budget: fixed price ($120) or hourly ($15.00-$25.00).
  const hourly = t.match(/\$\s?\d[\d.,]*\s*-\s*\$\s?\d[\d.,]*\s*\/?\s*hr/i) ||
    t.match(/Hourly[^$]*\$\s?\d[\d.,]*/i);
  const fixed = t.match(/\$\s?\d[\d.,]+/);
  if (hourly) out.budget = hourly[0].replace(/\s+/g, " ");
  else if (fixed) out.budget = fixed[0].replace(/\s+/g, "");
  out.isHourly = !!hourly || /hourly/i.test(t);
  const num = out.budget && out.budget.match(/\d[\d.,]*/);
  out.budgetValue = num ? parseFloat(num[0].replace(/,/g, "")) : null;

  // Proposals bucket, e.g. "Proposals: 5 to 10".
  const prop = t.match(/Proposals[:\s]*([\w\s]+?)(?:\n|$)/i);
  if (prop) {
    out.proposals = prop[1].trim().slice(0, 20);
    const range = prop[1].match(/(\d+)\s*(?:to|-)\s*(\d+)/);
    out.proposalsMax = range ? parseInt(range[2], 10) : (prop[1].match(/\d+/) ? parseInt(prop[1].match(/\d+/)[0], 10) : null);
  }

  out.paymentVerified = /payment verified/i.test(t);
  return out;
}

function score(job, config) {
  const text = (job.text || "") + " " + (job.title || "");
  const low = text.toLowerCase();
  const s = config.scoring;
  const info = extract(job.text);
  const reasons = [];
  let score = 40;

  const strong = s.strongKeywords.filter((k) => low.includes(k.toLowerCase()));
  if (strong.length) {
    score += 22;
    reasons.push("matches: " + strong.slice(0, 2).join(", "));
  }
  const nice = s.niceKeywords.filter((k) => low.includes(k.toLowerCase()));
  if (nice.length >= 2) {
    score += 12;
    reasons.push(nice.length + " skill keywords");
  } else if (nice.length === 1) {
    score += 5;
  }

  if (info.paymentVerified) {
    score += 10;
    reasons.push("payment verified");
  } else {
    score -= 6;
    reasons.push("payment NOT verified");
  }

  if (info.isHourly) {
    score += 8;
  } else if (info.budgetValue != null) {
    if (info.budgetValue >= (config.minBudgetFixed || 80)) score += 10;
    else {
      score -= 12;
      reasons.push("low budget " + info.budget);
    }
  }

  if (info.proposalsMax != null) {
    if (info.proposalsMax <= 5) {
      score += 8;
      reasons.push("fresh (" + info.proposals + ")");
    } else if (info.proposalsMax > 20) {
      score -= 12;
      reasons.push("crowded (" + info.proposals + ")");
    }
  }

  if (job.minutesAgo != null) {
    if (job.minutesAgo <= 5) {
      score += 6;
      reasons.push("just posted");
    } else if (job.minutesAgo <= 15) {
      score += 2;
    }
  }

  const flags = s.redFlags.filter((f) => low.includes(f.toLowerCase()));
  let hardFlag = false;
  if (flags.length) {
    score -= 25 * flags.length;
    hardFlag = true;
    reasons.push("RED FLAG: " + flags.slice(0, 2).join(", "));
  }

  score = Math.max(0, Math.min(100, score));

  const tooOld =
    config.maxAgeMinutes > 0 &&
    job.minutesAgo != null &&
    job.minutesAgo > config.maxAgeMinutes;
  const pass = score >= (config.threshold || 70) && !hardFlag && !tooOld;

  return {
    score,
    reasons,
    pass,
    budget: info.budget || null,
    budgetValue: info.budgetValue,
    proposals: info.proposals || null,
    paymentVerified: info.paymentVerified,
  };
}

module.exports = { score };
