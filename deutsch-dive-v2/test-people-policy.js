const assert = require("assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const { peoplePlanConfig } = require("./pipeline-cli");
const {
  evaluatePolicy,
  evidenceFrom,
  planPeopleEntries,
} = require("./people-entry-policy");

const germanEvidence = {
  instanceOf: ["Q5"],
  citizenships: [{ id: "Q183" }],
  birthplaces: [{ id: "Q64", country: { id: "Q183" } }],
};
const nationalityPolicy = { mode: "nationality", licenseReviewRequired: false };

function person(value, id, evidence = germanEvidence, overrides = {}) {
  return {
    value,
    id,
    externalId: id,
    source: "wikidata",
    sourceId: id,
    categories: ["personen"],
    aliases: [],
    metadata: { evidence },
    ...overrides,
  };
}

function claim(id) {
  return { mainsnak: { datavalue: { value: { id } } } };
}

function group(report, name) {
  return report.groups.find((entry) => entry.display === name);
}

const basic = planPeopleEntries([
  person("German Person", "Q1"),
  person("Foreign Person", "Q2", { ...germanEvidence, citizenships: [{ id: "Q30" }], birthplaces: [{ country: { id: "Q30" } }] }),
  person("Unknown Person", "Q3", { ...germanEvidence, citizenships: [] }),
], { policy: nationalityPolicy });
assert.equal(group(basic, "German Person").status, "eligible-for-review");
assert.equal(group(basic, "Foreign Person").status, "excluded");
assert.deepEqual(group(basic, "Foreign Person").reasons, ["nationality-not-german"]);
assert.equal(group(basic, "Unknown Person").status, "review-required");
assert.deepEqual(group(basic, "Unknown Person").reasons, ["citizenship-unknown"]);
assert.equal(basic.appliedEntries.length, 0);
assert.equal(basic.approvedEntries.length, 0);
assert.equal(basic.applyApproved, false);
assert.equal(basic.gameBankWrites, "none");
assert.equal(basic.summary.appliedEntries, 0);
assert.equal(basic.reviewQueue.every((entry) => entry.reviewRequired === true), true);

const defaultReport = planPeopleEntries([person("Default Person", "Q10")]);
assert.equal(defaultReport.eligibleForReview.length, 0);
assert.equal(group(defaultReport, "Default Person").status, "review-required");
assert.equal(group(defaultReport, "Default Person").reasons.includes("policy-not-configured"), true);
assert.equal(group(defaultReport, "Default Person").reasons.includes("license-review-required"), true);

const dual = planPeopleEntries([person("Dual Person", "Q11", { ...germanEvidence, citizenships: [{ id: "Q183" }, { id: "Q30" }] })], { policy: nationalityPolicy });
assert.equal(group(dual, "Dual Person").status, "review-required");
assert.equal(group(dual, "Dual Person").reasons.includes("multiple-citizenships"), true);

const historical = planPeopleEntries([person("Historical Person", "Q12", { ...germanEvidence, citizenships: [{ id: "Q183", historical: true }] })], { policy: nationalityPolicy });
assert.equal(group(historical, "Historical Person").reasons.includes("citizenship-historical-review"), true);

const unstructured = planPeopleEntries([person("Unstructured Person", "Q13", { ...germanEvidence, citizenships: [{ label: "Germany" }] })], { policy: nationalityPolicy });
assert.equal(group(unstructured, "Unstructured Person").reasons.includes("citizenship-unstructured"), true);

const nonhuman = planPeopleEntries([person("Not Human", "Q14", { ...germanEvidence, instanceOf: ["Q30"] })], { policy: nationalityPolicy });
assert.equal(group(nonhuman, "Not Human").status, "excluded");
assert.deepEqual(group(nonhuman, "Not Human").reasons, ["not-human"]);

const missingCategory = planPeopleEntries([person("No Category", "Q15", germanEvidence, { categories: [] })], { policy: nationalityPolicy });
assert.equal(group(missingCategory, "No Category").reasons.includes("category-unconfirmed"), true);
const wrongCategory = planPeopleEntries([person("Wrong Category", "Q16", germanEvidence, { categories: ["tiere"] })], { policy: nationalityPolicy });
assert.equal(group(wrongCategory, "Wrong Category").status, "excluded");
assert.equal(group(wrongCategory, "Wrong Category").reasons.includes("outside-people-category"), true);

const rawBirthplace = person("Birthplace Person", "Q20", null, {
  metadata: {
    claims: { P31: [claim("Q5")], P27: [claim("Q30")], P19: [claim("Q64")] },
    placeClaims: { Q64: { P17: [claim("Q183")] } },
  },
});
const birthplaceReport = planPeopleEntries([rawBirthplace], { policy: { mode: "birthplace", licenseReviewRequired: false } });
assert.equal(group(birthplaceReport, "Birthplace Person").status, "eligible-for-review");
assert.deepEqual(evidenceFrom(rawBirthplace).birthplaces[0].countries.map((country) => country.id), ["Q183"]);

const chainedBirthplace = person("Chained Birthplace", "Q21", null, {
  metadata: {
    claims: { P31: [claim("Q5")], P19: [claim("Q64")] },
    placeClaims: { Q64: { P131: [claim("Q100")] }, Q100: { P17: [claim("Q183")] } },
  },
});
const chainedReport = planPeopleEntries([chainedBirthplace], { policy: { mode: "birthplace", licenseReviewRequired: false } });
assert.equal(group(chainedReport, "Chained Birthplace").status, "eligible-for-review");

const unresolvedBirthplace = person("Unresolved Birthplace", "Q22", null, {
  metadata: {
    claims: { P31: [claim("Q5")], P19: [claim("Q64")] },
    placeClaims: { Q64: { P131: [claim("Q100")] }, Q100: {} },
  },
});
const unresolvedReport = planPeopleEntries([unresolvedBirthplace], { policy: { mode: "birthplace", licenseReviewRequired: false } });
assert.equal(group(unresolvedReport, "Unresolved Birthplace").status, "review-required");
assert.equal(group(unresolvedReport, "Unresolved Birthplace").reasons.includes("birthplace-country-unresolved"), true);

const conflictEvidence = { ...germanEvidence, birthplaces: [{ country: { id: "Q30" } }] };
const conflict = planPeopleEntries([person("Conflict Person", "Q23", conflictEvidence)], { policy: { mode: "nationality-and-birthplace", licenseReviewRequired: false } });
assert.equal(group(conflict, "Conflict Person").status, "review-required");
assert.equal(group(conflict, "Conflict Person").reasons.includes("conflicting-german-evidence"), true);
const either = planPeopleEntries([person("Either Person", "Q24", conflictEvidence)], { policy: { mode: "nationality-or-birthplace", licenseReviewRequired: false } });
assert.equal(group(either, "Either Person").status, "eligible-for-review");

const sameIdentity = planPeopleEntries([
  person("Same Person", "Q30"),
  person("Same Person", "Q30", germanEvidence, { source: "geborenam", sourceId: "same-person" }),
], { policy: nationalityPolicy });
assert.equal(sameIdentity.groups.length, 1);
assert.equal(sameIdentity.groups[0].provenance.length, 2);
assert.equal(sameIdentity.duplicateGroups.length, 1);
assert.equal(sameIdentity.duplicateGroups[0].crossSource, true);
assert.equal(sameIdentity.duplicateGroups[0].duplicateRows, 1);

const sameName = planPeopleEntries([person("Shared Name", "Q31"), person("Shared Name", "Q32")], { policy: nationalityPolicy });
assert.equal(sameName.groups.length, 2);
assert.equal(sameName.groups.every((entry) => entry.status === "review-required"), true);
assert.equal(sameName.groups.every((entry) => entry.reasons.includes("ambiguous-name-identity")), true);

const existingIdentity = planPeopleEntries([person("Existing Person", "Q33")], { policy: nationalityPolicy, existingEntries: [{ value: "Existing Person", externalId: "Q33" }] });
assert.equal(existingIdentity.groups[0].status, "duplicate-existing");
assert.equal(existingIdentity.eligibleForReview.length, 0);

const existingName = planPeopleEntries([person("Existing Name", "Q34")], { policy: nationalityPolicy, existingEntries: [{ value: "Existing Name" }] });
assert.equal(existingName.groups[0].status, "review-required");
assert.equal(existingName.groups[0].reasons.includes("existing-name-review"), true);

const existingConflict = planPeopleEntries([person("Existing Conflict", "Q35")], { policy: nationalityPolicy, existingEntries: [{ value: "Existing Conflict", externalId: "Q999" }] });
assert.equal(existingConflict.groups[0].reasons.includes("existing-identity-conflict"), true);

const aliasCollision = planPeopleEntries([
  person("Alpha Person", "Q36", germanEvidence, { aliases: ["Shared Alias"] }),
  person("Beta Person", "Q37", germanEvidence, { aliases: ["Shared Alias"] }),
], { policy: nationalityPolicy });
assert.equal(aliasCollision.groups.every((entry) => entry.reasons.includes("ambiguous-alias-identity")), true);
assert.equal(aliasCollision.groups.every((entry) => entry.aliases.every((alias) => alias.reviewRequired === true)), true);

const variants = planPeopleEntries([person("Goethe", "Q38"), person("Johann Wolfgang von Goethe", "Q39")], { policy: nationalityPolicy });
assert.equal(variants.groups.length, 2);
assert.equal(variants.possibleVariants.length, 1);
assert.equal(variants.groups.every((entry) => entry.reasons.includes("possible-name-variant")), true);
assert.equal(variants.groups.every((entry) => entry.status === "review-required"), true);

const identityVariants = planPeopleEntries([
  person("Goethe", "Q40"),
  person("Johann Wolfgang von Goethe", "Q40"),
], { policy: nationalityPolicy });
assert.equal(identityVariants.groups.length, 1);
assert.equal(identityVariants.groups[0].reasons.includes("identity-display-variant"), true);
assert.equal(identityVariants.groups[0].status, "review-required");

const directEvaluation = evaluatePolicy(evidenceFrom(person("Direct", "Q41")), nationalityPolicy);
assert.equal(directEvaluation.status, "match");
assert.throws(() => evaluatePolicy(germanEvidence, { mode: "unknown" }), /Unknown people policy mode/);
assert.throws(() => planPeopleEntries(null), /candidates must be an array/);
assert.throws(() => planPeopleEntries([], { maxPossibleVariants: -1 }), /maxPossibleVariants/);

const temp = fs.mkdtempSync(path.join(os.tmpdir(), "dd-people-policy-"));
try {
  const sourceFile = path.join(temp, "people.json");
  const existingFile = path.join(temp, "existing.txt");
  const configFile = path.join(temp, "config.json");
  fs.writeFileSync(sourceFile, JSON.stringify([
    person("Existing Person", "Q50"),
    person("New Person", "Q51"),
  ]));
  fs.writeFileSync(existingFile, "Existing Person\n");
  fs.writeFileSync(configFile, JSON.stringify({
    sources: [{ name: "wikidata", file: "people.json" }],
    existingPeopleFile: "existing.txt",
    policy: nationalityPolicy,
  }));
  const before = fs.readdirSync(temp).sort();
  const planned = peoplePlanConfig(configFile);
  assert.equal(planned.output, null);
  assert.equal(planned.report.mode, "dry-run");
  assert.equal(planned.report.appliedEntries.length, 0);
  assert.equal(group(planned.report, "Existing Person").reasons.includes("existing-name-review"), true);
  assert.equal(group(planned.report, "New Person").status, "eligible-for-review");
  assert.deepEqual(fs.readdirSync(temp).sort(), before);
  assert.throws(() => peoplePlanConfig(configFile, "config.json"), /Refusing to overwrite pipeline input/);
  assert.throws(() => peoplePlanConfig(configFile, path.join(__dirname, "src", "people-plan.json")), /game-content directories/);
  const written = peoplePlanConfig(configFile, "reports/people.json");
  assert.equal(written.output, path.join(temp, "reports", "people.json"));
  const saved = JSON.parse(fs.readFileSync(written.output, "utf8"));
  assert.equal(saved.applyApproved, false);
  assert.equal(saved.gameBankWrites, "none");
  assert.equal(saved.appliedEntries.length, 0);
  const cli = spawnSync(process.execPath, [path.join(__dirname, "pipeline-cli.js"), "people-plan", configFile, "reports/cli.json"], { encoding: "utf8" });
  assert.equal(cli.status, 0, cli.stderr);
  assert.equal(fs.existsSync(path.join(temp, "reports", "cli.json")), true);
  assert.equal(JSON.parse(fs.readFileSync(path.join(temp, "reports", "cli.json"), "utf8")).summary.appliedEntries, 0);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}

console.log("People nationality, birthplace, dedupe, and review-policy tests passed");
