const fs = require("fs");
const path = require("path");
const { loadGameBank, validateGameBank } = require("./game-bank");
const core = require("./game-core");

const COMMON_WEIGHTS = Object.freeze({ 10: 12, 15: 8, 30: 4, 60: 2, 85: 1, 100: 0.5 });
const PROFILES = Object.freeze({
  random: Object.freeze({ knowledge: 1, dive: Object.freeze({ 10: 1, 15: 1, 30: 1, 60: 1, 85: 1, 100: 1 }), cruise: Object.freeze({ 10: 1, 15: 1, 30: 1, 60: 1, 85: 1, 100: 1 }) }),
  casual: Object.freeze({ knowledge: 0.65, dive: COMMON_WEIGHTS, cruise: COMMON_WEIGHTS }),
  strategic: Object.freeze({
    knowledge: 0.85,
    dive: Object.freeze({ 10: 0.5, 15: 1, 30: 2, 60: 4, 85: 8, 100: 12 }),
    cruise: COMMON_WEIGHTS,
  }),
  expert: Object.freeze({
    knowledge: 0.95,
    dive: Object.freeze({ 10: 0.25, 15: 0.5, 30: 1, 60: 3, 85: 8, 100: 16 }),
    cruise: Object.freeze({ 10: 16, 15: 12, 30: 6, 60: 3, 85: 1, 100: 0.25 }),
  }),
});

function rounded(value) {
  return Number(value.toFixed(2));
}

function percent(value, total) {
  return total ? rounded(100 * value / total) : 0;
}

function percentile(sorted, fraction) {
  if (!sorted.length) return 0;
  const index = (sorted.length - 1) * fraction;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const value = sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
  return rounded(value);
}

function dateForRound(startDate, roundIndex) {
  const start = new Date(startDate + "T00:00:00.000Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || Number.isNaN(start.getTime()) || start.toISOString().slice(0, 10) !== startDate) throw new Error("Invalid start date: " + startDate);
  start.setUTCDate(start.getUTCDate() + roundIndex);
  return start.toISOString().slice(0, 10);
}

function createWeightedSampler(keys, points, weights) {
  const cumulative = new Float64Array(keys.length);
  let total = 0;
  for (let index = 0; index < keys.length; index++) {
    total += weights[points[index]] || 0;
    cumulative[index] = total;
  }
  if (!(total > 0)) throw new Error("Sampler has no positive answer weights");
  return {
    keys,
    points,
    cumulative,
    total,
    sample(rng) {
      const target = rng() * total;
      let low = 0;
      let high = cumulative.length - 1;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (cumulative[middle] <= target) low = middle + 1;
        else high = middle;
      }
      return low;
    },
  };
}

function emptyCounts() {
  return {};
}

function increment(counts, key, amount) {
  counts[key] = (counts[key] || 0) + (amount === undefined ? 1 : amount);
}

function sortedCounts(counts, total) {
  return Object.fromEntries(Object.entries(counts)
    .sort((a, b) => String(a[0]).localeCompare(String(b[0]), undefined, { numeric: true }))
    .map(([key, value]) => [key, { count: value, percent: percent(value, total) }]));
}

