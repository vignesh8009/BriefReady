import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Sparkles,
  FileText,
  Check,
  Copy,
  RefreshCw,
  ChevronRight,
  MessageSquare,
  CircleHelp,
  Search,
  MessageCircle,
  CheckCircle2,
  Download,
  Mail,
  ShieldCheck,
} from "lucide-react";
import "./style.css";
const sample =
  "We need a modern e-commerce website for our handmade skincare brand. Customers should be able to browse products, create an account and pay online. We want to launch quickly. We have a logo but need help with the rest of the content.";
const examples = {
  Website: sample,
  App: "We need a mobile app for our fitness studio. Members should be able to see class schedules, book a session, and get reminders. It should be easy to use, and we'd like to launch soon.",
  Branding:
    "We are opening a neighbourhood coffee shop and need a warm, modern brand identity. Please create a logo and packaging direction. We have a name but need help with colours and messaging.",
};
function App() {
  const [request, setRequest] = useState(""),
    [answers, setAnswers] = useState(""),
    [provider, setProvider] = useState("demo"),
    [result, setResult] = useState(null),
    [brief, setBrief] = useState(""),
    [checklist, setChecklist] = useState([]),
    [questions, setQuestions] = useState(""),
    [analyzedInput, setAnalyzedInput] = useState({ request: "", answers: "" }),
    [selectedEvidence, setSelectedEvidence] = useState(null),
    [hasEdits, setHasEdits] = useState(false),
    [loading, setLoading] = useState(false),
    [loadingStep, setLoadingStep] = useState(0),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [health, setHealth] = useState({}),
    [healthChecked, setHealthChecked] = useState(false);
  const evidenceRef = useRef(null);
  const resultsRef = useRef(null);
  const providerChosen = useRef(false);
  useEffect(() => {
    if (!loading) {
      setLoadingStep(0);
      return;
    }
    const timer = setInterval(
      () => setLoadingStep((step) => Math.min(step + 1, 2)),
      3500,
    );
    return () => clearInterval(timer);
  }, [loading]);
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((x) => {
        setHealth(x.providers);
        if (x.providers.gemini && !providerChosen.current)
          setProvider("gemini");
        setHealthChecked(true);
      })
      .catch(() => setHealthChecked(true));
  }, []);
  async function analyze() {
    if (
      result &&
      hasEdits &&
      !window.confirm(
        "A new analysis will replace your edited brief, checklist and questions. Continue?",
      )
    )
      return;
    setError("");
    setLoading(true);
    try {
      let r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request, clarifications: answers, provider }),
      });
      let j = await r.json();
      if (!r.ok) throw Error(j.error);
      setResult(j);
      setBrief(j.data.summary);
      setChecklist(
        j.data.deliverables.map((text) => ({ text, checked: false })),
      );
      setQuestions(j.data.questions.join("\n"));
      setAnalyzedInput({ request, answers });
      setSelectedEvidence(null);
      setHasEdits(false);
      setNotice(
        j.fallback
          ? `The selected provider was unavailable; ${j.provider} completed this analysis.`
          : "",
      );
    } catch (e) {
      setError(e.message || "Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Copied to clipboard.");
    } catch {
      setNotice("Copy failed. Select and copy the text manually.");
    }
  }
  function chooseExample(text) {
    if (
      request.trim() &&
      request !== text &&
      !window.confirm("Replace the current request with this example?")
    )
      return;
    setRequest(text);
  }
  function downloadMarkdown() {
    const content = `# Project brief\n\n${brief}\n\n## Deliverables\n\n${checklist.map((item) => `- [${item.checked ? "x" : " "}] ${item.text}`).join("\n")}\n\n## Questions for the client\n\n${questions
      .split("\n")
      .filter(Boolean)
      .map((q) => `- ${q}`)
      .join("\n")}\n`;
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/markdown;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "briefready-project-brief.md";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Markdown downloaded.");
  }
  const emailQuestions = `Hi,\n\nThanks for sharing your project. To make sure the brief reflects what you need, could you clarify the following?\n\n${questions
    .split("\n")
    .filter((q) => q.trim())
    .map((q, i) => `${i + 1}. ${q}`)
    .join("\n")}\n\nThank you!`;
  const groups = ["confirmed", "unclear", "missing"];
  const resultIsStale =
    result &&
    (request !== analyzedInput.request || answers !== analyzedInput.answers);
  const countFor = (group) =>
    result?.data.requirements.filter((r) => r.status === group).length || 0;
  function highlight(text, origin) {
    const quotes =
      selectedEvidence?.origin === origin ? [selectedEvidence.evidence] : [];
    if (!quotes.length) return text;
    const pattern = new RegExp(
      "(" +
        quotes
          .sort((a, b) => b.length - a.length)
          .map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
          .join("|") +
        ")",
      "g",
    );
    return text
      .split(pattern)
      .map((part, i) =>
        quotes.includes(part) ? <mark key={i}>{part}</mark> : part,
      );
  }
  return (
    <div className="app">
      <header>
        <div className="brand">
          <span className="brand-icon">
            <Check size={18} />
          </span>{" "}
          brief<span>ready</span>
          <em> / PROJECT WORKSPACE</em>
        </div>
        <div className="header-right">
          <span className="live-dot" /> MADE FOR BETTER PROJECTS
        </div>
      </header>
      <main>
        <div className="intro">
          <div>
            <div className="eyebrow">
              <Sparkles size={14} /> PROJECT INTAKE, MADE CLEAR
            </div>
            <h1>
              A clearer start for <i>every project.</i>
            </h1>
            <p>
              Turn a client message into an evidence-backed brief, spot what’s
              missing, and know what to ask next.
            </p>
          </div>
        </div>
        <ol className="workflow" aria-label="How BriefReady works">
          <li>
            <span className="workflow-icon">
              <Search size={16} />
            </span>
            <span>
              <strong>Understand</strong>
              <small>Start with the request</small>
            </span>
          </li>
          <li>
            <span className="workflow-icon">
              <MessageCircle size={16} />
            </span>
            <span>
              <strong>Clarify</strong>
              <small>Find what’s missing</small>
            </span>
          </li>
          <li>
            <span className="workflow-icon">
              <CheckCircle2 size={16} />
            </span>
            <span>
              <strong>Align</strong>
              <small>Share a clear brief</small>
            </span>
          </li>
        </ol>
        <div className="workspace">
          <div className="input-column">
            <section className="card input-card">
              <div className="card-head">
                <div>
                  <div className="step">STEP 01 · ADD CONTEXT</div>
                  <h2>What did your client ask for?</h2>
                  <p>
                    Paste their message as written. We’ll help you untangle it.
                  </p>
                </div>
                <FileText className="head-icon" size={20} />
              </div>
              <label htmlFor="request">
                Client request{" "}
                <span>{request.length.toLocaleString()} / 12,000</span>
              </label>
              <textarea
                id="request"
                maxLength={12000}
                value={request}
                onChange={(e) => setRequest(e.target.value)}
                placeholder="Paste a client message here, or choose an example below…"
                aria-describedby="request-help"
              />
              <div className="example-row" aria-label="Example requests">
                <span>Try an example</span>
                {Object.entries(examples).map(([name, text]) => (
                  <button
                    type="button"
                    className="example-chip"
                    key={name}
                    onClick={() => chooseExample(text)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              <p className="privacy-cue">
                <ShieldCheck size={15} aria-hidden="true" />
                {provider === "demo"
                  ? "Demo mode uses rules, not AI."
                  : "Gemini processes this text externally. Avoid sensitive information."}
              </p>
              <button
                className="primary"
                disabled={loading || request.trim().length < 10}
                onClick={analyze}
              >
                {loading ? "Analyzing your request…" : "Create my brief"}{" "}
                <ArrowRight size={17} />
              </button>
              <p className="cta-help" id="request-help">
                {request.trim().length < 10
                  ? "Paste a request of at least 10 characters to begin."
                  : "Ready to review. You can edit everything afterwards."}
              </p>
              <fieldset className="mode-picker">
                <legend>Review method</legend>
                <div className="segments">
                  <label>
                    <input
                      type="radio"
                      name="provider"
                      value="gemini"
                      checked={provider === "gemini"}
                      disabled={!health.gemini}
                      onChange={() => {
                        providerChosen.current = true;
                        setProvider("gemini");
                      }}
                    />
                    <span>✦ Gemini AI</span>
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="provider"
                      value="demo"
                      checked={provider === "demo"}
                      onChange={() => {
                        providerChosen.current = true;
                        setProvider("demo");
                      }}
                    />
                    <span>Demo · no AI</span>
                  </label>
                </div>
                {!healthChecked ? (
                  <small>Checking AI availability…</small>
                ) : (
                  !health.gemini && (
                    <small>
                      Gemini is unavailable; demo uses simple rules.
                    </small>
                  )
                )}
              </fieldset>
              <p className="privacy">
                <ShieldCheck size={17} aria-hidden="true" />
                <span>
                  {provider === "demo"
                    ? "Demo uses simple rules and does not send your request to an AI provider."
                    : "Your request is sent to Gemini, an external AI provider. Do not include secrets or personal information. Provider retention depends on its terms and configuration."}
                </span>
              </p>
              {loading && (
                <div
                  className="progress-panel"
                  role="status"
                  aria-live="polite"
                >
                  <strong>Preparing your review</strong>
                  <span>Working through these steps; timing may vary.</span>
                  <ol>
                    {[
                      "Reading request",
                      "Finding gaps",
                      "Drafting questions",
                    ].map((step, i) => (
                      <li
                        key={step}
                        className={i === loadingStep ? "current" : ""}
                      >
                        <span>{i + 1}</span>
                        {step}
                        {i === loadingStep ? "…" : ""}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
            </section>
            {result && (
              <aside className="review-sidebar" aria-label="Review guide">
                <div className="sidebar-header">
                  <div>
                    <span className="step">YOUR REVIEW</span>
                    <h2>Keep the context close.</h2>
                  </div>
                  <span className="sidebar-score">{result.score}%</span>
                </div>
                <p className="sidebar-note">
                  {result.data.readiness.confirmed} of{" "}
                  {result.data.readiness.total} intake fields confirmed
                </p>
                <div className="sidebar-source">
                  <span>ORIGINAL REQUEST</span>
                  <p>{analyzedInput.request}</p>
                  <a href="#source-evidence">
                    View full request and evidence ↓
                  </a>
                </div>
                <nav
                  className="sidebar-links"
                  aria-label="Jump to review sections"
                >
                  <a href="#confirmed">
                    <span>
                      <i className="sidebar-dot confirmed" />
                      Confirmed
                    </span>
                    <strong>{countFor("confirmed")}</strong>
                  </a>
                  <a href="#unclear">
                    <span>
                      <i className="sidebar-dot unclear" />
                      Unclear
                    </span>
                    <strong>{countFor("unclear")}</strong>
                  </a>
                  <a href="#missing">
                    <span>
                      <i className="sidebar-dot missing" />
                      Missing
                    </span>
                    <strong>{countFor("missing")}</strong>
                  </a>
                </nav>
                <div className="sidebar-actions">
                  <a href="#brief">
                    Edit the brief <span aria-hidden="true">↗</span>
                  </a>
                  <a href="#clarify">
                    Add client answers <span aria-hidden="true">↗</span>
                  </a>
                </div>
                <p className="sidebar-foot">
                  Review each detail with your client before committing.
                </p>
              </aside>
            )}
          </div>
          <section className="card output-card">
            <div className="card-head">
              <div>
                <div className="step">STEP 02 · REVIEW & REFINE</div>
                <h2>
                  {result ? "Your project review" : "Your brief, at a glance"}
                </h2>
                <p>
                  {result
                    ? "Review the evidence, then make the brief your own."
                    : "A structured starting point for your next client conversation."}
                </p>
              </div>
              <span className="output-badge">
                {result ? "REVIEW READY" : "READY WHEN YOU ARE"}
              </span>
            </div>
            {!result ? (
              <div
                className="sample-preview"
                aria-label="Illustrative sample output"
              >
                <div className="preview-intro">
                  <span className="preview-tag">SAMPLE PREVIEW</span>
                  <span>Here’s what your review could look like.</span>
                </div>
                <div className="preview-card">
                  <div className="preview-icon confirmed-icon">
                    <Check size={16} />
                  </div>
                  <div>
                    <strong>Confirmed details</strong>
                    <p>Website with account sign-in</p>
                    <blockquote>“create an account”</blockquote>
                  </div>
                </div>
                <div className="preview-card">
                  <div className="preview-icon question-icon">
                    <MessageCircle size={16} />
                  </div>
                  <div>
                    <strong>Questions to ask</strong>
                    <p>What is the target launch date?</p>
                  </div>
                </div>
                <div className="preview-card preview-brief">
                  <div className="preview-icon brief-icon">
                    <FileText size={16} />
                  </div>
                  <div>
                    <strong>Your editable brief</strong>
                    <p>
                      A website with account sign-in. Timeline and budget to be
                      confirmed.
                    </p>
                  </div>
                </div>
                <p className="preview-foot">
                  Illustrative example only. Your results will be based on your
                  request.
                </p>
              </div>
            ) : (
              <div className="results" ref={resultsRef}>
                <div className="print-only">
                  <h1>BriefReady · Project brief</h1>
                  <p>Review with your client before sharing or committing.</p>
                  <h2>Project brief</h2>
                  <div>{brief}</div>
                  <h2>Deliverables</h2>
                  <div>
                    {checklist
                      .map((item) => `${item.checked ? "☑" : "☐"} ${item.text}`)
                      .join("\n") || "No confirmed deliverables."}
                  </div>
                  <h2>Questions for the client</h2>
                  <div>{questions || "No questions listed."}</div>
                </div>
                {resultIsStale && (
                  <div className="stale-notice" role="status">
                    Your input has changed since this review. Run the analysis
                    again to update the results.
                  </div>
                )}
                <div className="result-top">
                  <div>
                    <div className="step">READINESS SCORE</div>
                    <div className="score">
                      {result.score}
                      <small>%</small>
                    </div>
                    <p>
                      <strong>
                        {result.data.readiness.confirmed} of{" "}
                        {result.data.readiness.total} intake fields confirmed.
                      </strong>{" "}
                      Unclear or missing fields do not count. This measures
                      completeness, not AI confidence.
                    </p>
                  </div>
                  <div
                    className="score-ring"
                    style={{
                      background: `conic-gradient(#658b72 ${result.score}%, #e8ede7 0)`,
                    }}
                  >
                    <div>{result.score}%</div>
                  </div>
                </div>
                <div className="mode">
                  {result.provider === "demo"
                    ? "DEMO · RULE-BASED"
                    : `AI ANALYSIS · ${result.provider.toUpperCase()}`}
                </div>
                <nav className="result-nav" aria-label="Review sections">
                  {groups.map((g) => (
                    <a href={`#${g}`} className={`nav-card ${g}`} key={g}>
                      <span>{g[0].toUpperCase() + g.slice(1)}</span>
                      <strong>{countFor(g)}</strong>
                    </a>
                  ))}
                  <a className="nav-link" href="#brief">
                    Jump to editable brief ↓
                  </a>
                </nav>
                <div
                  className="source"
                  id="source-evidence"
                  ref={evidenceRef}
                  tabIndex={-1}
                >
                  <strong>ORIGINAL REQUEST</strong>
                  <p>{highlight(analyzedInput.request, "request")}</p>
                  {analyzedInput.answers.trim() && (
                    <>
                      <strong>CLIENT CLARIFICATIONS</strong>
                      <p>{highlight(analyzedInput.answers, "clarification")}</p>
                    </>
                  )}
                  <small>
                    Select an evidence quote below to highlight it.
                    Clarifications are separate from the original request. Exact
                    matches do not guarantee correct interpretation.
                  </small>
                </div>
                {groups.map((g) => (
                  <div className="group" id={g} key={g}>
                    <h3>
                      <span className={"status " + g} />
                      {g[0].toUpperCase() + g.slice(1)}{" "}
                      <small>
                        {
                          result.data.requirements.filter((r) => r.status === g)
                            .length
                        }
                      </small>
                    </h3>
                    {result.data.requirements
                      .filter((r) => r.status === g)
                      .map((r, i) => (
                        <div className="requirement" key={i}>
                          <strong>{r.title}</strong>
                          <p>{r.detail}</p>
                          {r.evidence && (
                            <button
                              className="evidence-button"
                              onClick={() => {
                                setSelectedEvidence({
                                  evidence: r.evidence,
                                  origin: r.origin,
                                });
                                evidenceRef.current?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "center",
                                });
                                evidenceRef.current?.focus({
                                  preventScroll: true,
                                });
                              }}
                            >
                              “{r.evidence}” ·{" "}
                              {r.origin === "request"
                                ? "Original request"
                                : "Client clarification"}
                            </button>
                          )}
                          {!r.evidence && r.status === "unclear" && (
                            <p>
                              Evidence unavailable — verify with the client.
                            </p>
                          )}
                        </div>
                      ))}
                  </div>
                ))}
                <div className="section-title" id="brief">
                  <h3>Editable project brief</h3>
                  <button className="text-button" onClick={() => copy(brief)}>
                    <Copy size={14} /> Copy brief
                  </button>
                </div>
                <p className="editor-hint">
                  Make changes here before sharing. Your edits stay in this
                  browser until you refresh.
                </p>
                <textarea
                  aria-label="Editable project brief"
                  value={brief}
                  onChange={(e) => {
                    setBrief(e.target.value);
                    setHasEdits(true);
                  }}
                />
                <div className="export-actions">
                  <button
                    className="outline-button"
                    type="button"
                    onClick={downloadMarkdown}
                  >
                    <Download size={15} /> Download Markdown
                  </button>
                  <button
                    className="outline-button"
                    type="button"
                    onClick={() => window.print()}
                  >
                    <FileText size={15} /> Print / Save PDF
                  </button>
                </div>
                <div className="section-title">
                  <h3>Deliverables checklist</h3>
                  <button
                    className="text-button"
                    onClick={() =>
                      copy(
                        checklist
                          .map((x) => (x.checked ? "☑ " : "☐ ") + x.text)
                          .join("\n"),
                      )
                    }
                  >
                    <Copy size={14} /> Copy checklist
                  </button>
                </div>
                {checklist.length ? (
                  checklist.map((x, i) => (
                    <div className="checkline" key={i}>
                      <input
                        aria-label={`Mark deliverable ${i + 1} complete`}
                        type="checkbox"
                        checked={x.checked}
                        onChange={(e) => {
                          setHasEdits(true);
                          setChecklist(
                            checklist.map((item, n) =>
                              n === i
                                ? { ...item, checked: e.target.checked }
                                : item,
                            ),
                          );
                        }}
                      />{" "}
                      <input
                        aria-label={`Edit deliverable ${i + 1}`}
                        value={x.text}
                        onChange={(e) => {
                          setHasEdits(true);
                          setChecklist(
                            checklist.map((item, n) =>
                              n === i
                                ? { ...item, text: e.target.value }
                                : item,
                            ),
                          );
                        }}
                      />
                    </div>
                  ))
                ) : (
                  <p>No deliverables identified yet.</p>
                )}
                <div className="section-title">
                  <h3>Questions for your client</h3>
                  <button
                    className="text-button"
                    onClick={() =>
                      copy(
                        questions
                          .split("\n")
                          .filter(Boolean)
                          .map((x, i) => `${i + 1}. ${x}`)
                          .join("\n"),
                      )
                    }
                  >
                    <Mail size={14} /> Copy questions
                  </button>
                </div>
                <textarea
                  aria-label="Edit client questions, one per line"
                  value={questions}
                  onChange={(e) => {
                    setQuestions(e.target.value);
                    setHasEdits(true);
                  }}
                />
                <button
                  className="outline-button email-button"
                  type="button"
                  onClick={() => copy(emailQuestions)}
                >
                  <Mail size={15} /> Copy questions as email
                </button>
                <div className="clarify" id="clarify">
                  <div className="step">03 / CLOSE THE LOOP</div>
                  <h3>Got answers? Make the brief better.</h3>
                  <p>
                    Add the client's clarifications and run the analysis again.
                    Regenerating replaces your edited brief, checklist and
                    questions; copy them first if needed.
                  </p>
                  <label htmlFor="answers">CLIENT ANSWERS</label>
                  <textarea
                    id="answers"
                    maxLength={6000}
                    value={answers}
                    onChange={(e) => setAnswers(e.target.value)}
                    placeholder="Paste their answers here…"
                  />
                  <button
                    className="secondary"
                    onClick={analyze}
                    disabled={loading || !answers.trim()}
                  >
                    <RefreshCw size={15} />{" "}
                    {loading ? "Updating…" : "Regenerate brief"}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
        {notice && (
          <div className="notice" role="status">
            {notice} <button onClick={() => setNotice("")}>×</button>
          </div>
        )}
        <footer>
          <span>© BRIEFREADY</span>
          <span>LESS GUESSWORK. BETTER WORK.</span>
          <span>MADE FOR THE WORK BEFORE THE WORK ↗</span>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
