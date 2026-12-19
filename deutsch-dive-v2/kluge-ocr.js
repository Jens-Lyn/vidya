const fs = require("fs");
const path = require("path");

const SUPERSCRIPTS = "¹²³⁴⁵⁶⁷⁸⁹⁰";
const POS_PATTERN = String.raw`m\./f\.|f\./m\.|m\./n\.|n\./m\.|f\./n\.|n\./f\.|m\.|f\.|n\.|Adj\.|swV\.|stV\.|Interj\.|Adv\.|Präfix\.|Präp\.|Konj\.|Pron\.|Part\.|Num\.|Suffix\.|Präposition\.|Adverb\.|Substantiv\.`;
const HEAD_PATTERN = String.raw`\p{L}(?:\p{L}|[-'’ ])*?`;
const SECONDARY_HEAD_PATTERN = String.raw`\p{L}(?:\p{L}|[-'’])*?`;
const ENTRY_RE = new RegExp("^(?<head>" + HEAD_PATTERN + ")(?<hom>[" + SUPERSCRIPTS + "]+|-[1-9])?\\s+(?<pos>" + POS_PATTERN + ")(?=[,\\s]|$)(?<rest>.*)$", "u");
const SECONDARY_RE = new RegExp("^(?:,\\s*(?:auch\\s+)?|und\\s+)(?:\\([^)]*\\)\\s*)?(?<head>" + SECONDARY_HEAD_PATTERN + ")(?<hom>[" + SUPERSCRIPTS + "]+|-[1-9])?\\s+(?<pos>" + POS_PATTERN + ")(?=[,\\s]|$)(?<rest>.*)$", "u");
const QUOTED_SECONDARY_RE = new RegExp("^\\s*'[^']{1,100}'\\s*,\\s*(?:auch\\s+)?(?<head>" + SECONDARY_HEAD_PATTERN + ")(?<hom>[" + SUPERSCRIPTS + "]+|-[1-9])?\\s+(?<pos>" + POS_PATTERN + ")(?=[,\\s]|$)(?<rest>.*)$", "u");

function cleanLine(raw) {
  let line = String(raw || "").trim();
  if (!line || line.startsWith("--- Page") || line.startsWith("[Extracted image:")) return "";
  if (line.includes("\\frac") || line.includes("\\therefore")) return "";
  line = line.replace(/\*\*/g, "").replace(/\*/g, "").replace(/\\\(/g, "").replace(/\\\)/g, "");
  return line.replace(/\s+/g, " ").trim();
}

function secondaryRows(row) {
  const variants = [];
  let remainder = row.rest;
  for (let index = 0; index < 5; index += 1) {
    const match = SECONDARY_RE.exec(remainder) || QUOTED_SECONDARY_RE.exec(remainder);
    if (!match) break;
    const head = match.groups.head.trim();
    if (!head || head.length > 80 || ["auch", "selten", "gekürzt", "häufig", "und", "oder", "s."].includes(head.toLowerCase())) break;
    const variant = {
      ...row,
      headword: head,
      homograph: match.groups.hom || "",
      pos: match.groups.pos,
      rest: match.groups.rest.trim(),
      secondary: true,
      primaryHeadword: row.headword,
    };
    variants.push(variant);
    remainder = variant.rest;
  }
  return variants;
}

function parsePageLines(lines, globalPage) {
  const rows = [];
  lines.forEach((raw, index) => {
    const line = cleanLine(raw);
    if (!line || line.startsWith("#")) return;
    const match = ENTRY_RE.exec(line);
    if (!match) return;
    const head = match.groups.head.trim();
    if (!head || head.length > 80) return;
    const row = {
      headword: head,
      homograph: match.groups.hom || "",
      pos: match.groups.pos,
      rest: match.groups.rest.trim(),
      line,
      globalPage,
      printedPage: globalPage - 70,
      sourceLine: index + 1,
    };
    rows.push(row, ...secondaryRows(row));
  });
  return rows;
}

function normalizeText(value) {
  const stripped = String(value || "").trim().replace(new RegExp("[" + SUPERSCRIPTS + "]+$"), "");
  return stripped.toLowerCase().replace(/ß/g, "ss").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]/gu, "");
}

function rowKey(row) {
  const hom = String(row.homograph || "").startsWith("-") ? row.homograph : "";
  return normalizeText(row.headword + hom);
}

function headerForLines(lines, globalPage) {
  const cleaned = lines.map(cleanLine).filter(Boolean);
  if (globalPage === 71) return { left: "a", right: "aas", valid: true, special: true };
  if (cleaned.length >= 3 && /^\d+$/.test(cleaned[1]) && Number(cleaned[1]) === globalPage - 70) {
    return { left: cleaned[0], right: cleaned[2], valid: true, special: false };
  }
  return { left: "", right: "", valid: false, special: false, lines: cleaned.slice(0, 5) };
}

