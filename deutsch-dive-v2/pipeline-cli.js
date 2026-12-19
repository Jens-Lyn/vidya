const fs = require("fs");
const path = require("path");
const { createReviewQueue, runPipeline } = require("./entry-pipeline");

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function readLines(file) {
  return fs.readFileSync(file, "utf8").split(/\r?\n/).map((line) => line.replace(/^﻿/, "").trim()).filter(Boolean);
}

function runConfig(configPath) {
  const absoluteConfig = path.resolve(configPath);
  const base = path.dirname(absoluteConfig);
  const config = readJson(absoluteConfig);
  const resolve = (file) => path.resolve(base, file);
  const sources = (config.sources || []).map((source) => {
    if (!source.file) return source;
    const data = readJson(resolve(source.file));
    return { ...source, entries: Array.isArray(data) ? data : data.entries };
  });
  const frequency = config.frequencyFile ? readJson(resolve(config.frequencyFile)) : config.frequency;
  const common = config.commonFile ? readLines(resolve(config.commonFile)) : (config.common || []);
  const fileReviews = config.reviewsFile ? readJson(resolve(config.reviewsFile)) : {};
  const reviews = { ...fileReviews, ...(config.reviews || {}) };
  const result = runPipeline(sources, { ...config, frequency, common, reviews });
  const output = resolve(config.output || "pipeline-output.json");
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(result, null, 2) + "\n");
  if (config.reviewOutput) {
    const queue = createReviewQueue(result.entries, { reviews, limit: config.reviewLimit });
    const reviewOutput = resolve(config.reviewOutput);
    fs.mkdirSync(path.dirname(reviewOutput), { recursive: true });
    fs.writeFileSync(reviewOutput, JSON.stringify(queue, null, 2) + "\n");
  }
  return { result, output };
}

if (require.main === module) {
  if (!process.argv[2]) {
    console.error("Usage: node pipeline-cli.js <config.json>");
    process.exitCode = 1;
  } else {
    try {
      const { result, output } = runConfig(process.argv[2]);
      console.log(JSON.stringify(result.stats, null, 2));
      console.log("Wrote " + output);
    } catch (error) {
      console.error(error.message);
      process.exitCode = 1;
    }
  }
}

module.exports = { runConfig };
