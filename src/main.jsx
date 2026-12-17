import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  CircleHelp,
  FolderOpen,
  Sparkles,
  Globe,
  Smartphone,
  Palette,
  ChevronDown,
  Paperclip,
  X,
  ShieldCheck,
  Trash2,
  Plus,
  LoaderCircle,
  FileText,
  MessageSquareText,
  TextCursorInput,
  ClipboardCheck,
  ScanSearch,
  LockKeyhole,
  PenLine,
} from "lucide-react";
import FlightScene, { MotionToggle } from "./FlightScene";
import { fieldLights } from "./paperMotion.js";
import Review from "./Review";
import { decision } from "../server/decisions";
import { archive, decodeLink } from "./workspace";
import { ClientPage, ReplyPreview } from "./Sharing";
import "./style.css";
import "./review.css";

const examples = [
  [
    "Website",
    Globe,
    "We need a modern e-commerce website for our handmade skincare brand. Customers should be able to browse products, create an account and pay online. We want to launch quickly. Our initial budget was ₹40,000, but the latest budget sheet says ₹50,000. We have a logo but need help with the rest of the content.",
  ],
  [
    "Mobile app",
    Smartphone,
    "We need a mobile app for our fitness studio. Members should be able to see class schedules, book a session, and get reminders. It should be easy to use, and we'd like to launch soon. The approved budget is ₹80,000.",
  ],
  [
    "Branding",
    Palette,
    "We are opening a neighbourhood coffee shop and need a warm, modern brand identity. Please create a logo and packaging direction. Our audience is students and freelancers. We will provide all photos and text. Our launch deadline is 12 February 2027.",
  ],
];

