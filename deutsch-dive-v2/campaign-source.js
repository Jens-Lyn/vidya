const fs = require("fs");
const path = require("path");

function loadCampaignSource(root) {
  const projectRoot = root || __dirname;
  const content = JSON.parse(fs.readFileSync(path.join(projectRoot, "src", "campaign", "content.json"), "utf8"));
  const questionSets = JSON.parse(fs.readFileSync(path.join(projectRoot, "src", "campaign", "questions.json"), "utf8"));
  const sites = content.segments.flatMap((segment) => segment.sites);
  const siteIds = new Set(sites.map((site) => site.id));
  for (const id of Object.keys(questionSets)) {
    if (!siteIds.has(id)) throw new Error("Question set has no campaign site: " + id);
  }
  for (const site of sites) {
    const set = questionSets[site.id];
    if (!set) continue;
    site.questions = set.questions;
    if (set.readingPassage) site.readingPassage = set.readingPassage;
  }
  return content;
}

module.exports = { loadCampaignSource };
