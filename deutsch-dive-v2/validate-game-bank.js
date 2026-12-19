const path = require("path");
const { validateGameBank } = require("./game-bank");

function main(args) {
  let json = false;
  let maxWarnings = -1;
  let root = __dirname;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--json") json = true;
    else if (args[index] === "--root") root = path.resolve(args[++index]);
    else if (args[index] === "--max-warnings") {
      maxWarnings = Number(args[++index]);
      if (!Number.isInteger(maxWarnings) || maxWarnings < 0) throw new Error("--max-warnings requires a non-negative integer");
    }
    else throw new Error("Unknown argument: " + args[index]);
  }
  if (!Number.isInteger(maxWarnings) || maxWarnings < -1) throw new Error("--max-warnings requires a non-negative integer");
  const report = validateGameBank(root);
  if (json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log("Categories: " + report.summary.categories + "; answers: " + report.summary.answers + "; aliases: " + report.summary.aliases);
    console.log("Errors: " + report.errors.length + "; warnings: " + report.warnings.length);
    for (const issue of report.issues.slice(0, 100)) {
      console.log(issue.severity.toUpperCase() + " " + issue.code + (issue.slug ? " [" + issue.slug + "]" : "") + (issue.key ? " " + issue.key : "") + ": " + issue.message);
    }
    if (report.issues.length > 100) console.log("… " + (report.issues.length - 100) + " further issues");
  }
  if (!report.ok || (maxWarnings >= 0 && report.warnings.length > maxWarnings)) process.exitCode = 1;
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

module.exports = { main };
