const fs = require("fs");
const path = require("path");
const { aggregateSources, createReviewQueue, runPipeline } = require("./entry-pipeline");
const { planPipeline } = require("./pipeline-plan");
const { planPeopleEntries } = require("./people-entry-policy");
const { getAdapter } = require("./adapters");
const { loadGameBank } = require("./game-bank");
const { writeJsonAtomic } = require("./adapters/source-utils");

const PLAN_LABELS = {
  extension: "Dry-run reports must use a .json extension",
  input: "Refusing to overwrite pipeline input: ",
  content: "Refusing to write a dry-run report inside game-content directories: ",
};
const SNAPSHOT_LABELS = {
  extension: "Snapshots must use a .json extension",
  input: "Refusing to overwrite pipeline input with a snapshot: ",
  content: "Refusing to write a snapshot inside game-content directories: ",
};
const CHECKPOINT_LABELS = {
  extension: "Checkpoints must use a .json extension",
  input: "Refusing to overwrite pipeline input with a checkpoint: ",
  content: "Refusing to write a checkpoint inside game-content directories: ",
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function readLines(file) {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).map((line) => line.replace(/^﻿/, "").trim()).filter(Boolean);
}

function writeJson(file, value) {
  writeJsonAtomic(file, value);
}

function loadConfig(configPath) {
  const absoluteConfig = path.resolve(configPath);
  const base = path.dirname(absoluteConfig);
  const config = readJson(absoluteConfig);
  const resolve = (file) => path.resolve(base, file);
  const inputFiles = new Set([absoluteConfig]);
  const track = (file) => {
    const resolved = resolve(file);
    inputFiles.add(resolved);
    return resolved;
  };
  const sources = (config.sources || []).map((source) => {
    if (!source.file) return source;
    const data = readJson(track(source.file));
    return { ...source, entries: Array.isArray(data) ? data : data.entries };
  });
  const frequency = config.frequencyFile ? readJson(track(config.frequencyFile)) : config.frequency;
  const common = config.commonFile ? readLines(track(config.commonFile)) : (config.common || []);
  const fileReviews = config.reviewsFile ? readJson(track(config.reviewsFile)) : {};
  const reviews = { ...fileReviews, ...(config.reviews || {}) };
  return { config, resolve, sources, frequency, common, reviews, inputFiles };
}

function validateDestination(output, inputFiles, labels) {
  if (!output) return null;
  if (path.extname(output).toLowerCase() !== ".json") throw new Error(labels.extension);
  if (inputFiles.has(output)) throw new Error(labels.input + output);
  const contentDirectories = [path.join(__dirname, "src"), path.join(__dirname, "data")];
  if (contentDirectories.some((directory) => output === directory || output.startsWith(directory + path.sep))) {
    throw new Error(labels.content + output);
  }
  return output;
}

function runConfig(configPath) {
  const { config, resolve, sources, frequency, common, reviews } = loadConfig(configPath);
  if (config.existingBankRoot || config.existingBank) {
    throw new Error("existingBankRoot is dry-run-only; use the plan command instead of run");
  }
  const result = runPipeline(sources, { ...config, frequency, common, reviews });
  const output = resolve(config.output || "pipeline-output.json");
  writeJson(output, result);
  if (config.reviewOutput) {
    const queue = createReviewQueue(result.entries, { reviews, limit: config.reviewLimit });
    writeJson(resolve(config.reviewOutput), queue);
  }
  return { result, output };
}

function planConfig(configPath, reportPath) {
  const { config, resolve, sources, frequency, common, reviews, inputFiles } = loadConfig(configPath);
  const options = { ...config, frequency, common, reviews };
  if (config.existingBankRoot) {
    if (typeof config.existingBankRoot !== "string" || !config.existingBankRoot.trim()) {
      throw new Error("existingBankRoot must be a non-empty path");
    }
    const bankRoot = resolve(config.existingBankRoot);
    const bank = loadGameBank(bankRoot);
    inputFiles.add(path.join(bankRoot, "data", "manifest.js"));
    for (const file of bank.files) inputFiles.add(path.join(bankRoot, "data", file));
    options.existingBankRoot = bankRoot;
    options.existingBank = bank;
  }
  const output = validateDestination(reportPath ? resolve(reportPath) : null, inputFiles, PLAN_LABELS);
  const report = planPipeline(sources, options);
  if (output) writeJson(output, report);
  return { report, output };
}

