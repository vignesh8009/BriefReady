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
} from "lucide-react";
import "./style.css";
const sample =
  "We need a modern e-commerce website for our handmade skincare brand. Customers should be able to browse products, create an account and pay online. We want to launch quickly. We have a logo but need help with the rest of the content.";
function App() {
  const [request, setRequest] = useState(""),
    [answers, setAnswers] = useState(""),
    [provider, setProvider] = useState("demo"),
    [result, setResult] = useState(null),
    [brief, setBrief] = useState(""),
    [checklist, setChecklist] = useState([]),
    [questions, setQuestions] = useState(""),
    [analyzedInput, setAnalyzedInput] = useState({request:"", answers:""}),
    [selectedEvidence, setSelectedEvidence] = useState(null),
    [hasEdits, setHasEdits] = useState(false),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [health, setHealth] = useState({});
  const evidenceRef = useRef(null);
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((x) => {
        setHealth(x.providers);
        if (x.providers.gemini) setProvider("gemini");
      })
      .catch(() => {});
  }, []);
  async function analyze() {
    if (result && hasEdits && !window.confirm('A new analysis will replace your edited brief, checklist and questions. Continue?')) return;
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
      setChecklist(j.data.deliverables.map(text=>({text,checked:false})));
      setQuestions(j.data.questions.join("\n"));
      setAnalyzedInput({request,answers});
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
  const groups = ["confirmed", "unclear", "missing"];
  const resultIsStale = result && (request !== analyzedInput.request || answers !== analyzedInput.answers);
  const countFor = (group) => result?.data.requirements.filter((r) => r.status === group).length || 0;
  function highlight(text,origin) {
    const quotes = selectedEvidence?.origin===origin ? [selectedEvidence.evidence] : [];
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
          <em> / WORKSPACE</em>
        </div>
        <div className="header-right">
          <span className="live-dot" /> YOUR CLARITY WORKSPACE
        </div>
      </header>
      <main>
        <div className="intro">
          <div>
            <div className="eyebrow">
              <Sparkles size={14} /> PROJECT INTAKE, MADE CLEAR
            </div>
            <h1>
              A clearer start for
              <br />
              <i>every project.</i>
            </h1>
            <p>
              Turn a client message into an evidence-backed brief, spot what’s missing, and know what to ask next.
            </p>
          </div>
          <div className="intro-note">
            <span>HOW IT WORKS</span>
            <p>
              From first message to
              <br />
              <strong>a plan you can review.</strong>
            </p>
            <div>
              01 &nbsp; Understand <ChevronRight size={12} /> &nbsp; 02 &nbsp;
              Clarify <ChevronRight size={12} /> &nbsp; 03 &nbsp; Align
            </div>
          </div>
        </div>
        <div className="workspace">
          <section className="card input-card">
            <div className="card-head">
              <div>
                <div className="step">STEP 01 · ADD CONTEXT</div>
                <h2>What did your client ask for?</h2>
                <p>Paste their message as written. We’ll help you untangle it.</p>
              </div>
              <FileText className="head-icon" size={20} />
            </div>
            <label htmlFor="request">
              Client request <span>{request.length.toLocaleString()} / 12,000</span>
            </label>
            <textarea
              id="request"
              maxLength={12000}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              placeholder="“We need a website for our business...”"
            />
            <div className="input-footer">
              <button
                className="text-button"
                onClick={() => setRequest(sample)}
              >
                ✦ &nbsp; Fill with an example
              </button>
              <span>NO SIGN-IN REQUIRED</span>
            </div>
            <div className="divider" />
            <label htmlFor="provider">Analysis mode</label>
            <select
              id="provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
            >
              <option value="demo">Demo mode · rule-based</option>
              <option value="gemini">
                Gemini {health.gemini ? "· configured" : "· key needed"}
              </option>
            </select>
            <p className="privacy">
              {provider === "demo"
                ? "Demo mode uses simple rules, not AI."
                : "Your request is sent to an external AI provider. Do not include secrets or personal information. Provider retention depends on its terms and configuration. Review before sharing."}
            </p>
            <button
              className="primary"
              disabled={loading || request.trim().length < 10}
              onClick={analyze}
            >
              {loading ? "Analyzing your request…" : "Create my brief"}{" "}
              <ArrowRight size={17} />
            </button>
            {loading && <p className="loading-note" role="status">Reviewing the request and checking source evidence. This may take a moment.</p>}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </section>
          <section className="card output-card">
            <div className="card-head">
              <div>
                <div className="step">STEP 02 · REVIEW & REFINE</div>
                <h2>{result ? "Your project review" : "Your brief, at a glance"}</h2>
                <p>{result ? "Review the evidence, then make the brief your own." : "A structured starting point for your next client conversation."}</p>
              </div>
              <span className="output-badge">
                {result ? "REVIEW READY" : "READY WHEN YOU ARE"}
              </span>
            </div>
            {!result ? (
              <div className="empty">
                <div className="empty-art">
                  <div className="paper">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="spark">✦</div>
                </div>
                <h3>Clarity starts here.</h3>
                <p>
                  Add a client request or use the example
                  <br />
                  to see your review come together.
                </p>
                <div className="empty-tags">
                  <span>✓ &nbsp; Confirmed details</span>
                  <span>◌ &nbsp; Open questions</span>
                  <span>✎ &nbsp; Editable brief</span>
                </div>
              </div>
            ) : (
              <div className="results">
                {resultIsStale && <div className="stale-notice" role="status">Your input has changed since this review. Run the analysis again to update the results.</div>}
                <div className="result-top">
                  <div>
                    <div className="step">READINESS SCORE</div>
                    <div className="score">
                      {result.score}
                      <small>%</small>
                    </div>
                    <p>
                      <strong>{result.data.readiness.confirmed} of {result.data.readiness.total} intake fields confirmed.</strong> Unclear or missing fields do not count. This measures completeness, not AI confidence.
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
                  {groups.map(g=><a href={`#${g}`} className={`nav-card ${g}`} key={g}><span>{g[0].toUpperCase()+g.slice(1)}</span><strong>{countFor(g)}</strong></a>)}
                  <a className="nav-link" href="#brief">Jump to editable brief ↓</a>
                </nav>
                <div className="source" ref={evidenceRef} tabIndex={-1}>
                  <strong>ORIGINAL REQUEST</strong>
                  <p>{highlight(analyzedInput.request,'request')}</p>
                  {analyzedInput.answers.trim() && <><strong>CLIENT CLARIFICATIONS</strong><p>{highlight(analyzedInput.answers,'clarification')}</p></>}
                  <small>
                    Select an evidence quote below to highlight it. Clarifications are separate from the original request. Exact matches do not guarantee correct interpretation.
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
                            <button className="evidence-button" onClick={()=>{setSelectedEvidence({evidence:r.evidence,origin:r.origin});evidenceRef.current?.scrollIntoView({behavior:'smooth',block:'center'});evidenceRef.current?.focus({preventScroll:true});}}>“{r.evidence}” · {r.origin==='request'?'Original request':'Client clarification'}</button>
                          )}
                          {!r.evidence && r.status==='unclear' && <p>Evidence unavailable — verify with the client.</p>}
                        </div>
                      ))}
                  </div>
                ))}
                <div className="section-title" id="brief">
                  <h3>Editable project brief</h3>
                  <button className="text-button" onClick={() => copy(brief)}>
                    <Copy size={14} /> Copy
                  </button>
                </div>
                <textarea
                  aria-label="Editable project brief"
                  value={brief}
                  onChange={(e) => {setBrief(e.target.value);setHasEdits(true);}}
                />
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
                    <Copy size={14} /> Copy
                  </button>
                </div>
                {checklist.length ? (
                  checklist.map((x, i) => (
                    <div className="checkline" key={i}>
                      <input aria-label={`Mark deliverable ${i+1} complete`} type="checkbox" checked={x.checked} onChange={e=>{setHasEdits(true);setChecklist(checklist.map((item,n)=>n===i?{...item,checked:e.target.checked}:item))}} /> <input aria-label={`Edit deliverable ${i+1}`} value={x.text} onChange={e=>{setHasEdits(true);setChecklist(checklist.map((item,n)=>n===i?{...item,text:e.target.value}:item))}}/>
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
                        questions.split('\n').filter(Boolean)
                          .map((x, i) => `${i + 1}. ${x}`)
                          .join("\n"),
                      )
                    }
                  >
                    <Copy size={14} /> Copy
                  </button>
                </div>
                <textarea aria-label="Edit client questions, one per line" value={questions} onChange={e=>{setQuestions(e.target.value);setHasEdits(true);}} />
                <div className="clarify">
                  <div className="step">03 / CLOSE THE LOOP</div>
                  <h3>Got answers? Make the brief better.</h3>
                  <p>
                    Add the client's clarifications and run the analysis again. Regenerating replaces your edited brief, checklist and questions; copy them first if needed.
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
