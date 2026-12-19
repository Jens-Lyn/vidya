const fs = require("fs");
const path = require("path");
const { loadGameBank, validateGameBank, displayFor, POINT_VALUES } = require("./game-bank");
const { auditCategory, modeAudit } = require("./audit-scoring");
const { displayBare, letterLength } = require("./scoring");
const core = require("./game-core");
const { reviewSourceConflicts, collectSourceDisplays, hasAttestedDisplay } = require("./source-conflicts");

function crossCategoryAudit(bank) {
  const groups = new Map();
  const categoryStats = Object.fromEntries(bank.categories.map((category) => [category.slug, { sharedKeys: 0, scoreConflictKeys: 0 }]));
  for (const category of bank.categories) {
    for (const [key, points] of Object.entries(category.parsed.answers)) {
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ slug: category.slug, points, display: displayFor(category.prompt, key) });
    }
  }
  const shared = [];
  const conflicts = [];
  for (const [key, entries] of groups) {
    if (entries.length < 2) continue;
    const points = [...new Set(entries.map((entry) => entry.points))];
    const group = {
      key,
      categories: entries.map((entry) => entry.slug),
      pointsByCategory: Object.fromEntries(entries.map((entry) => [entry.slug, entry.points])),
      display: entries[0].display,
    };
    shared.push(group);
    for (const entry of entries) categoryStats[entry.slug].sharedKeys += 1;
    if (points.length > 1) {
      conflicts.push(group);
      for (const entry of entries) categoryStats[entry.slug].scoreConflictKeys += 1;
    }
  }
  const bySize = (a, b) => b.categories.length - a.categories.length || a.key.localeCompare(b.key);
  shared.sort(bySize);
  conflicts.sort(bySize);
  return {
    summary: {
      uniqueKeys: groups.size,
      sharedKeys: shared.length,
      scoreConflictKeys: conflicts.length,
      maxCategoriesForOneKey: shared.length ? shared[0].categories.length : 0,
    },
    categoryStats,
    largestGroups: shared.slice(0, 50),
    scoreConflicts: conflicts.slice(0, 100),
    samplesTruncated: shared.length > 50 || conflicts.length > 100,
  };
}

function contentAudit(bank, scoringCategories) {
  const counts = {};
  const findings = [];
  const sourceDisplays = collectSourceDisplays(bank.root);
  const add = (code, slug, key, message, details) => {
    counts[code] = (counts[code] || 0) + 1;
    if (findings.length < 500) findings.push({ code, slug, ...(key === undefined ? {} : { key }), message, ...(details === undefined ? {} : { details }) });
  };
  for (const category of bank.categories) {
    const { slug, prompt, parsed } = category;
    for (const [key, points] of Object.entries(parsed.answers)) {
      const display = displayFor(prompt, key);
      const length = letterLength(displayBare(key, display));
      if (/https?:\/\/|www\./i.test(key)) add("unsafe-content", slug, key, "Answer contains a URL");
      if (/\(begriffsklärung\)|\(diskambiguierung\)|^liste\s|^kategorie:/i.test(key)) add("disambiguation-content", slug, key, "Answer resembles a list or disambiguation page");
      if (length <= 1) add("too-short", slug, key, "Answer contains at most one letter");
      if (length > 80) add("exceptionally-long", slug, key, "Answer exceeds 80 letters and needs a gameplay review", { letters: length, points });
      if (key.includes(",")) add("list-row", slug, key, "Answer contains a comma-separated list row");
      const storedDisplay = prompt.show && typeof prompt.show[key] === "string";
      const derivedDisplay = !storedDisplay && !hasAttestedDisplay(sourceDisplays, key, display);
      if (derivedDisplay && /aä|äa|oö|öo|uü|üü/i.test(display)) add("umlaut-boundary", slug, key, "Reconstructed display has an umlaut at a possible morpheme boundary; verify the attested spelling: " + display);
      if (slug === "verbpraep" && /(^|\s)sie(\s|$)/i.test(display)) add("formal-pronoun", slug, key, "Verb-preposition entry contains the formal pronoun Sie");
      if (slug === "dativplural" && key.startsWith("die ")) add("legacy-dativ-article", slug, key, "Legacy dative plural uses die instead of den");
    }
    const scoring = scoringCategories[slug];
    const count = Object.keys(parsed.answers).length;
    if (count < core.PROMPTS_PER_DAY) add("small-category", slug, undefined, "Category has fewer answers than prompts per daily round", { count });
    if (scoring && scoring.unknownPercent >= 90) add("frequency-coverage", slug, undefined, "At least 90% of answers have no direct corpus frequency", { unknownPercent: scoring.unknownPercent });
    if (scoring && count > 0 && scoring.tiers[100] / count >= 0.2) add("gem-tier-heavy", slug, undefined, "At least 20% of answers occupy the 100-point tier", { percent: Number((100 * scoring.tiers[100] / count).toFixed(2)) });
    if (scoring && Object.values(scoring.tiers).filter((value) => value > 0).length === 1) add("single-tier", slug, undefined, "Every answer occupies one point tier");
    if (scoring && (scoring.frequentHigh || scoring.commonMismatch || scoring.filterViolationCount)) add("scoring-review", slug, undefined, "Existing scoring audit found review candidates", { frequentHigh: scoring.frequentHigh, commonMismatch: scoring.commonMismatch, filterViolations: scoring.filterViolationCount });
  }
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  return { total, counts, findings, samplesTruncated: total > findings.length };
}

