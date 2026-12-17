// Also used by the browser for a local preview before any request is sent.
const dates =
  /\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?),?\s+\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/gi;
const amounts =
  /(?:(?:₹|\$|£|€|\b(?:inr|usd|eur|gbp|rs\.?))\s*\d+(?:,\d+)*(?:\.\d+)?(?:\s*(?:k|lakhs?|lacs?|crores?|million|thousand|m))?\b|\b\d+(?:,\d+)*(?:\.\d+)?\s*(?:(?:k|thousand|million|m|lakhs?|lacs?|crores?)\s*)?(?:rupees|dollars|inr|usd|eur|gbp|lakhs?|lacs?|crores?)\b)/gi;

export function sentences(text) {
  return text
    .split(/(?<!\b(?:rs|approx)\.)(?<=[.!?])[ \t]+|[;\n]+/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

function dayKey(value) {
  // A day and month that can be swapped require confirmation.
  let parts;
  if (value.includes("/")) {
    const [a, b, y] = value.split("/").map(Number);
    if (a <= 12 && b <= 12 && a !== b) return null;
    parts = a > 12 ? [y, b, a] : [y, a, b];
  } else if (value.includes("-")) parts = value.split("-").map(Number);
  else {
    const [d, y] = value.match(/\d+/g).map(Number);
    const month = value.match(/[a-z]{3}/i)[0].toLowerCase();
    parts = [
      y,
      1 + "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(month) / 3,
      d,
    ];
  }
  const [year, month, day] = parts;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year &&
    dt.getUTCMonth() + 1 === month &&
    dt.getUTCDate() === day
    ? dt.getTime()
    : null;
}

function moneyKey(value) {
  const number = value.match(/\d+(?:,\d+)*(?:\.\d+)?/)[0];
  if (
    number.includes(",") &&
    !/^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/.test(number)
  )
    return null;
  const currency = /₹|rs|inr|rupees/i.test(value.replace(/dollars/i, ""))
    ? "INR"
    : /\$|usd|dollars/i.test(value)
      ? "USD"
      : /£|gbp/i.test(value)
        ? "GBP"
        : /€|eur/i.test(value)
          ? "EUR"
          : "unspecified";
  const factor = /crore/i.test(value)
    ? 1e7
    : /la(?:kh|c)/i.test(value)
      ? 1e5
      : /m(?:illion)?\b/i.test(value)
        ? 1e6
        : /k\b|thousand/i.test(value)
          ? 1000
          : 1;
  const amount = Number(number.replaceAll(",", "")) * factor;
  return currency !== "unspecified" && Number.isFinite(amount) && amount > 0
    ? currency + Math.round(amount * 100)
    : null;
}

const tentative =
  /[?]|\b(?:about|around|approximately|approx|maybe|might|roughly|up to|or|between|tbd|not|no|if|unless|considering|could|expect|estimated?|tentative|ideally|hoping|hope|aim|target|pending|possible|asap|soon|quickly|unknown|unsure|undecided|unconfirmed|before|after|less than|at most|under|range|maximum|minimum|proposed|flexible|subject to|prefer|likely|tbc)\b|\bmay (?:be|need|have|cost|launch|change)\b/i;
export function decision(field, source) {
  const money = field === "Budget";
  const keyword = money
    ? /\b(?:budget|project (?:cost|fee|price)|total (?:cost|fee|price)|spend|quoted? amount)\b/i
    : /\b(?:deadline|due|launch|timeline|quickly|soon|asap|urgent|go live|go-live|ship by|deliver(?:y|ed)? by|ready by|finish by|complete(?:d)? by|target date|need (?:it|this|the site|the app) by|live by|delivery date|release date|goes live)\b/i;
  const choices = new Map(),
    hits = [];
  const clauses = sentences(source).flatMap((s) =>
    s.split(
      /(?:,\s*|\s+and\s+)(?=(?:(?:our|the|a|approved|final|new)\s+)*(?:budget|deadline|launch|timeline|due|go live|we (?:want|need|hope) to launch)\b)/i,
    ),
  );
  for (let clause of clauses) {
    clause = clause.trim();
    const values = clause.match(money ? amounts : dates) || [];
    const standalone =
      values.length &&
      /^(?:by |on )?$/i.test(clause.split(values[0])[0].trimStart()) &&
      !/\b(?:per|each|monthly|deposit|subscription|price|costs?|ticket|unit|product|invoice|meeting)\b/i.test(
        clause,
      );
    if (!keyword.test(clause) && !standalone) continue;
    const keys = values.map(money ? moneyKey : dayKey);
    const remainder = clause.replace(money ? amounts : dates, "VALUE");
    // Ignore incidental mentions of budget and launch.
    if (
      !values.length &&
      /\b(?:if the budget|budget allows|over budget|launch party|due to)\b/i.test(
        clause,
      )
    )
      continue;
    const range =
      /\bbetween\b.*\band\b|VALUE\s*(?:[-–—]|to\b|through\b)|\b\d[\d,]*\s*(?:[-–—]|to)\s*VALUE/i.test(
        remainder,
      );
    const definite =
      keys.length === 1 &&
      keys[0] != null &&
      !range &&
      !tentative.test(remainder) &&
      !(
        money &&
        /\b(?:per (?:month|week|day|item|unit)|each|monthly|deposit|product price)\b/i.test(
          remainder,
        )
      ) &&
      clause.length <= 500;
    const correction = money
      ? /\b(?:(?:new|corrected|revised|updated|final|confirmed)\s+(?:project\s+)?budget|budget (?:has )?(?:changed|increased|revised|updated|reduced|is now)|correction:|instead)\b/i.test(
          clause,
        )
      : /\b(?:(?:new|corrected|revised|updated|final|confirmed)\s+(?:deadline|launch date|due date)|deadline (?:has )?(?:changed|moved|updated|is now)|correction:|instead)\b/i.test(
          clause,
        );
    if (definite && correction) {
      choices.clear();
      hits.length = 0;
    }
    if (!range)
      keys.forEach((key, i) => {
        if (key != null) choices.set(key, values[i]);
      });
    hits.push({
      evidence: clause.slice(0, 500),
      status: definite ? "confirmed" : "unclear",
      value: values.length === 1 ? values[0] : undefined,
      range,
    });
  }
  if (!hits.length) return null;
  if (choices.size > 1)
    return {
      status: "unclear",
      evidence: hits[0].evidence,
      conflict: [...choices.values()].slice(0, 4),
    };
  return hits.find((h) => h.status === "unclear") || hits.at(-1);
}