function simulateScenario(context, scenario) {
  const scores = [];
  const progressValues = [];
  const categoryCounts = Object.fromEntries(context.bank.manifest.map((entry) => [entry.slug, 0]));
  const selectedTiers = emptyCounts();
  const awardedTiers = emptyCounts();
  const milestoneCounts = Object.fromEntries(core.MILESTONE_PROGRESS[scenario.gameMode].map((value) => [value, 0]));
  let answers = 0;
  let zeroScoreRounds = 0;
  let perfectScoreRounds = 0;
  let repeatAnswerRounds = 0;
  let scoreTotal = 0;
  let progressTotal = 0;
  let minScore = core.MAX_TOTAL;
  let maxScore = 0;
  const profile = PROFILES[scenario.profile];

  for (let roundIndex = 0; roundIndex < context.rounds; roundIndex++) {
    const scenarioKey = [scenario.schedule, scenario.diveMode, scenario.gameMode, scenario.profile].join(":");
    const rng = core.mulberry32(core.hashString("deutschdive-balance:" + context.seed + ":" + scenarioKey + ":" + roundIndex));
    const selectionKey = [scenario.schedule, scenario.diveMode].join(":");
    const selectionRng = core.mulberry32(core.hashString("deutschdive-balance-selection:" + context.seed + ":" + selectionKey + ":" + roundIndex));
    const dateStr = dateForRound(context.startDate, roundIndex);
    const slugs = scenario.schedule === "daily"
      ? core.pickDailySlugs(context.bank.manifest, dateStr, scenario.diveMode)
      : core.pickPracticeSlugs(context.bank.manifest, selectionRng, scenario.diveMode);
    const seen = new Set();
    let repeated = false;
    let score = 0;
    for (const slug of slugs) {
      const sampler = context.getSampler(slug, scenario.profile, scenario.gameMode);
      const answerIndex = sampler.sample(rng);
      const key = sampler.keys[answerIndex];
      const basePoints = sampler.points[answerIndex];
      const known = rng() <= profile.knowledge;
      const points = known ? (scenario.gameMode === "cruise" ? core.cruisePoints(basePoints) : basePoints) : 0;
      score += points;
      answers += 1;
      increment(categoryCounts, slug);
      increment(selectedTiers, basePoints);
      increment(awardedTiers, known ? points : "miss");
      if (seen.has(key)) repeated = true;
      seen.add(key);
    }
    const progress = core.scoreToProgress(score, scenario.gameMode);
    scores.push(score);
    progressValues.push(progress);
    scoreTotal += score;
    progressTotal += progress;
    minScore = Math.min(minScore, score);
    maxScore = Math.max(maxScore, score);
    if (score === 0) zeroScoreRounds += 1;
    if (score === core.MAX_TOTAL) perfectScoreRounds += 1;
    if (repeated) repeatAnswerRounds += 1;
    for (const milestone of core.MILESTONE_PROGRESS[scenario.gameMode]) {
      if (progress >= milestone) increment(milestoneCounts, milestone);
    }
  }

  scores.sort((a, b) => a - b);
  progressValues.sort((a, b) => a - b);
  const categoryAppearanceRates = Object.fromEntries(Object.entries(categoryCounts).map(([slug, count]) => [slug, percent(count, context.rounds)]));
  const milestoneRates = Object.fromEntries(Object.entries(milestoneCounts).map(([milestone, count]) => [milestone, percent(count, context.rounds)]));
  return {
    ...scenario,
    rounds: context.rounds,
    answers,
    averageScore: rounded(scoreTotal / context.rounds),
    medianScore: percentile(scores, 0.5),
    p10Score: percentile(scores, 0.1),
    p90Score: percentile(scores, 0.9),
    minScore,
    maxScore,
    zeroScoreRounds: percent(zeroScoreRounds, context.rounds),
    perfectScoreRounds: percent(perfectScoreRounds, context.rounds),
    repeatAnswerRounds: percent(repeatAnswerRounds, context.rounds),
    averageProgress: rounded(progressTotal / context.rounds),
    medianProgress: percentile(progressValues, 0.5),
    p90Progress: percentile(progressValues, 0.9),
    progressUnit: scenario.gameMode === "cruise" ? "sm" : "m",
    milestoneRates,
    categoryAppearanceRates,
    selectedTiers: sortedCounts(selectedTiers, answers),
    awardedTiers: sortedCounts(awardedTiers, answers),
    knowledgeAssumption: profile.knowledge,
  };
}

function normalizeList(value, allowed, fallback, label) {
  const list = value === undefined ? fallback : (Array.isArray(value) ? value : String(value).split(","));
  const filtered = [...new Set(list.map((item) => String(item).trim()).filter(Boolean))];
  if (!filtered.length || filtered.some((item) => !allowed.includes(item))) throw new Error("Invalid " + label + ": " + filtered.join(", "));
  return filtered;
}

