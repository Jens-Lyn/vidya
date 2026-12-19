const fs = require("fs");
const path = require("path");
const { createReviewQueue, runPipeline } = require("./entry-pipeline");
const { planPipeline } = require("./pipeline-plan");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function readLines(file) {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).map((line) => line.replace(/^﻿/, "").trim()).filter(Boolean);
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n");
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

function runConfig(configPath) {
  const { config, resolve, sources, frequency, common, reviews } = loadConfig(configPath);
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
  const output = reportPath ? resolve(reportPath) : null;
  if (output) {
    if (path.extname(output).toLowerCase() !== ".json") throw new Error("Dry-run reports must use a .json extension");
    if (inputFiles.has(output)) throw new Error("Refusing to overwrite pipeline input: " + output);
    const contentDirectories = [path.join(__dirname, "src"), path.join(__dirname, "data")];
    if (contentDirectories.some((directory) => output === directory || output.startsWith(directory + path.sep))) {
      throw new Error("Refusing to write a dry-run report inside game-content directories: " + output);
    }
  }
  const report = planPipeline(sources, { ...config, frequency, common, reviews });
  if (output) writeJson(output, report);
  return { report, output };
}

function usage() {
  return "Usage:\n  node pipeline-cli.js plan <config.json> [report.json]\n  node pipeline-cli.js run <config.json>\n  node pipeline-cli.js <config.json>";
}

if (require.main === module) {
  const [command, configPath, reportPath] = process.argv.slice(2);
  try {
    if (command === "plan") {
      if (!configPath) throw new Error(usage());
      const { report, output } = planConfig(configPath, reportPath);
      if (output) {
        console.log(JSON.stringify(report.summary, null, 2));
        console.log("Wrote dry-run report " + output + "; game banks were not changed");
      } else {
        console.log(JSON.stringify(report, null, 2));
      }
    } else {
      const legacyConfig = command === "run" ? configPath : command;
      if (!legacyConfig) throw new Error(usage());
      const { result, output } = runConfig(legacyConfig);
      console.log(JSON.stringify(result.stats, null, 2));
      console.log("Wrote " + output);
    }
  } catch (error) {
    if (error.name === "PipelineValidationError") {
      console.error(JSON.stringify({ stage: error.stage, issues: error.issues, gates: error.gates }, null, 2));
    } else {
      console.error(error.message);
    }
    process.exitCode = 1;
  }
}

module.exports = { loadConfig, planConfig, runConfig };