function peoplePlanConfig(configPath, reportPath) {
  const { config, resolve, sources, inputFiles } = loadConfig(configPath);
  const existingEntries = [...(config.existingEntries || [])];
  if (config.existingPeopleFile) {
    const existingFile = resolve(config.existingPeopleFile);
    inputFiles.add(existingFile);
    existingEntries.push(...readLines(existingFile).map((value) => ({ value })));
  }
  const output = validateDestination(reportPath ? resolve(reportPath) : null, inputFiles, PLAN_LABELS);
  const candidates = aggregateSources(sources);
  const report = planPeopleEntries(candidates, { ...config, existingEntries });
  if (output) writeJson(output, report);
  return { report, output };
}

function assertNoCredentials(value, secrets) {
  const serialized = JSON.stringify(value);
  for (const secret of secrets.filter(Boolean)) {
    if (serialized.includes(String(secret))) throw new Error("Refusing to return or write a snapshot containing credential material");
  }
}

async function fetchConfig(adapterName, configPath, outputPath, overrides = {}) {
  const { config, resolve, inputFiles } = loadConfig(configPath);
  const implementation = overrides.adapter || getAdapter(adapterName);
  const adapterOptions = { ...config, ...overrides };
  delete adapterOptions.adapter;
  if (adapterOptions.checkpointFile) {
    adapterOptions.checkpointFile = resolve(adapterOptions.checkpointFile);
    validateDestination(adapterOptions.checkpointFile, inputFiles, CHECKPOINT_LABELS);
  }
  const output = validateDestination(outputPath ? resolve(outputPath) : null, inputFiles, SNAPSHOT_LABELS);
  if (output && adapterOptions.checkpointFile && output === adapterOptions.checkpointFile) {
    throw new Error("Snapshot output and checkpoint file must be different");
  }
  const snapshot = await implementation(adapterOptions);
  if (!snapshot || typeof snapshot !== "object" || !Array.isArray(snapshot.entries)) throw new Error("Adapter returned an invalid snapshot");
  const secrets = [
    adapterOptions.username,
    process.env.GEONAMES_USERNAME,
    adapterOptions.contact,
    adapterOptions.token,
    adapterOptions.apiKey,
    adapterOptions.api_key,
    adapterOptions.password,
    ...(adapterOptions.secrets || []),
  ];
  assertNoCredentials(snapshot, secrets);
  if (output) writeJson(output, snapshot);
  return { snapshot, output };
}

function usage() {
  return "Usage:\n  node pipeline-cli.js fetch <adapter> <config.json> [snapshot.json]\n  node pipeline-cli.js plan <config.json> [report.json]\n  node pipeline-cli.js people-plan <config.json> [report.json]\n  node pipeline-cli.js run <config.json>\n  node pipeline-cli.js <config.json>\nAdapters: wikidata, wiktionary, gbif, geonames, openthesaurus, dwds, leipzig, phond2";
}

async function main(argv) {
  const [command, first, second, third] = argv;
  if (command === "fetch") {
    if (!first || !second) throw new Error(usage());
    const { snapshot, output } = await fetchConfig(first, second, third);
    if (output) {
      console.log(JSON.stringify({ source: snapshot.source, entries: snapshot.entries.length, complete: snapshot.complete, continuation: snapshot.continuation }, null, 2));
      console.log("Wrote snapshot " + output + "; game banks were not changed");
    } else {
      console.log(JSON.stringify(snapshot, null, 2));
    }
    return;
  }
  if (command === "people-plan") {
    if (!first) throw new Error(usage());
    const { report, output } = peoplePlanConfig(first, second);
    if (output) {
      console.log(JSON.stringify(report.summary, null, 2));
      console.log("Wrote people dry-run report " + output + "; game banks were not changed");
    } else {
      console.log(JSON.stringify(report, null, 2));
    }
    return;
  }
  if (command === "plan") {
    if (!first) throw new Error(usage());
    const { report, output } = planConfig(first, second);
    if (output) {
      console.log(JSON.stringify(report.summary, null, 2));
      console.log("Wrote dry-run report " + output + "; game banks were not changed");
    } else {
      console.log(JSON.stringify(report, null, 2));
    }
    return;
  }
  const legacyConfig = command === "run" ? first : command;
  if (!legacyConfig) throw new Error(usage());
  const { result, output } = runConfig(legacyConfig);
  console.log(JSON.stringify(result.stats, null, 2));
  console.log("Wrote " + output);
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    if (error.name === "PipelineValidationError") {
      console.error(JSON.stringify({ stage: error.stage, issues: error.issues, gates: error.gates }, null, 2));
    } else {
      console.error(error.message);
    }
    process.exitCode = 1;
  });
}

module.exports = { fetchConfig, loadConfig, peoplePlanConfig, planConfig, runConfig };