function simulateBalance(options) {
  const opts = options || {};
  const root = opts.root || __dirname;
  const rounds = opts.rounds === undefined ? 1000 : Number(opts.rounds);
  const seed = opts.seed === undefined ? 424242 : Number(opts.seed);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100000) throw new Error("rounds must be an integer from 1 to 100000");
  if (!Number.isInteger(seed)) throw new Error("seed must be an integer");
  const profiles = normalizeList(opts.profiles, Object.keys(PROFILES), Object.keys(PROFILES), "profiles");
  const gameModes = normalizeList(opts.gameModes, ["dive", "cruise"], ["dive", "cruise"], "game modes");
  const diveModes = normalizeList(opts.diveModes, ["schnupper", "tief"], ["schnupper", "tief"], "dive modes");
  const schedules = normalizeList(opts.schedules, ["daily", "practice"], ["daily", "practice"], "schedules");
  const startDate = opts.startDate || "2026-01-01";
  dateForRound(startDate, 0);
  const validation = validateGameBank(root);
  if (!validation.ok) throw new Error("Game-bank validation failed: " + validation.errors.slice(0, 5).map((issue) => issue.code + " " + (issue.key || issue.slug || "")).join("; "));
  const bank = loadGameBank(root);
  const entries = new Map();
  for (const category of bank.categories) {
    const pairs = Object.entries(category.parsed.answers);
    entries.set(category.slug, { keys: pairs.map((pair) => pair[0]), points: pairs.map((pair) => pair[1]) });
  }
  const samplerCache = new Map();
  const getSampler = (slug, profile, gameMode) => {
    const key = slug + ":" + profile + ":" + gameMode;
    if (!samplerCache.has(key)) {
      const entry = entries.get(slug);
      if (!entry) throw new Error("Missing category: " + slug);
      samplerCache.set(key, createWeightedSampler(entry.keys, entry.points, PROFILES[profile][gameMode]));
    }
    return samplerCache.get(key);
  };
  const context = { bank, rounds, seed, startDate, getSampler };
  const scenarios = [];
  for (const schedule of schedules) {
    for (const diveMode of diveModes) {
      for (const gameMode of gameModes) {
        for (const profile of profiles) {
          scenarios.push(simulateScenario(context, { schedule, diveMode, gameMode, profile }));
        }
      }
    }
  }
  return {
    schema: 1,
    generatedAt: opts.now || new Date().toISOString(),
    seed,
    roundsPerScenario: rounds,
    startDate,
    scenariosRun: scenarios.length,
    totalRounds: scenarios.length * rounds,
    totalAnswers: scenarios.reduce((sum, scenario) => sum + scenario.answers, 0),
    profiles: Object.fromEntries(profiles.map((name) => [name, { knowledge: PROFILES[name].knowledge, diveWeights: PROFILES[name].dive, cruiseWeights: PROFILES[name].cruise }])),
    assumptions: [
      "Weighted answer sampling is a player-model assumption, not measured human behavior or a learning forecast.",
      "The knowledge value is the probability that a sampled answer is produced successfully; other answers score zero.",
      "Daily category draws depend on startDate and the live date seed; the simulation seed controls answer sampling and practice category draws.",
      "Daily and practice category selection, Dive/Cruise scoring, progress, and milestone thresholds use the live game-core module.",
      "Category-specific answer points are preserved; cross-category score differences are not flattened.",
      "Answer timing is not modeled, so the simulator makes no claims about response-time balance.",
    ],
    scenarios,
  };
}