function auditGameBank(options) {
  const opts = options || {};
  const root = opts.root || __dirname;
  const now = opts.now || new Date().toISOString();
  const validation = validateGameBank(root);
  const bank = loadGameBank(root);
  const scoringCategories = {};
  for (const category of bank.categories) {
    if (root === __dirname) {
      scoringCategories[category.slug] = auditCategory(category.slug, core.CRUISE_CURVE);
    } else {
      const tiers = Object.fromEntries(POINT_VALUES.map((points) => [points, 0]));
      let diveTotal = 0;
      let cruiseTotal = 0;
      for (const points of Object.values(category.parsed.answers)) {
        if (tiers[points] !== undefined) tiers[points] += 1;
        diveTotal += points;
        cruiseTotal += core.cruisePoints(points);
      }
      const count = Object.keys(category.parsed.answers).length;
      scoringCategories[category.slug] = {
        count,
        tiers,
        unknownFrequency: 0,
        unknownPercent: 0,
        frequentHigh: 0,
        commonMismatch: 0,
        filterViolationCount: 0,
        invalidPoints: 0,
        compressedMismatch: 0,
        diveAverage: count ? Number((diveTotal / count).toFixed(2)) : 0,
        cruiseAverage: count ? Number((cruiseTotal / count).toFixed(2)) : 0,
        frequentExamples: [],
        commonExamples: [],
        filterExamples: [],
      };
    }
  }
  const crossCategory = crossCategoryAudit(bank);
  const contentReview = contentAudit(bank, scoringCategories);
  const sourceConflicts = reviewSourceConflicts(root);
  const categories = bank.categories.map((category) => {
    const scoring = scoringCategories[category.slug];
    return {
      slug: category.slug,
      text: category.prompt.text,
      count: scoring.count,
      aliases: category.parsed.aliasEntries.length,
      tiers: scoring.tiers,
      unknownFrequency: scoring.unknownFrequency,
      unknownPercent: scoring.unknownPercent,
      frequentHigh: scoring.frequentHigh,
      commonMismatch: scoring.commonMismatch,
      filterViolations: scoring.filterViolationCount,
      diveAverage: scoring.diveAverage,
      cruiseAverage: scoring.cruiseAverage,
      sharedKeys: crossCategory.categoryStats[category.slug].sharedKeys,
      scoreConflictKeys: crossCategory.categoryStats[category.slug].scoreConflictKeys,
    };
  });
  const tierTotals = Object.fromEntries(POINT_VALUES.map((points) => [points, categories.reduce((sum, category) => sum + category.tiers[points], 0)]));
  const answerCount = categories.reduce((sum, category) => sum + category.count, 0);
  const unknownCount = categories.reduce((sum, category) => sum + category.unknownFrequency, 0);
  return {
    schema: 1,
    generatedAt: now,
    dataChangesApplied: false,
    summary: {
      categories: categories.length,
      answers: answerCount,
      aliases: categories.reduce((sum, category) => sum + category.aliases, 0),
      tiers: tierTotals,
      unknownFrequency: unknownCount,
      unknownPercent: answerCount ? Number((100 * unknownCount / answerCount).toFixed(2)) : 0,
      validationErrors: validation.errors.length,
      validationWarnings: validation.warnings.length,
      contentReviewFindings: contentReview.total,
      sourceConflicts: sourceConflicts.length,
      quarantinedSourceConflicts: sourceConflicts.filter((conflict) => conflict.quarantined).length,
      uniqueKeysAcrossCategories: crossCategory.summary.uniqueKeys,
      sharedKeysAcrossCategories: crossCategory.summary.sharedKeys,
      scoreConflictKeysAcrossCategories: crossCategory.summary.scoreConflictKeys,
    },
    validation: {
      ok: validation.ok,
      errors: validation.errors.length,
      warnings: validation.warnings.length,
      issues: validation.issues.slice(0, 1000),
      samplesTruncated: validation.issues.length > 1000,
    },
    categories,
    crossCategory: {
      summary: crossCategory.summary,
      largestGroups: crossCategory.largestGroups,
      scoreConflicts: crossCategory.scoreConflicts,
      samplesTruncated: crossCategory.samplesTruncated,
    },
    sourceConflicts,
    contentReview,
    modes: root === __dirname ? modeAudit(bank.manifest) : { cruiseCurve: { ...core.CRUISE_CURVE }, beginnerSlugs: [...core.SCHNUPPER_SLUGS] },
    notes: [
      "Cross-category overlap is expected because master-word categories intentionally reuse answers.",
      "Score conflicts across categories are review candidates, not automatic duplicates or errors.",
      "Corpus coverage and linguistic findings require human review; this audit applies no content decisions.",
      "Existing people entries are legacy content and are not re-approved by this audit.",
    ],
  };
}