function longestNondecreasing(rows) {
  if (rows.length === 0) return new Set();
  const keys = rows.map(rowKey);
  const tails = [];
  const tailIndices = [];
  const previous = Array(rows.length).fill(-1);
  for (let index = 0; index < keys.length; index += 1) {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (tails[middle] <= keys[index]) low = middle + 1;
      else high = middle;
    }
    if (low > 0) previous[index] = tailIndices[low - 1];
    if (low === tails.length) {
      tails.push(keys[index]);
      tailIndices.push(index);
    } else {
      tails[low] = keys[index];
      tailIndices[low] = index;
    }
  }
  const accepted = new Set();
  let index = tailIndices[tailIndices.length - 1];
  while (index >= 0) {
    accepted.add(index);
    index = previous[index];
  }
  return accepted;
}

function filterPageRows(rows, headers) {
  const byPage = new Map();
  for (const row of rows) {
    if (!byPage.has(row.globalPage)) byPage.set(row.globalPage, []);
    byPage.get(row.globalPage).push(row);
  }
  const accepted = [];
  const rejected = [];
  for (const page of [...byPage.keys()].sort((a, b) => a - b)) {
    const header = headers[page] || { left: "", right: "", valid: false };
    const left = header.valid ? normalizeText(header.left) : "";
    const right = header.valid ? normalizeText(header.right) : "";
    const bounded = [];
    for (const row of byPage.get(page)) {
      const key = rowKey(row);
      if (header.valid && left && right && (key < left || key > right)) {
        rejected.push({ ...row, reason: "outside-page-bounds", pageLeft: header.left, pageRight: header.right });
      } else bounded.push(row);
    }
    const primaryIndices = [];
    bounded.forEach((row, index) => { if (!row.secondary) primaryIndices.push(index); });
    const primaryKeep = longestNondecreasing(primaryIndices.map((index) => bounded[index]));
    const keep = new Set(primaryIndices.filter((_, index) => primaryKeep.has(index)));
    bounded.forEach((row, index) => {
      if (row.secondary || keep.has(index)) accepted.push({ ...row, pageLeft: header.left, pageRight: header.right });
      else rejected.push({ ...row, reason: "alphabetical-order", pageLeft: header.left, pageRight: header.right });
    });
  }
  const order = (a, b) => a.globalPage - b.globalPage || a.sourceLine - b.sourceLine;
  accepted.sort(order);
  rejected.sort(order);
  return { accepted, rejected };
}

function parseAndFilter(pages, options = {}) {
  const minPage = options.minPage === undefined ? 71 : options.minPage;
  const maxPage = options.maxPage === undefined ? 892 : options.maxPage;
  const rows = [];
  const headers = {};
  for (const page of pages) {
    if (page.globalPage < minPage || page.globalPage > maxPage) continue;
    rows.push(...parsePageLines(page.lines, page.globalPage));
    headers[page.globalPage] = headerForLines(page.lines, page.globalPage);
  }
  const filtered = filterPageRows(rows, headers);
  const rejectionReasons = {};
  for (const row of filtered.rejected) rejectionReasons[row.reason] = (rejectionReasons[row.reason] || 0) + 1;
  const invalidHeaders = {};
  for (const [page, header] of Object.entries(headers)) if (!header.valid) invalidHeaders[page] = header;
  return {
    rows,
    accepted: filtered.accepted,
    rejected: filtered.rejected,
    report: {
      inputRows: rows.length,
      acceptedRows: filtered.accepted.length,
      rejectedRows: filtered.rejected.length,
      rejectionReasons,
      invalidHeaders,
      acceptedUniqueHeadwords: new Set(filtered.accepted.map((row) => normalizeText(row.headword))).size,
    },
  };
}

function readPages(parts, options = {}) {
  const pages = [];
  for (const part of parts) {
    const match = /^(\d+)=(.*)$/.exec(part);
    if (!match) throw new Error("OCR parts must use START=directory: " + part);
    const start = Number(match[1]);
    const directory = path.resolve(match[2]);
    const files = fs.readdirSync(directory).filter((file) => /^page-\d+\.md$/.test(file)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
    for (const file of files) {
      const localPage = Number(file.match(/\d+/)[0]);
      pages.push({ globalPage: start + localPage - 1, lines: fs.readFileSync(path.join(directory, file), "utf8").split(/\r?\n/) });
    }
  }
  return parseAndFilter(pages, options);
}

function runCli(args) {
  const outputDir = path.resolve(args[0] || "");
  const repositoryRoot = path.resolve(__dirname, "..");
  if (!args[0] || outputDir === repositoryRoot || outputDir.startsWith(repositoryRoot + path.sep)) {
    throw new Error("Raw OCR output must be outside the repository");
  }
  const result = readPages(args.slice(1));
  fs.mkdirSync(outputDir, { recursive: true });
  for (const [name, value] of Object.entries({ "candidates-initial.json": result.rows, "candidates-accepted.json": result.accepted, "candidates-rejected.json": result.rejected, "filter-report.json": result.report })) {
    fs.writeFileSync(path.join(outputDir, name), JSON.stringify(value, null, 2) + "\n");
  }
  return result.report;
}

if (require.main === module) {
  try {
    console.log(JSON.stringify(runCli(process.argv.slice(2)), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { cleanLine, parsePageLines, secondaryRows, normalizeText, rowKey, headerForLines, longestNondecreasing, filterPageRows, parseAndFilter, readPages, runCli };
