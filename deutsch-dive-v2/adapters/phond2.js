const {
  AdapterError,
  createSnapshot,
  createTextFetcher,
  resolveLimit,
} = require("./source-utils");
const { normalize } = require("../entry-pipeline");

const ENDPOINT = "https://www.regionalsprache.de/phonD2/lemma.html";
const IMPRINT_URL = "https://www.regionalsprache.de/impressum.aspx";
const ATTRIBUTION = "Lameli, Alfred & Werth, Alexander (eds.). 2021. PhonD2 1.0. Marburg: Research Center Deutscher Sprachatlas.";
const POS_VALUES = new Set(["ADJ", "ADV", "ART", "JUNK", "KONJ", "NUM", "PART", "PRAEP", "PRON", "SUBST", "VERB"]);

function decodeHtml(value) {
  const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return String(value).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (match, entity) => {
    if (entity.startsWith("#")) {
      const hexadecimal = entity[1] && entity[1].toLowerCase() === "x";
      const code = Number.parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return entities[entity.toLowerCase()] || match;
  });
}

function parsePhond2LemmaRows(html) {
  if (typeof html !== "string" || !html.trim()) throw new AdapterError("Empty PhonD2 lemma page", { code: "invalid-response" });
  const scripts = [...html.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  let columns = null;
  for (const script of scripts) {
    try {
      const payload = JSON.parse(script[1]);
      if (payload && payload.x && Array.isArray(payload.x.data) && payload.x.data.length === 5) {
        columns = payload.x.data;
        break;
      }
    } catch (error) {}
  }
  if (!columns) throw new AdapterError("PhonD2 lemma dataset was not found", { code: "invalid-response" });
  if (columns.some((column) => !Array.isArray(column)) || new Set(columns.map((column) => column.length)).size !== 1 || columns[0].length === 0 || columns[0].length > 10000) {
    throw new AdapterError("Invalid PhonD2 lemma columns", { code: "invalid-response" });
  }
  const [ids, links, classes, pos, stts] = columns;
  return ids.map((id, index) => {
    const row = Number(id);
    const link = String(links[index]);
    const href = link.match(/^\s*<a\s+href\s*=\s*(["'])(.*?)\1\s*>([\s\S]*?)<\/a>\s*$/i);
    const value = href ? decodeHtml(href[3]).trim().normalize("NFC") : "";
    const lexicalClass = String(classes[index] || "").trim();
    const posValue = String(pos[index] || "").trim();
    const posStts = String(stts[index] || "").trim();
    if (!Number.isInteger(row) || row < 1 || !value || /[<>]/.test(value) || !href || !["L", "G"].includes(lexicalClass) || !POS_VALUES.has(posValue) || !/^[A-Z]{2,10}$/.test(posStts)) {
      throw new AdapterError("Invalid PhonD2 lemma row " + (index + 1), { code: "invalid-response" });
    }
    const pageUrl = new URL(href[2], ENDPOINT);
    if (pageUrl.origin !== new URL(ENDPOINT).origin) throw new AdapterError("Unexpected PhonD2 lemma link", { code: "invalid-response" });
    return { row, value, lexicalClass, pos: posValue, posStts, pageUrl: pageUrl.toString() };
  });
}

function formIssue(row) {
  if (/\s/.test(row.value)) return "multiword";
  if (row.value.includes("/") || /[|:,\\<>,\u0000-\u001f]/.test(row.value) || /https?:\/\/|www\./i.test(row.value)) return "unsafe";
  return null;
}

function compactGroups(rows, includeGrammemes) {
  const groups = new Map();
  const excluded = { grammemes: 0, multiword: 0, unsafe: 0, junk: 0 };
  for (const row of rows) {
    if (row.pos === "JUNK" || row.posStts === "JUNK") {
      excluded.junk += 1;
      continue;
    }
    const issue = formIssue(row);
    if (issue) {
      excluded[issue] += 1;
      continue;
    }
    if (!includeGrammemes && row.lexicalClass === "G") {
      excluded.grammemes += 1;
      continue;
    }
    const key = normalize(row.value);
    if (!groups.has(key)) groups.set(key, { key, value: row.value, rows: [] });
    groups.get(key).rows.push(row);
  }
  return { groups: [...groups.values()], excluded };
}

function snapshotEntry(group) {
  const sourceId = "phond2:lemma:" + group.key;
  const pageUrls = [...new Set(group.rows.map((row) => row.pageUrl))].sort();
  const displayForms = [...new Set(group.rows.map((row) => row.value))].sort();
  const categories = new Set();
  for (const row of group.rows) {
    if (row.pos === "VERB" && row.posStts === "VVINF") categories.add("verben");
    if (row.pos === "ADJ") categories.add("adjektive");
  }
  const metadata = {
    entryType: "individual-form",
    lexicalClasses: [...new Set(group.rows.map((row) => row.lexicalClass))].sort(),
    posTags: [...new Set(group.rows.map((row) => row.pos + "/" + row.posStts))].sort(),
    sourceRows: group.rows.map((row) => row.row).sort((a, b) => a - b),
    reviewRequired: true,
    meaningVerified: false,
    grammaticalEvidence: "PhonD2 lemma table",
    licenseReviewRequired: true,
  };
  if (displayForms.length > 1) metadata.displayForms = displayForms;
  if (pageUrls.length > 1) metadata.alternatePageUrls = pageUrls.slice(1);
  return {
    value: group.value,
    id: sourceId,
    sourceId,
    externalId: "phond2:" + group.key,
    pageUrl: pageUrls[0],
    aliases: [],
    categories: [...categories].sort(),
    metadata,
  };
}

async function fetchPhond2Snapshot(options = {}) {
  if (options.checkpointFile) {
    throw new AdapterError("PhonD2 uses one lemma-page request and does not support checkpoints", { code: "invalid-options" });
  }
  if (options.termsAcknowledged !== true) {
    throw new AdapterError("Review and acknowledge the PhonD2 and site-imprint terms with termsAcknowledged: true before fetching", { code: "terms-required" });
  }
  const limit = resolveLimit(options, "limit", 500, 1000);
  const offset = options.offset === undefined ? 0 : options.offset;
  if (!Number.isInteger(offset) || offset < 0 || offset > 1000000) throw new AdapterError("offset must be a non-negative integer", { code: "invalid-options" });
  const fetchText = createTextFetcher(options);
  const html = await fetchText(ENDPOINT);
  const rows = parsePhond2LemmaRows(html);
  const { groups, excluded } = compactGroups(rows, options.includeGrammemes === true);
  const selected = groups.slice(offset, offset + limit);
  const complete = offset + selected.length >= groups.length;
  return createSnapshot({
    source: "phond2",
    retrievedAt: options.retrievedAt,
    license: "CC BY 4.0 (PhonD2 page); reconcile with the site imprint before redistribution",
    termsUrl: ENDPOINT,
    complete,
    continuation: complete ? null : offset + selected.length,
    metadata: {
      rowsRead: rows.length,
      uniqueForms: groups.length,
      returned: selected.length,
      offset,
      duplicatesCollapsed: rows.length - excluded.grammemes - excluded.multiword - excluded.unsafe - excluded.junk - groups.length,
      excluded,
      includeGrammemes: options.includeGrammemes === true,
      fieldsExcluded: ["pronunciation", "IPA", "SAMPA", "locations", "coordinates", "maps", "audio", "speaker metadata"],
      meaningVerificationRequired: true,
      grammaticalEvidenceRequired: true,
      categoryEvidence: "Only VVINF verbs and adjectives receive category suggestions; all entries require review",
      licenseReviewRequired: true,
      attributionRequired: true,
      attribution: ATTRIBUTION,
      imprintUrl: IMPRINT_URL,
    },
    entries: selected.map(snapshotEntry),
  });
}

module.exports = { fetchPhond2Snapshot, parsePhond2LemmaRows, compactGroups, PHOND2_ENDPOINT: ENDPOINT };
