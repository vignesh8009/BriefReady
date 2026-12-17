export const sheets = [
  { x: 195, y: 160, w: 243, h: 169, tilt: -12, color: 0x3369f5 },
  { x: 429, y: 88, w: 180, h: 116, tilt: 13, color: 0xffdf88 },
  { x: 422, y: 245, w: 200, h: 115, tilt: 8, color: 0xe4ddff },
];

export function notePose(sheet, i, seconds, pointer) {
  const phase = seconds * 1.45 + i * 2.18;
  const dx = sheet.x - pointer.x, dy = sheet.y - pointer.y;
  const distance = Math.hypot(dx, dy);
  const push = Math.max(0, 1 - distance / 210) ** 2;
  return {
    x: sheet.x + 4 * Math.sin(phase) + 28 * push * dx / (distance + 8),
    y: sheet.y + 6 * Math.cos(phase) + 23 * push * dy / (distance + 8),
    tilt: sheet.tilt + 2 * Math.sin(phase) + 4 * push,
    yaw: 0.09 * Math.cos(phase) - 0.07 * push,
    scale: 1,
  };
}

export function progress(t, from, to) {
  const u = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

// The result clock starts at the response, even if a local review took one frame.
export function flightAt(elapsed, sinceResult) {
  const travel = Math.min(elapsed - 500, sinceResult);
  const unfold = progress(travel, 315, 525);
  return {
    gather: progress(elapsed, 0, 285),
    press: progress(elapsed, 90, 265),
    fold: progress(elapsed, 275, 500) * (1 - unfold),
    fly: progress(travel, 0, 390),
    unfold,
    alpha: 1 - progress(travel, 425, 585),
    arrived: travel >= 585,
  };
}

export function gatherNotes(start, { gather, fold, unfold, fly }) {
  return start.map((p, i) => {
    const angle = gather * 2.7, r = 1 - gather;
    const dx = p.x - 280, dy = p.y - 172;
    return {
      x: 280 + r * (dx * Math.cos(angle) - dy * Math.sin(angle)),
      y: 172 + r * (dy * Math.cos(angle) + dx * Math.sin(angle)),
      tilt: p.tilt * r - 140 * gather - 22 * fold - 36 * fly - 14 * Math.sin(fly * Math.PI) - 4 * unfold,
      yaw: p.yaw * r,
      scale: i ? 1 - progress(gather, 0.38, 1) : 1 - 0.15 * gather,
    };
  });
}

// Fold both nose corners behind the sheet around diagonal hinges.
// Then bend the two wing roots down to form a narrow, shaded keel.
export function foldPoint(x, y, w, h, fold) {
  let u = w / 2 - x, v = Math.abs(y), z = 0;
  // First fold the right-angle corners to the centre line, then fold
  // the new edges in again. One deep fold would cross the opposite wing.
  for (const slope of [1, h / (2 * w)]) {
    const edge = Math.max(0, v - slope * u);
    const fraction = slope === 1 ? progress(fold, 0, .62) : progress(fold, .42, 1);
    const angle = fraction * (Math.PI - 0.035);
    const offset = edge * (1 - Math.cos(angle)) / (1 + slope * slope);
    u += slope * offset;
    v -= offset;
    z -= edge * Math.sin(angle) / Math.sqrt(1 + slope * slope);
  }
  const root = Math.min(Math.abs(v), u * 0.095);
  const bend = fold * 1.32;
  return [
    w / 2 - u + fold * Math.max(0, .28 * u - .95 * Math.abs(v)),
    Math.sign(y) * (v - Math.sign(v) * root * (1 - Math.cos(bend))),
    z + root * Math.sin(bend),
  ];
}
 
// The score itself always comes from the review. These are the eight labels
// in stable positions even if a provider returns requirements in another order.
export const displayFields = [
  "Scope", "Features", "Design", "Audience", "Timeline", "Budget",
  "Content ownership", "Acceptance criteria",
];

export function fieldLights(requirements) {
  return displayFields.map((field) => {
    const rows = requirements.filter(r => r.field === field);
    return rows.length > 0 && rows.every(r => r.status === "confirmed" && r.evidence);
  });
}

export function orbitAt(ms) {
  const u = progress(ms, 0, 910);
  return {
    angle: Math.PI / 2 - u * Math.PI * 2,
    scale: progress(ms, 0, 100) * (1 - progress(ms, 805, 910)),
  };
}

export function resolvedChoices(before, after, readDecision) {
  if (!before || !after) return [];
  return (before.conflicts || []).flatMap(({ field, values }) => {
    if (!values?.length || after.conflicts?.some(c => c.field === field)) return [];
    const answer = after.requirements.find(r =>
      r.field === field && r.status === "confirmed" && r.origin === "clarification"
    );
    if (!answer) return [];
    const value = readDecision(field, answer.evidence)?.value;
    if (!value) return [];
    // Ask the existing money/date parser if the two spellings are equivalent.
    const label = field === "Budget" ? "Budget" : "Deadline";
    const retired = values.filter(old => old !== value &&
      readDecision(field, label + ": " + old + ". " + label + ": " + value)?.conflict
    );
    return [{ field, value, retired }];
  });
}
