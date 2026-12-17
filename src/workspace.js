// Share only the explicitly reviewed questionnaire or reply. URL fragments
// stay on the recipient's device and do not form part of the HTTP request.
const maxLink = 24000;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
export function encodeLink(base, item) {
  const raw = new TextEncoder().encode(JSON.stringify(item));
  if (raw.length > maxLink)
    throw Error("Shorten the text before creating a link.");
  const encoded = btoa(String.fromCharCode(...raw))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  const link = base + "#brief/" + encoded;
  if (link.length > maxLink)
    throw Error("Shorten the text before creating a link.");
  return link;
}
export function decodeLink(hash) {
  if (!hash.startsWith("#brief/")) return null;
  try {
    if (hash.length > maxLink) throw Error();
    const binary = atob(
      hash.slice(7).replaceAll("-", "+").replaceAll("_", "/"),
    );
    const { id, version, questions, answers } = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))),
    );
    if (
      !uuid.test(id) ||
      !uuid.test(version) ||
      !Array.isArray(questions) ||
      !questions.length ||
      questions.length > 30 ||
      !questions.every(
        (q) => typeof q === "string" && q.trim() && q.length <= 600,
      )
    )
      throw Error();
    if (
      answers !== undefined &&
      (!Array.isArray(answers) ||
        answers.length !== questions.length ||
        !answers.every((a) => typeof a === "string" && a.length <= 1500) ||
        !answers.some((a) => a.trim()) ||
        answers.join("\n").length > 6000)
    )
      throw Error();
    return { id, version, questions, answers };
  } catch {
    return { invalid: true };
  }
}
export function questionsFor(review) {
  const questions = review.questions
    .split("\n")
    .map((q) => q.trim())
    .filter(Boolean);
  if (
    questions.length > 30 ||
    !questions.length ||
    questions.some((q) => q.length > 600)
  )
    throw Error("Use 1–30 questions of up to 600 characters each.");
  return { id: review.id, version: review.version, questions };
}
export function snapshot(review) {
  const { history, updated, draftAnswers, ...current } = review;
  return { ...current, recorded: Date.now() };
}
export function archive(review) {
  if (!review) return [];
  return [snapshot(review), ...(review.history || [])].slice(0, 20);
}
export function diffFields(before, after) {
  if (!before) return [];
  const fields = new Set([...before, ...after].map((item) => item.field));
  const state = (items, field) => {
    const group = items.filter((r) => r.field === field);
    if (group.some((x) => x.status === "unclear")) return "unclear";
    if (!group.length || group.some((x) => x.status === "missing"))
      return "missing";
    return "confirmed";
  };
  return Array.from(fields)
    .map((field) => {
      const from = state(before, field),
        to = state(after, field);
      const values = (items) =>
        items
          .filter((r) => r.field === field)
          .map((r) => r.evidence)
          .sort()
          .join("\n");
      return { field, from, to, edited: values(before) !== values(after) };
    })
    .filter((x) => x.edited || x.from !== x.to);
}
export function formatReply({ questions, answers }) {
  return questions
    .flatMap((q, i) =>
      answers[i].trim() ? [q + "\n" + answers[i].trim()] : [],
    )
    .join("\n\n");
}