function markdownReport(report) {
  const lines = [
    "# DeutschDive balance simulation",
    "",
    "Generated: " + report.generatedAt,
    "",
    "Seed: **" + report.seed + "** · Rounds per scenario: **" + report.roundsPerScenario + "** · Scenarios: **" + report.scenariosRun + "** · Total rounds: **" + report.totalRounds + "**",
    "",
    "## Model boundaries",
    "",
    ...report.assumptions.map((assumption) => "- " + assumption),
    "",
    "## Scenarios",
    "",
    "| Schedule | Pool | Game | Profile | Avg. score | P10–P90 | Zero-score | Repeat-answer | Avg. progress | First milestone |",
    "|---|---|---|---|---:|---:|---:|---:|---:|---:|",
  ];
  for (const scenario of report.scenarios) {
    const firstMilestone = Object.entries(scenario.milestoneRates)[0];
    lines.push("| " + scenario.schedule + " | " + scenario.diveMode + " | " + scenario.gameMode + " | " + scenario.profile + " | " + scenario.averageScore + " | " + scenario.p10Score + "–" + scenario.p90Score + " | " + scenario.zeroScoreRounds + "% | " + scenario.repeatAnswerRounds + "% | " + scenario.averageProgress + " " + scenario.progressUnit + " | " + (firstMilestone ? firstMilestone[1] + "%" : "—") + " |");
  }
  lines.push("", "## Player models", "", "| Profile | Knowledge assumption | Dive weights | Cruise weights |", "|---|---:|---|---|");
  for (const [name, profile] of Object.entries(report.profiles)) {
    lines.push("| " + name + " | " + profile.knowledge + " | " + JSON.stringify(profile.diveWeights) + " | " + JSON.stringify(profile.cruiseWeights) + " |");
  }
  lines.push("", "## Category exposure", "", "Rates are the percentage of rounds in which the daily or practice selector chose the category. Full rates and tier distributions are in the JSON report.", "");
  for (const scenario of report.scenarios) {
    const sorted = Object.entries(scenario.categoryAppearanceRates).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const highest = sorted.slice(0, 3).map(([slug, rate]) => slug + " " + rate + "%").join(", ");
    const lowest = sorted.slice(-3).reverse().map(([slug, rate]) => slug + " " + rate + "%").join(", ");
    lines.push("- **" + [scenario.schedule, scenario.diveMode, scenario.gameMode, scenario.profile].join(" / ") + "** — highest: " + highest + "; lowest: " + lowest);
  }
  lines.push("", "## Tier distribution", "", "| Schedule | Pool | Game | Profile | Awarded tiers (share of answers) |", "|---|---|---|---|---|");
  for (const scenario of report.scenarios) {
    const tiers = Object.entries(scenario.awardedTiers).map(([tier, value]) => tier + ": " + value.percent + "%").join(", ");
    lines.push("| " + scenario.schedule + " | " + scenario.diveMode + " | " + scenario.gameMode + " | " + scenario.profile + " | " + tiers + " |");
  }
  lines.push("");
  return lines.join("\n");
}

function outputPath(root, value) {
  const resolved = path.resolve(root, value);
  const protectedDirs = [path.join(root, "data") + path.sep, path.join(root, "src") + path.sep];
  if (protectedDirs.some((dir) => resolved.startsWith(dir))) throw new Error("Report output cannot be inside data/ or src/: " + value);
  return resolved;
}

function main(args) {
  const options = {};
  let jsonFile = null;
  let markdownFile = null;
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === "--output") jsonFile = args[++index];
    else if (arg === "--markdown") markdownFile = args[++index];
    else if (arg === "--root") options.root = path.resolve(args[++index]);
    else if (arg === "--rounds") options.rounds = Number(args[++index]);
    else if (arg === "--seed") options.seed = Number(args[++index]);
    else if (arg === "--start-date") options.startDate = args[++index];
    else if (arg === "--profiles") options.profiles = args[++index];
    else if (arg === "--game-modes") options.gameModes = args[++index];
    else if (arg === "--dive-modes") options.diveModes = args[++index];
    else if (arg === "--schedules") options.schedules = args[++index];
    else throw new Error("Unknown argument: " + arg);
  }
  const report = simulateBalance(options);
  if (jsonFile) {
    const output = outputPath(options.root || __dirname, jsonFile);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  }
  const markdown = markdownReport(report);
  if (markdownFile) {
    const output = outputPath(options.root || __dirname, markdownFile);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, markdown);
  }
  if (!jsonFile && !markdownFile) console.log(markdown);
  else console.log("Simulation complete: " + report.totalRounds + " rounds across " + report.scenariosRun + " scenarios");
  return report;
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = {
  PROFILES,
  createWeightedSampler,
  simulateScenario,
  simulateBalance,
  markdownReport,
  outputPath,
  dateForRound,
  percentile,
  main,
};
