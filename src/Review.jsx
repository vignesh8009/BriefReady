import React, { useEffect, useRef, useState } from "react";
import { History } from "lucide-react";
import { ShareActions, Timeline, Changes } from "./Sharing";
import { formatReply } from "./workspace";
import { FieldSlots, ScoreRing, SourceThread, Stamps } from "./ReviewMotion";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  CircleDashed,
  CircleHelp,
  ClipboardList,
  Copy,
  Download,
  FileText,
  Mail,
  MessageCircle,
  Plus,
  Printer,
  Quote,
  RefreshCw,
  ScanSearch,
  Trash2,
} from "lucide-react";

const sections = [
  ["Requirements", ScanSearch],
  ["Brief & tasks", FileText],
  ["Questions", MessageCircle],
  ["History", History],
];
const groups = [
  ["confirmed", CheckCircle2],
  ["unclear", CircleHelp],
  ["missing", CircleDashed],
  ["out of scope", ClipboardList],
];
function Source({ text, label, quote }) {
  const start = quote ? text.indexOf(quote) : -1;
  return (
    <div className="source">
      <h3>{label}</h3>
      <p>
        {start < 0 ? (
          text
        ) : (
          <>
            {text.slice(0, start)}
            <mark>{quote}</mark>
            {text.slice(start + quote.length)}
          </>
        )}
      </p>
    </div>
  );
}
function ConfirmDecisions({ review, answers, resolveAnswers, disabled, pick, picked }) {
  const { requirements, conflicts = [] } = review.result.data;
  const [values, setValues] = useState({});
  const [active, show] = useState(false);
  const open = ["Budget", "Timeline"].filter((f) =>
    requirements.some((r) => r.field === f && r.status !== "confirmed"),
  );
  if (!open.length) return null;
  const patches = open.flatMap((f) =>
    values[f]?.trim()
      ? [
          "Confirmed " +
            (f === "Budget" ? "budget" : "deadline") +
            ": " +
            values[f].trim(),
        ]
      : [],
  );
  const combined = [answers, ...patches].filter(Boolean).join("\n");
  return (
    <div className={"decisions" + (conflicts.length ? " warn" : "")}>
      <div className="decision-title">
        <h3>
          <CircleHelp size={18} />
          {conflicts.length ? "Conflicting details" : "Open decisions"}
        </h3>
        <button
          disabled={disabled}
          aria-expanded={active}
          onClick={() => show(!active)}
        >
          {active ? "Close" : "Add client answer"}
          {active ? null : <ArrowRight />}
        </button>
      </div>
      {conflicts.map((c) => (
        <div key={c.field} className="choices">
          <strong>{c.field}</strong>
          <div className={"tension" + (c.values?.length === 2 ? " paired" : "")}>
          {requirements
            .filter((r) => r.field === c.field && r.evidence)
            .map((r) => (
              <button
                className="quote conflict-card"
                key={r.evidence}
                aria-pressed={picked?.field === r.field && picked?.evidence === r.evidence}
                onClick={(e) => pick({ ...r, anchor: e.currentTarget })}
              >
                <Quote />
                {r.evidence}
              </button>
            ))}
          </div>
        </div>
      ))}
      {!active && (
        <p>
          {conflicts.length
            ? "Select an amount or date to check the source."
            : "Confirm the " +
              open
                .map((f) => (f === "Budget" ? "budget" : "deadline"))
                .join(" and ") +
              " when the client replies."}
        </p>
      )}
      {active && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!disabled && patches.length && combined.length <= 6000)
              resolveAnswers(combined);
          }}
        >
          <p>
            Enter only what the client confirmed. Leave other answers blank.
            Updating runs the current review method again.
          </p>
          <div className="decision-fields">
            {open.map((f) => (
              <label key={f}>
                {f === "Budget" ? "Approved budget" : "Final deadline"}
                <input
                  value={values[f] || ""}
                  maxLength={150}
                  disabled={disabled}
                  onChange={(e) =>
                    setValues({ ...values, [f]: e.target.value })
                  }
                  placeholder={
                    f === "Budget"
                      ? "Amount and currency"
                      : "Day, month and year"
                  }
                />
              </label>
            ))}
          </div>
          {combined.length > 6000 && (
            <p role="alert">Shorten the client answers to 6,000 characters.</p>
          )}
          <button
            type="submit"
            className="primary"
            disabled={disabled || !patches.length || combined.length > 6000}
          >
            {disabled ? "Updating…" : "Update brief"} <RefreshCw />
          </button>
        </form>
      )}
    </div>
  );
}
function Evidence({ review, answers, resolveAnswers, disabled }) {
  const [onlyOpen, filter] = useState(false);
  const [picked, setPicked] = useState(null);
  const source = useRef();
  const { requirements } = review.result.data;
  useEffect(() => {
    if (picked) {
      const mark = source.current.querySelector("mark");
      if (mark)
        mark.scrollIntoView({
          block: "center",
          behavior: document.documentElement.hasAttribute("data-still") ||
            window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "instant"
            : "smooth",
        });
      source.current.focus({ preventScroll: true });
    }
  }, [picked]);
  return (
    <>
      <div className="evidence-lane">
      <div ref={source} className="source-box" tabIndex={-1}>
        <Source
          text={review.request}
          label="Original request"
          quote={picked?.origin === "request" ? picked.evidence : null}
        />
        {review.answers.trim() && (
          <Source
            text={review.answers}
            label="Client answers"
            quote={picked?.origin === "clarification" ? picked.evidence : null}
          />
        )}
      </div>
      <p className="hint">
        Select any quote to highlight it in the original text.
      </p>
      <ConfirmDecisions
        {...{ review, answers, resolveAnswers, disabled }}
        pick={setPicked}
        picked={picked}
      />
      <SourceThread selection={picked} source={source} />
      </div>
      <div className="filter-bar">
        <button aria-pressed={!onlyOpen} onClick={() => filter(false)}>
          All details
        </button>
        <button aria-pressed={onlyOpen} onClick={() => filter(true)}>
          Needs review
        </button>
      </div>
      {onlyOpen && requirements.every((r) => r.status === "confirmed") && (
        <p className="hint">All eight fields are confirmed.</p>
      )}
      {groups.map(([name, Icon]) => {
        if (onlyOpen && ["confirmed", "out of scope"].includes(name))
          return null;
        const items =
          name === "out of scope"
            ? review.result.data.exclusions || []
            : requirements.filter(
                (r) =>
                  r.status === name &&
                  !review.result.data.conflicts?.some(
                    (c) => c.field === r.field,
                  ),
              );
        if (!items.length) return null;
        return (
          <div className={"group " + name} key={name}>
            <h3>
              <Icon size={19} />
              {name}
              <span>{items.length}</span>
            </h3>
            {items.map((r, i) => (
              <div className="requirement" key={i}>
                {!r.excluded && <strong>{r.title}</strong>}
                {r.status === "unclear" && <p>{r.detail}</p>}
                {r.evidence && (
                  <button
                    className="quote"
                    aria-pressed={
                      picked?.evidence === r.evidence &&
                      picked?.origin === r.origin
                    }
                    onClick={() => setPicked({ ...r })}
                  >
                    <Quote size={14} />
                    <span>{r.evidence}</span>
                    {r.origin === "clarification" && (
                      <small>Client answer</small>
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>
        );
      })}
    </>
  );
}
export default function Review({
  meter,
  fresh,
  lights,
  celebrate,
  review,
  update,
  previous,
  notify,
  back,
  save,
  saved,
  answers,
  setAnswers,
  analyze,
  resolveAnswers,
  busy,
  picker,
  status,
  requestChanged,
  restore,
  acceptReply,
  startTab,
  exchange,
}) {
  const [tab, setTab] = useState(startTab);
  const { brief, checklist, questions, result } = review;
  const { confirmed, total } = result.data.readiness;
  const fields = Array.from(
    new Set(result.data.requirements.map((r) => r.field)),
  );
  const questionsList = questions
    .split("\n")
    .map((q) => q.trim())
    .filter(Boolean);
  const numbered = questionsList.map((q, i) => i + 1 + ". " + q).join("\n");
  const email =
    "Hi,\n\nThanks for sharing your project. Could you clarify the following before we finalise the brief?\n\n" +
    numbered +
    "\n\nThank you!";
  const tasks = checklist
    .filter((x) => x.text.trim())
    .map((x) => (x.checked ? "- [x] " : "- [ ] ") + x.text)
    .join("\n");
  const edit = (changes) => update({ ...changes, edited: true });
  function go(index) {
    setTab(index);
    window.scrollTo(0, 0);
  }
  function download() {
    const text =
      "# Project brief\n\n" +
      brief +
      "\n\n## Deliverables\n\n" +
      (tasks || "No deliverables yet.") +
      "\n\n## Questions for the client\n\n" +
      (numbered || "No questions left.") +
      "\n";
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "briefready-project-brief.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      notify("Copied to clipboard.");
    } catch {
      notify("Copy unavailable. Select the text and copy it manually.");
    }
  }
  return (
    <main className="wrap review">
      <div className="row split review-head">
        <button disabled={busy} onClick={back}>
          <ArrowLeft size={16} /> Edit request
        </button>
        <button className="outline" disabled={busy || saved} onClick={save}>
          {saved ? <Check /> : <Bookmark />}
          {saved ? "Saved" : "Save brief"}
        </button>
      </div>
      <div className="review-layout">
        <aside className={"panel summary" + (fresh ? " arrived" : "")}>
          <div className="row split">
            <h2>Brief readiness</h2>
          </div>
          <ScoreRing {...{ meter, lights, celebrate }} score={result.score} />
          <strong>
            {confirmed} of {total} fields confirmed
          </strong>
          <FieldSlots lights={lights} />
          {previous !== null && (
            <p className="delta">
              {previous === result.score ? (
                "Score unchanged"
              ) : (
                <>
                  Previously {previous}% · {result.score > previous ? "+" : ""}
                  {result.score - previous} points
                </>
              )}
            </p>
          )}
          <p className="hint">
            This score measures completeness. Unclear or missing details keep a
            field open.
          </p>
          <details className="score-fields">
            <summary>How is this calculated?</summary>
            <ul>
              {fields.map((field) => {
                const items = result.data.requirements.filter(
                  (r) => r.field === field,
                );
                const resolved = items.every((r) => r.status === "confirmed");
                return (
                  <li key={field} className={resolved ? "done" : ""}>
                    {resolved ? (
                      <CheckCircle2 size={15} />
                    ) : (
                      <CircleDashed size={15} />
                    )}{" "}
                    {field} <span>{resolved ? "1" : "0"} / 1</span>
                  </li>
                );
              })}
            </ul>
          </details>
          <small className="badge">
            {result.provider === "demo"
              ? "Demo · rule-based"
              : result.provider === "gemini"
                ? "Gemini AI"
                : "Previous AI review"}
          </small>
          <button className="primary" onClick={() => go(tab === 1 ? 2 : 1)}>
            {tab === 1 ? "Review questions" : "Edit project brief"}
            <ArrowRight />
          </button>
        </aside>
        <section className="panel detail">
          <nav className="tabs" aria-label="Review sections">
            {sections.map(([label, Icon], i) => (
              <button
                aria-pressed={tab === i}
                key={label}
                onClick={() => go(i)}
              >
                <Icon size={17} />
                {label}
              </button>
            ))}
          </nav>
          {requestChanged && (
            <p className="error">
              This review still uses the earlier request. Choose Edit request
              and update your brief before sharing.
            </p>
          )}
          {tab !== 2 && answers !== review.answers && (
            <p className="error">
              Client answers have changed. Regenerate from Questions to include
              them.
            </p>
          )}
          <div key={tab} className="tab-body">
            {tab === 0 && (
              <>
                <Changes before={review.history?.[0]} review={review} />
                {fresh && <Stamps review={review} />}
                <Evidence
                  {...{ review, answers, resolveAnswers }}
                  disabled={busy || requestChanged}
                />
                <button className="outline" onClick={() => go(2)}>
                  Review client questions <ArrowRight />
                </button>
              </>
            )}
            {tab === 3 && <Timeline {...{ review, restore, busy }} />}
            {tab === 1 && (
              <>
                <div className="row split">
                  <h2>Project brief</h2>
                  <button disabled={!brief.trim()} onClick={() => copy(brief)}>
                    <Copy />
                    Copy brief
                  </button>
                </div>
                <p className="hint">
                  Edit the wording below. Save to keep a copy in this browser.
                </p>
                <textarea
                  aria-label="Editable project brief"
                  className="editor"
                  disabled={busy}
                  value={brief}
                  onChange={(e) => edit({ brief: e.target.value })}
                />
                <div className="row exports">
                  <button className="outline" onClick={download}>
                    <Download />
                    Download Markdown
                  </button>
                  <button className="outline" onClick={() => window.print()}>
                    <Printer />
                    Print / Save PDF
                  </button>
                </div>
                <div className="row split section-title">
                  <h2>Deliverables</h2>
                  <button disabled={!tasks} onClick={() => copy(tasks)}>
                    <Copy />
                    Copy checklist
                  </button>
                </div>
                {checklist.length === 0 && (
                  <p className="hint">
                    No deliverables yet. Add any agreed items below.
                  </p>
                )}
                {checklist.map((x, i) => (
                  <div className="task" key={i}>
                    <input
                      type="checkbox"
                      disabled={busy}
                      aria-label={"Complete deliverable " + (i + 1)}
                      checked={x.checked}
                      onChange={(e) =>
                        edit({
                          checklist: checklist.map((item, j) =>
                            i === j
                              ? { ...item, checked: e.target.checked }
                              : item,
                          ),
                        })
                      }
                    />
                    <input
                      disabled={busy}
                      aria-label={"Edit deliverable " + (i + 1)}
                      placeholder="Enter a deliverable"
                      value={x.text}
                      onChange={(e) =>
                        edit({
                          checklist: checklist.map((item, j) =>
                            i === j ? { ...item, text: e.target.value } : item,
                          ),
                        })
                      }
                    />
                    <button
                      disabled={busy}
                      aria-label={"Remove deliverable " + (i + 1)}
                      className="square"
                      onClick={() =>
                        edit({ checklist: checklist.filter((_, j) => j !== i) })
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
                <button
                  className="add"
                  disabled={busy}
                  onClick={() =>
                    edit({
                      checklist: [...checklist, { text: "", checked: false }],
                    })
                  }
                >
                  <Plus /> Add deliverable
                </button>
              </>
            )}
            {tab === 2 && (
              <>
                <div className="row split">
                  <h2>Client questions</h2>
                  <button disabled={!numbered} onClick={() => copy(numbered)}>
                    <Copy />
                    Copy questions
                  </button>
                </div>
                <p className="hint">
                  Edit or add questions, one per line. Copy them into an email
                  for your client.
                </p>
                <textarea
                  aria-label="Client questions"
                  className="questions"
                  value={questions}
                  disabled={busy}
                  placeholder="No open questions. Add any further questions here."
                  onChange={(e) => edit({ questions: e.target.value })}
                />
                <button
                  className="link-btn"
                  disabled={!numbered}
                  onClick={() => copy(email)}
                >
                  <Mail />
                  Copy as email
                </button>
                <ShareActions
                  key={questions}
                  {...{ review, saved, save, acceptReply, busy }}
                />
                <h2 className="section-title">
                  <label htmlFor="answers">Client answers</label>
                </h2>
                <p className="hint">
                  Include all current answers here. Regenerating replaces manual
                  edits, so save a copy first.
                </p>
                {exchange && (
                  <details className="change" open>
                    <summary>Imported reply</summary>
                    <p className="history-text">{formatReply(exchange)}</p>
                  </details>
                )}
                <textarea
                  id="answers"
                  disabled={busy}
                  value={answers}
                  maxLength={6000}
                  placeholder="The approved budget is ₹50,000. The launch deadline is 15 January 2027."
                  onChange={(e) => setAnswers(e.target.value)}
                />
                <div className="row split regenerate">
                  {picker}
                  <button
                    className="primary"
                    disabled={busy || !answers.trim() || requestChanged}
                    onClick={analyze}
                  >
                    <RefreshCw size={17} className={busy ? "spin" : ""} />
                    {busy ? "Updating…" : "Regenerate brief"}
                  </button>
                </div>
                <p className="hint">
                  Demo runs in your browser. Gemini AI shares the request and
                  answers with Google.
                </p>
              </>
            )}
          </div>
          {status}
        </section>
      </div>
      <article className="print-only">
        <h1>Project brief</h1>
        <p>{brief}</p>
        <h2>Deliverables</h2>
        <p>{tasks || "No deliverables yet."}</p>
        <h2>Client questions</h2>
        <p>{numbered || "No questions left."}</p>
      </article>
    </main>
  );
}