function markdownReport(report) {
  const lines = [
    "# DeutschDive game-bank audit",
    "",
    "Generated: " + report.generatedAt,
    "",
    "## Scope and result",
    "",
    "Every generated answer, alias, compound, display form, manifest row, and category rule was scanned. This audit applied no content decisions.",
    "",
    "- Categories: **" + report.summary.categories + "**",
    "- Canonical answers: **" + report.summary.answers + "**",
    "- Aliases: **" + report.summary.aliases + "**",
    "- Structural validation: **" + report.validation.errors + " errors**, **" + report.validation.warnings + " warnings**",
    "- Unique answer keys across categories: **" + report.summary.uniqueKeysAcrossCategories + "**",
    "- Keys shared by multiple categories: **" + report.summary.sharedKeysAcrossCategories + "**",
    "- Shared keys with category-specific scores: **" + report.summary.scoreConflictKeysAcrossCategories + "**",
    "- Answers without direct corpus frequency: **" + report.summary.unknownFrequency + " (" + report.summary.unknownPercent + "%)**",
    "- Linguistic/content review findings: **" + report.summary.contentReviewFindings + "**",
    "- Source spelling conflicts: **" + report.summary.sourceConflicts + "** (" + report.summary.quarantinedSourceConflicts + " quarantined)",
    "",
    "## Categories",
    "",
    "| Category | Answers | Unknown freq. | Dive avg. | Cruise avg. | Shared keys | Score conflicts |",
    "|---|---:|---:|---:|---:|---:|---:|",
  ];
  for (const category of report.categories) {
    lines.push("| " + category.slug + " | " + category.count + " | " + category.unknownPercent + "% | " + category.diveAverage + " | " + category.cruiseAverage + " | " + category.sharedKeys + " | " + category.scoreConflictKeys + " |");
  }
  lines.push("", "## Tier distribution", "", "| Points | Answers |", "|---:|---:|");
  for (const points of POINT_VALUES) lines.push("| " + points + " | " + report.summary.tiers[points] + " |");
  lines.push("", "## Largest cross-category groups", "", "These overlaps are expected for master-word categories; they are not automatic duplicates.", "");
  for (const group of report.crossCategory.largestGroups.slice(0, 20)) {
    lines.push("- `" + group.key + "`: " + group.categories.join(", ") + " — " + JSON.stringify(group.pointsByCategory));
  }
  lines.push("", "## Category-specific score conflicts", "", "These require review only when the same answer should have one cross-category rarity meaning.", "");
  for (const group of report.crossCategory.scoreConflicts.slice(0, 20)) {
    lines.push("- `" + group.key + "`: " + JSON.stringify(group.pointsByCategory));
  }
  lines.push("", "## Source spelling conflicts", "", "Conflicting source spellings are excluded across all categories until reviewed; the CI validator rejects any new unquarantined collision.", "");
  for (const conflict of report.sourceConflicts) {
    lines.push("- `" + conflict.key + "` [" + conflict.file + "]: " + conflict.variants.join(" / ") + " — " + (conflict.quarantined ? "quarantined" : "UNREVIEWED"));
  }
  lines.push("", "## Content review findings", "", "| Check | Findings |", "|---|---:|");
  for (const [code, count] of Object.entries(report.contentReview.counts).sort()) lines.push("| " + code + " | " + count + " |");
  lines.push("", "### Samples", "");
  for (const finding of report.contentReview.findings.slice(0, 50)) {
    lines.push("- **" + finding.code + "** [" + finding.slug + "]" + (finding.key ? " `" + finding.key + "`" : "") + ": " + finding.message);
  }
  if (report.validation.issues.length) {
    lines.push("", "## Structural issues", "");
    for (const issue of report.validation.issues.slice(0, 100)) lines.push("- **" + issue.severity + " " + issue.code + "** [" + (issue.slug || "global") + "]" + (issue.key ? " `" + issue.key + "`" : "") + ": " + issue.message);
  }
  lines.push("", "## Review boundaries", "", ...report.notes.map((note) => "- " + note), "");
  return lines.join("\n");
}

function outputPath(root, value) {
  const resolved = path.resolve(root, value);
  const protectedDirs = [path.join(root, "data") + path.sep, path.join(root, "src") + path.sep];
  if (protectedDirs.some((dir) => resolved.startsWith(dir))) throw new Error("Report output cannot be inside data/ or src/: " + value);
  return resolved;
}

function main(args) {
  let jsonFile = null;
  let markdownFile = null;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--json") jsonFile = args[++index];
    else if (args[index] === "--markdown") markdownFile = args[++index];
    else throw new Error("Unknown argument: " + args[index]);
  }
  const report = auditGameBank();
  if (jsonFile) {
    const output = outputPath(__dirname, jsonFile);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  }
  const markdown = markdownReport(report);
  if (markdownFile) {
    const output = outputPath(__dirname, markdownFile);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, markdown);
  }
  if (!jsonFile && !markdownFile) console.log(markdown);
  else console.log("Audit complete: " + report.summary.answers + " answers, " + report.validation.errors + " errors, " + report.summary.contentReviewFindings + " review findings");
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

module.exports = { auditGameBank, crossCategoryAudit, contentAudit, markdownReport, outputPath, main };
