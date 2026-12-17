import React, { useState } from "react";
import { ArrowRight, Copy, Link2, Send, Undo2 } from "lucide-react";
import {
  encodeLink,
  decodeLink,
  questionsFor,
  formatReply,
  diffFields,
} from "./workspace";

function makeLink(data) {
  return encodeLink(location.origin + location.pathname, data);
}
function LinkBox({ link, label }) {
  const [message, set] = useState("");
  return (
    <div className="share-box">
      <h3>
        <Link2 size={18} />
        {label}
      </h3>
      <p className="hint">
        Anyone with this link can read its contents. Share privately and leave
        out sensitive details.
      </p>
      <textarea
        aria-label={label}
        value={link}
        readOnly
        onFocus={(e) => e.target.select()}
      />
      <button
        className="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            set("Copied.");
          } catch {
            set("Select the link above and copy it manually.");
          }
        }}
      >
        <Copy />
        Copy link
      </button>{" "}
      <a className="preview" href={link} target="_blank" rel="noreferrer">
        Open in new tab
      </a>
      {message && (
        <p role="status" className="hint">
          {message}
        </p>
      )}
    </div>
  );
}
export function ShareActions({ review, saved, save, acceptReply, busy }) {
  const [active, set] = useState(""),
    [link, handle] = useState(""),
    [error, fail] = useState(""),
    [reply, paste] = useState("");
  function open() {
    fail("");
    try {
      const url = makeLink(questionsFor(review));
      if (!saved && !save()) return;
      handle(url);
      set("share");
    } catch (e) {
      fail(e.message);
    }
  }
  function receive() {
    try {
      const url = new URL(reply.trim());
      const response = decodeLink(url.hash);
      if (
        url.origin !== location.origin ||
        !response?.answers ||
        response.id !== review.id
      )
        throw Error();
      acceptReply(response);
      set("");
      paste("");
      fail("");
    } catch {
      fail("Use a complete answer link for this brief.");
    }
  }
  return (
    <>
      <div className="row share-buttons">
        <button
          className="outline"
          disabled={busy || !review.questions.trim()}
          onClick={() => {
            fail("");
            set(active === "share" ? "" : "share");
            handle("");
          }}
        >
          <Link2 />
          Share questions
        </button>
        <button
          className="outline"
          disabled={busy}
          onClick={() => {
            fail("");
            set(active === "reply" ? "" : "reply");
          }}
        >
          Import reply
        </button>
      </div>
      {active === "share" &&
        (!link ? (
          <div className="share-box">
            <h3>Send a client questionnaire</h3>
            <p className="hint">
              Only the questions above and reference IDs go into the link. Your
              request and internal notes stay out. The client can reply without
              signing in.
            </p>
            <button className="outline" disabled={busy} onClick={open}>
              {saved ? "Create link" : "Save brief and create link"}
              <ArrowRight />
            </button>
          </div>
        ) : (
          <>
            <LinkBox label="Client questionnaire link" link={link} />
            <p className="hint">
              Send this link to your client. Open their reply in this browser or
              paste it under Import reply.
            </p>
          </>
        ))}
      {active === "reply" && (
        <div className="share-box">
          <h3>Review an answer link</h3>
          <textarea
            value={reply}
            onChange={(e) => paste(e.target.value)}
            aria-label="Client reply link"
            placeholder="Paste a BriefReady reply link"
          />
          <button
            className="outline"
            disabled={busy || !reply.trim()}
            onClick={receive}
          >
            Review answers
            <ArrowRight />
          </button>
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
export function ReplyPreview({ item, review, apply, close }) {
  const source = review?.id === item.id;
  return (
    <>
      <p className="hint">
        Check these answers before applying them. No changes have been made to
        the brief.
      </p>
      {item.version !== review?.version && source && (
        <p className="error">
          The brief changed after this questionnaire was created. Check the
          differences carefully.
        </p>
      )}
      {item.questions.map(
        (q, i) =>
          item.answers[i].trim() && (
            <div className="history-text" key={i}>
              <strong>{q}</strong>
              <p>{item.answers[i]}</p>
            </div>
          ),
      )}
      {source ? (
        <button className="primary" onClick={() => apply(item)}>
          Review in brief
          <ArrowRight />
        </button>
      ) : (
        <>
          <p className="hint">
            Open this reply on the device that saved the brief, or copy the
            answers below.
          </p>
          <textarea
            aria-label="Answer summary"
            readOnly
            value={formatReply(item)}
          />
          <button className="outline" onClick={close}>
            Open BriefReady
          </button>
        </>
      )}
    </>
  );
}
export function ClientPage({ item, saved, apply, close }) {
  const [answers, setAnswers] = useState(
      () => item.questions?.map(() => "") || [],
    ),
    [link, setLink] = useState(""),
    [error, fail] = useState("");
  const length = answers.join("\n").length;
  function generate() {
    try {
      setLink(makeLink({ ...item, answers }));
      fail("");
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <main className="wrap share-view">
      <section className="panel">
        {item.invalid ? (
          <>
            <h1>Incomplete link</h1>
            <p className="hint">
              Ask for the full BriefReady link, including the part after #.
            </p>
            <button className="outline" onClick={close}>
              Open BriefReady
            </button>
          </>
        ) : item.answers ? (
          <>
            <h1>Client reply</h1>
            <ReplyPreview
              item={item}
              review={saved.find((x) => x.id === item.id)}
              apply={apply}
              close={close}
            />
          </>
        ) : (
          <>
            <h1>A few project questions</h1>
            <p>
              Answer what you can, then send your reply link back to the person
              who shared this questionnaire.
            </p>
            <p className="hint">
              Skip anything undecided. Leave out private or sensitive
              information. No account is needed.
            </p>
            {item.questions.map((q, i) => (
              <label key={i}>
                {i + 1}. {q}
                <textarea
                  maxLength={1500}
                  value={answers[i]}
                  placeholder="Your answer"
                  onChange={(e) => {
                    setLink("");
                    fail("");
                    setAnswers(
                      answers.map((v, j) => (i === j ? e.target.value : v)),
                    );
                  }}
                />
              </label>
            ))}
            <p className="hint">{length} / 6,000 characters</p>
            <button
              className="primary"
              disabled={!answers.some((a) => a.trim()) || length > 6000}
              onClick={generate}
            >
              <Send />
              Create reply link
            </button>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {link && <LinkBox label="Reply link" link={link} />}
          </>
        )}
      </section>
    </main>
  );
}
export function Changes({ before, review }) {
  const changes = diffFields(
    before?.result.data.requirements,
    review.result.data.requirements,
  );
  if (!changes.length) return null;
  return (
    <div className="changes">
      {changes.map((x) => (
        <span key={x.field} className={x.to === "confirmed" ? "" : "reopened"}>
          {x.field} · {x.from === x.to ? "updated" : x.from + " → " + x.to}
        </span>
      ))}
    </div>
  );
}
export function Timeline({ review, restore, busy }) {
  const history = review.history || [];
  return (
    <>
      <h2>Change history</h2>
      <p className="hint">
        Compare versions, answers and readiness. Save the brief to keep up to 20
        earlier versions on this device.
      </p>
      {[review, ...history].map((item, i) => (
        <details key={i} open={i === 0} className="change">
          <summary>
            {i === 0
              ? "Current version"
              : "Earlier version " + (history.length - i + 1)}{" "}
            · {item.result.score}% ·{" "}
            {new Date(
              item.created || item.updated || item.recorded,
            ).toLocaleString()}
          </summary>
          <Changes review={item} before={history[i]} />
          <h3>Client answers</h3>
          <p className="history-text">{item.answers || "No answers yet."}</p>
          {item.exchange && (
            <details>
              <summary>Questionnaire reply</summary>
              <p className="history-text">{formatReply(item.exchange)}</p>
            </details>
          )}
          <h3>Request</h3>
          <p className="history-text">{item.request}</p>
          <h3>Brief</h3>
          <p className="history-text">{item.brief}</p>
          <h3>Deliverables</h3>
          <p className="history-text">
            {item.checklist
              .map((x) => (x.checked ? "✓ " : "○ ") + x.text)
              .join("\n") || "None"}
          </p>
          <h3>Questions</h3>
          <p className="history-text">{item.questions || "None"}</p>
          {i > 0 && (
            <button
              className="outline"
              disabled={busy}
              onClick={() => restore(item)}
            >
              <Undo2 />
              Restore this version
            </button>
          )}
        </details>
      ))}
    </>
  );
}