const storageKey = "briefready.saved.v1";
function readSaved() {
  try {
    const items = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return Array.isArray(items)
      ? items.filter(
          (x) => x?.result?.data?.readiness && typeof x.request === "string",
        )
      : [];
  } catch {
    return [];
  }
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-heading"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modal-in">
        <div className="row split">
          <h2 id="modal-heading">{title}</h2>
          <button aria-label="Close" className="square" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function Providers({ provider, available, onChange, disabled, checking }) {
  const [open, toggle] = useState(false);
  const holder = useRef(null);
  useEffect(() => {
    const away = (e) => {
      if (!holder.current?.contains(e.target)) toggle(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);
  const options = {
    gemini: ["Gemini AI", "Google Gemini analyses your message."],
    demo: ["Demo mode", "Check this request privately in your browser."],
  };
  function badge(id) {
    return id === "demo" ? (
      <ScanSearch size={19} />
    ) : (
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <defs>
          <linearGradient id="gem" x1="0" y1="0" x2="1" y2=".82">
            <stop stopColor="#f06a61" />
            <stop offset=".4" stopColor="#ad66da" />
            <stop offset=".7" stopColor="#427bf5" />
            <stop offset="1" stopColor="#46bdea" />
          </linearGradient>
        </defs>
        <path
          fill="url(#gem)"
          d="M12 0C13.8 7.6 16.4 10.2 24 12 16.4 13.8 13.8 16.4 12 24 10.2 16.4 7.6 13.8 0 12 7.6 10.2 10.2 7.6 12 0Z"
        />
      </svg>
    );
  }
  return (
    <div
      ref={holder}
      className="provider"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          toggle(false);
          holder.current.querySelector("button").focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
    >
      <button
        type="button"
        className="method"
        aria-label={"Review method, " + options[provider][0]}
        disabled={disabled}
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {badge(provider)}
        {options[provider][0]}{" "}
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="options">
          <strong>Review method</strong>
          {Object.entries(options).map(([id, [name, desc]]) => (
            <button
              key={id}
              disabled={id !== "demo" && !available[id]}
              aria-pressed={provider === id}
              onClick={() => {
                onChange(id);
                toggle(false);
                holder.current.querySelector("button").focus();
              }}
            >
              {badge(id)}
              <span>
                {name}
                <small>
                  {id === "demo" || available[id]
                    ? desc
                    : checking
                      ? "Checking availability…"
                      : "Currently unavailable"}
                </small>
              </span>
              {provider === id && <Check size={17} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function Signals({ request, input, disabled }) {
  const items = React.useMemo(
    () =>
      ["Budget", "Timeline"].flatMap((field) => {
        const fact = decision(field, request);
        if (!fact) return [];
        const choices = fact.conflict || [fact.value || fact.evidence];
        return choices.map((value) => ({
          field,
          value,
          detected: !!(fact.value || fact.conflict),
          conflict: !!fact.conflict,
          open: fact.status !== "confirmed",
        }));
      }),
    [request],
  );
  if (!items.length) return null;
  return (
    <div className="signals">
      <span>
        <ScanSearch size={16} /> Quick check
      </span>
      {items.map(({ field, value, conflict, open, detected }) => (
        <button
          type="button"
          key={field + value}
          disabled={disabled}
          title={"Select " + value}
          className={open ? "open" : ""}
          onClick={() => {
            const at = request.indexOf(value);
            if (at < 0) return;
            input.current.focus();
            input.current.setSelectionRange(at, at + value.length);
          }}
        >
          {detected && <span className="lift-tag" aria-hidden="true">{value}</span>}
          {field} · {conflict ? "conflict" : open ? "check" : value}
          {conflict && " · " + value}
        </button>
      ))}
    </div>
  );
}
function App() {
  const [paused, setPaused] = useState(false);
  const paper = useRef(null), home = useRef(null), meter = useRef(null);
  const [arrival, setArrival] = useState(null);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-still", paused);
    return () => document.documentElement.removeAttribute("data-still");
  }, [paused]);
  const [shared, setShared] = useState(() => decodeLink(location.hash)),
    [imported, setImported] = useState(null),
    [exchange, setExchange] = useState(null);
  const [startTab, setStartTab] = useState(0);
  const [request, setRequest] = useState(""),
    [review, setReview] = useState(null),
    [inReview, view] = useState(false),
    [saved, setSaved] = useState(readSaved),
    [modal, open] = useState(""),
    [notice, notify] = useState(""),
    [error, fail] = useState(""),
    [available, health] = useState(null),
    [provider, setProvider] = useState("gemini"),
    [busy, loading] = useState(false),
    [answers, setAnswers] = useState(""),
    [previous, setPrevious] = useState(null);
  const input = useRef(),
    file = useRef(),
    pending = useRef(null);
  useEffect(() => {
    fetch("/api/health", { signal: AbortSignal.timeout(6500) })
      .then((r) => r.json())
      .then((data) => !!data.providers?.gemini)
      .catch(() => false)
      .then((gemini) => {
        health({ gemini });
        if (!gemini) setProvider("demo");
      });
    const sync = (e) => {
      if (e.key === storageKey) setSaved(readSaved());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => notify(""), 3500);
    return () => clearTimeout(id);
  }, [notice]);
  const isSaved =
    review &&
    saved.some(
      (item) => item.id === review.id && item.version === review.version,
    );
  const changesSaved =
    isSaved &&
    answers ===
      (saved.find((x) => x.id === review.id)?.draftAnswers ?? review.answers);
  const dirty = review && (!changesSaved || request !== review.request);
  const lights = React.useMemo(
    () => fieldLights(review?.result.data.requirements || []), [review?.result],
  );
  const fresh = !!arrival && arrival === review?.screen;
  const celebrate = fresh && review.result.score === 100 && previous !== 100;
  function selectProvider(id) {
    setProvider(id);
    fail("");
  }
  function update(changes) {
    setReview((r) => ({ ...r, ...changes, version: crypto.randomUUID() }));
  }
  function persist(list) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(list));
      setSaved(list);
      return true;
    } catch {
      notify(
        "Browser storage is full or unavailable. Download a copy instead.",
      );
      return false;
    }
  }
  function save() {
    const item = {
      ...review,
      draftAnswers: answers,
      pendingReply: exchange,
      updated: Date.now(),
    };
    if (!persist([item, ...readSaved().filter((x) => x.id !== review.id)]))
      return false;
    notify("Brief saved on this device.");
    return true;
  }
  function closeShare() {
    window.history.replaceState(null, "", location.pathname);
    setShared(null);
  }
  function applyReply(item) {
    const target = shared ? readSaved().find((x) => x.id === item.id) : review;
    if (!target) {
      closeShare();
      return;
    }
    const lines = item.questions.flatMap((q, i) => {
      const a = item.answers[i].trim();
      if (!a) return [];
      if (/budget/i.test(q) && !/budget/i.test(a)) return ["Budget: " + a];
      if (
        /deadline|launch date|timeline/i.test(q) &&
        !/deadline|launch|timeline/i.test(a)
      )
        return ["Deadline: " + a];
      return [a];
    });
    const original = shared ? (target.draftAnswers ?? target.answers) : answers;
    const combined = [original, ...lines].filter(Boolean).join("\n");
    if (shared) {
      closeShare();
      setRequest(target.request);
      setPrevious(null);
      selectProvider(
        available?.[target.result.provider] ? target.result.provider : "demo",
      );
    }
    const version = crypto.randomUUID();
    setReview({ ...target, version, screen: version });
    view(true);
    setStartTab(2);
    if (combined.length <= 6000) {
      setAnswers(combined);
      setExchange(item);
      fail("");
      notify("Check the answers, then regenerate your brief.");
    } else {
      setAnswers(original);
      fail(
        "The combined answers exceed 6,000 characters. Shorten the existing answers, then import the reply again.",
      );
      setExchange(item);
    }
    setImported(null);
    open("");
    window.scrollTo(0, 0);
  }
  function restore(item) {
    if (
      !window.confirm(
        "Restore this version? The current version will remain in history.",
      )
    )
      return;
    const version = crypto.randomUUID();
    setReview({
      ...item,
      version,
      screen: version,
      created: Date.now(),
      history: archive(review),
    });
    setStartTab(0);
    setPrevious(review.result.score);
    setAnswers(item.answers);
    setRequest(item.request);
    setExchange(null);
    fail("");
    notify("Version restored. Save to keep this change.");
    window.scrollTo(0, 0);
  }
  function changeBrief(item = null) {
    if (
      (dirty || (!review && request.trim())) &&
      !window.confirm("Leave the current draft? Unsaved changes will be lost.")
    )
      return;
    open("");
    fail("");
    setReview(item);
    setRequest(item?.request || "");
    setAnswers(item?.draftAnswers ?? item?.answers ?? "");
    setPrevious(null);
    view(Boolean(item));
    setExchange(item?.pendingReply || null);
    setStartTab(0);
    if (item)
      selectProvider(
        available?.[item.result.provider] ? item.result.provider : "demo",
      );
    window.scrollTo(0, 0);
  }
  function replace(text) {
    if (
      request.trim() &&
      text !== request &&
      !examples.some((e) => e[2] === request) &&
      !window.confirm("Replace your current request?")
    )
      return;
    if (review && text !== request) {
      if (
        !window.confirm(
          "Start a different brief? Any unsaved edits and client answers will be lost.",
        )
      )
        return;
      setReview(null);
      setAnswers("");
      setPrevious(null);
      setExchange(null);
    }
    setRequest(text);
    fail("");
    input.current?.focus();
  }
  async function importText(e) {
    const selected = e.target.files?.[0];
    e.target.value = "";
    if (!selected) return;
    if (!/\.(txt|md)$/i.test(selected.name) || selected.size > 50000)
      return fail("Choose a .txt or .md file with up to 12,000 characters.");
    try {
      const text = await selected.text();
      if (!text.trim() || text.length > 12000)
        return fail("The file must contain 1–12,000 characters.");
      replace(text);
    } catch {
      fail("Could not read this file. Paste the text instead.");
    }
  }
  async function analyze(mode = provider, nextAnswers = answers) {
    if (busy) return;
    if (request.trim().length < 10) {
      fail("Enter at least 10 characters, or choose an example.");
      input.current?.focus();
      return;
    }
    if (
      review?.edited &&
      !window.confirm(
        "Regenerate this brief? Your edited version will stay available in History. Matching checklist items keep their completion status.",
      )
    )
      return;
    fail("");
    setAnswers(nextAnswers);
    loading(true);
    paper.current?.launch();
    selectProvider(mode);
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(() => controller.abort("timeout"), 62000);
    try {
      let result;
      if (mode === "demo") {
        const { demo } = await import("../server/analysis");
        const data = demo(request, nextAnswers);
        result = { provider: mode, score: data.readiness.score, data };
      } else {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            request,
            clarifications: nextAnswers,
            provider: mode,
          }),
          signal: controller.signal,
        });
        result = await response.json().catch(() => ({}));
        if (!response.ok || !result.data)
          throw new Error(
            result.error ||
              "The server couldn't produce a brief. Please try again.",
          );
      }
      if (controller.signal.aborted) return;
      setPrevious(
        review && request === review.request ? review.result.score : null,
      );
      const version = crypto.randomUUID();
      setArrival(version);
      setReview({
        id: review?.id || crypto.randomUUID(),
        version,
        screen: version,
        created: Date.now(),
        history: archive(review),
        exchange,
        request,
        answers: nextAnswers,
        result,
        brief: result.data.summary,
        checklist: result.data.deliverables.map((text) => ({
          text,
          checked:
            review?.checklist.some((x) => x.checked && x.text === text) ??
            false,
        })),
        questions: result.data.questions.join("\n"),
        edited: false,
      });
      setStartTab(0);
      setExchange(null);
      view(true);
      window.scrollTo(0, 0);
    } catch (err) {
      if (controller.signal.reason === "cancel") return;
      fail(
        controller.signal.aborted
          ? "This analysis timed out. Try again or choose Demo mode."
          : err.name === "TypeError"
            ? "Connection failed. Check your connection and retry."
            : err.message,
      );
    } finally {
      clearTimeout(timer);
      pending.current = null;
      loading(false);
    }
  }
  const status = busy ? (
    <div className="busy-note" role="status">
      <LoaderCircle className="spin" size={18} />
      Checking requirements and source quotes…
      <button onClick={() => pending.current?.abort("cancel")}>Cancel</button>
    </div>
  ) : error ? (
    <div role="alert" className="error">
      {error}
      {provider !== "demo" && request.trim().length >= 10 && (
        <button onClick={() => analyze("demo")}>Try Demo mode</button>
      )}
    </div>
  ) : null;
  const picker = (
    <Providers
      provider={provider}
      available={available || {}}
      checking={!available}
      disabled={busy}
      onChange={selectProvider}
    />
  );
  const privacy =
    provider === "demo"
      ? "On-device rules · No upload"
      : "Gemini processes this text";
  if (shared)
    return (
      <>
        <header className="top">
          <div className="wrap row">
            <div className="brand">
              <img src="/mark.svg" alt="" />
              BriefReady
            </div>
          </div>
        </header>
        <ClientPage
          item={shared}
          saved={saved}
          apply={applyReply}
          close={closeShare}
        />
      </>
    );
  return (
    <>
      <header className="top">
        <div className="wrap row split">
          <div className="brand">
            <img src="/mark.svg" alt="" />
            BriefReady
          </div>
          <nav className="row">
            <MotionToggle paused={paused} toggle={(value) => {
              setArrival(null);
              setPaused(value);
            }} />
            <button className="how" onClick={() => open("How it works")}>
              <CircleHelp />
              How it works
            </button>
            <button
              className="my-briefs"
              disabled={busy}
              onClick={() => open("My briefs")}
            >
              <FolderOpen />
              My briefs{saved.length > 0 && <span>{saved.length}</span>}
            </button>
            {review && (
              <button
                className="dark"
                disabled={busy}
                onClick={() => changeBrief()}
              >
                <Plus /> New brief
              </button>
            )}
          </nav>
        </div>
      </header>
      {!inReview ? (
        <main className="wrap home">
          <div className="hero">
            <div className="intro">
              <h1>
                Messy requests.
                <br />
                <em>Clear briefs.</em>
              </h1>
              <p>
                Turn a client message into a project brief. Spot conflicts,
                check the source and ask the right questions.
              </p>
            </div>
            <div className="art" ref={home} aria-hidden="true" />
          </div>
          <section className="composer panel" aria-label="Brief generator">
            <div className="input-top row split">
              <h2>
                <span className="tile">
                  <PenLine size={19} />
                </span>
                <label htmlFor="request">Client request</label>
              </h2>
              <div className="examples row">
                <span>Try an example</span>
                {examples.map(([name, Icon, text]) => (
                  <button
                    key={name}
                    disabled={busy}
                    aria-pressed={request === text}
                    onClick={() => replace(text)}
                  >
                    <Icon />
                    {name}
                  </button>
                ))}
              </div>
            </div>
            <div className="entry">
              <textarea
                ref={input}
                id="request"
                spellCheck="true"
                value={request}
                disabled={busy}
                onChange={(e) => {
                  setRequest(e.target.value);
                  fail("");
                }}
                maxLength={12000}
                placeholder="Paste your client’s email, chat message, or project notes here…"
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") analyze();
                }}
              />
              <div className="row split entry-footer">
                <input
                  type="file"
                  hidden
                  ref={file}
                  accept=".txt,.md"
                  onChange={importText}
                />
                <button
                  disabled={busy}
                  title="Import a .txt or .md file"
                  onClick={() => file.current.click()}
                >
                  <Paperclip />
                  Import text file
                </button>
                <div className="row">
                  {request.length > 0 && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        setRequest("");
                        fail("");
                        input.current?.focus();
                      }}
                    >
                      Clear
                    </button>
                  )}
                  <span>{request.length.toLocaleString("en-US")} / 12,000</span>
                </div>
              </div>
            </div>
            {review && (
              <div className="existing">
                <button
                  onClick={() => {
                    view(true);
                    fail("");
                  }}
                  disabled={busy}
                >
                  <ArrowLeft />
                  Back to last review
                </button>
                {answers.trim() && <span>Includes your client answers</span>}
              </div>
            )}
            <Signals request={request} input={input} disabled={busy} />
            <div className="actions row split">
              <div className="row mode-row">
                {picker}
                <small>
                  <ShieldCheck />
                  {privacy}
                </small>
              </div>
              <button
                className="primary"
                disabled={busy || (!available && provider === "gemini")}
                onClick={() => analyze()}
              >
                {busy ? <LoaderCircle className="spin" /> : <Sparkles />}
                {busy
                  ? "Preparing brief…"
                  : review
                    ? "Update brief"
                    : "Generate brief"}
                {!busy && <ArrowRight />}
              </button>
            </div>
            {status}
          </section>
          <div className="home-note">
            <LockKeyhole size={14} />
            Only briefs you save are kept in this browser.
          </div>
        </main>
      ) : (
        <Review
          key={review.screen || review.id}
          meter={meter}
          fresh={fresh}
          lights={lights}
          celebrate={celebrate}
          {...{
            review,
            update,
            notify,
            answers,
            setAnswers,
            previous,
            busy,
            picker,
            status,
            restore,
            startTab,
            exchange,
          }}
          acceptReply={(item) => {
            setImported(item);
            open("Client reply");
          }}
          analyze={() => analyze()}
          resolveAnswers={(text) => analyze(provider, text)}
          back={() => {
            setArrival(null);
            view(false);
            fail("");
            window.scrollTo(0, 0);
          }}
          save={save}
          saved={changesSaved}
          requestChanged={request !== review.request}
        />
      )}
      <FlightScene
        controller={paper}
        home={home}
        meter={meter}
        busy={busy}
        paused={paused}
        lights={lights}
        celebrate={celebrate}
        screen={inReview ? review?.screen || review?.id : null}
      />
      {modal && (
        <Modal title={modal} close={() => open("")}>
          {modal === "Client reply" ? (
            <ReplyPreview
              item={imported}
              review={review}
              apply={applyReply}
              close={() => open("")}
            />
          ) : modal === "How it works" ? (
            <>
              {[
                [
                  TextCursorInput,
                  "Start with a message",
                  "Paste a client request, import a text file or try an example. Gemini AI is selected by default when available. Choose Demo mode to work on this device.",
                ],
                [
                  ScanSearch,
                  "Check each detail",
                  "See how many of eight fields are confirmed. Select a quote to find it in the original message.",
                ],
                [
                  MessageSquareText,
                  "Ask what’s missing",
                  "Share your questions as a link. Import the reply, check the answers and regenerate. History shows what changed.",
                ],
                [
                  ClipboardCheck,
                  "Make the brief yours",
                  "Edit your brief and checklist, then copy, download or print them. Save a local copy in My briefs.",
                ],
              ].map(([Icon, title, copy]) => (
                <div className="help" key={title}>
                  <span className="tile">
                    <Icon />
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <p>{copy}</p>
                  </div>
                </div>
              ))}
              <p className="hint">
                Demo mode runs locally. Gemini AI sends your text to Google.
                Avoid sensitive information. Review the brief before sharing.
              </p>
              <button className="primary" onClick={() => open("")}>
                Got it
                <Check />
              </button>
            </>
          ) : (
            <>
              <p className="hint">
                Saved in this browser only. Clearing site data also removes your
                saved briefs.
              </p>
              {!saved.length ? (
                <div className="empty">
                  <FolderOpen size={36} />
                  <h3>No saved briefs yet</h3>
                  <p>
                    Generate your first brief and choose Save brief to keep it
                    here.
                  </p>
                </div>
              ) : (
                saved.map((item) => (
                  <div className="saved" key={item.id}>
                    <button className="load" onClick={() => changeBrief(item)}>
                      <FileText />
                      <span>
                        <strong>{item.request.slice(0, 90)}</strong>
                        <small>
                          {new Date(item.updated).toLocaleDateString()} ·{" "}
                          {item.result.score}% ready
                        </small>
                      </span>
                    </button>
                    <button
                      className="square"
                      aria-label="Delete saved brief"
                      onClick={() => {
                        if (
                          window.confirm(
                            "Remove this saved copy from your browser?",
                          )
                        )
                          persist(readSaved().filter((s) => s.id !== item.id));
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))
              )}
            </>
          )}
        </Modal>
      )}
      {notice && (
        <div role="status" className="notice">
          {notice}
          <button aria-label="Dismiss" onClick={() => notify("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </>
  );
}
const root =
  import.meta.hot?.data.root ?? createRoot(document.getElementById("root"));
if (import.meta.hot) import.meta.hot.data.root = root;
root.render(<App />);
