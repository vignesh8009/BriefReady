import React, { useLayoutEffect, useRef } from "react";
import { Check, CheckCircle2, CircleDashed } from "lucide-react";
import { decision } from "../server/decisions";
import { displayFields, resolvedChoices } from "./paperMotion";

export function FieldSlots({ lights }) {
  return (
    <div className="field-slots" aria-hidden="true">
      {displayFields.map((field, i) => (
        <div className={lights[i] ? "lit" : ""} key={field} style={{ "--slot": i }}>
          {lights[i] ? <Check size={13}/> : <CircleDashed size={13}/>}
          {field === "Acceptance criteria" ? "Acceptance" :
            field === "Content ownership" ? "Content" : field}
        </div>
      ))}
    </div>
  );
}

// The SVG covers the phone, reduced-motion and no-WebGL cases as well as
// the instant between the response and the paper reaching its destination.
export function ScoreRing({ meter, score, lights, celebrate }) {
  return (
    <div className={"meter" + (score === 100 ? " complete" : "")} ref={meter}>
      <svg className="flat-score" aria-hidden="true" viewBox="0 0 168 168">
        {lights.map((lit, i) => (
          <circle key={displayFields[i]} cx="84" cy="84" r="64"
            transform={"rotate(" + (-87 + 45*i) + " 84 84)"}
            className={lit ? "lit" : ""} style={{"--slot":i}}
            pathLength="360" strokeDasharray="39 321" />
        ))}
      </svg>
      {celebrate && <div aria-hidden="true" className="loop-plane"><i /></div>}
      <span>{score}%</span>
    </div>
  );
}

export function Stamps({ review }) {
  const decisions = resolvedChoices(review.history?.[0]?.result.data, review.result.data, decision);
  if (!decisions.length) return null;
  return (
    <div className="stamp-row">
      {decisions.map(({field, value, retired}) => (
        <div className="stamp-decision" key={field}>
          {retired.map((old, i) => (
            <span aria-hidden="true" className="retired-card" key={old}
              style={{ "--drift": (i % 2 ? -1 : 1) * (28 + i * 14) + "px" }}>
              {old}
            </span>
          ))}
          <strong className="stamped">
            <CheckCircle2 size={16} />
            {field === "Budget" ? "Budget" : "Deadline"} confirmed · {value}
          </strong>
        </div>
      ))}
    </div>
  );
}

// Both endpoints live in HTML. Measure relative to the same containing block
// so page scroll, internal quote scrolling and wrapped text stay aligned.
export function SourceThread({ selection, source }) {
  const thread = useRef();
  useLayoutEffect(() => {
    const card = selection?.anchor;
    const mark = source.current?.querySelector("mark");
    const svg = thread.current;
    if (!card || !mark || !svg) return;
    const path = svg.querySelector("path");
    const pins = svg.querySelectorAll("circle");
    let frame = 0;
    function position() {
      frame = 0;
      const base = svg.getBoundingClientRect();
      const a = card.getBoundingClientRect();
      const b = mark.getBoundingClientRect();
      const clip = mark.parentElement.getBoundingClientRect();
      if (!card.isConnected || b.bottom < clip.top || b.top > clip.bottom) {
        svg.style.visibility = "hidden";
        return;
      }
      svg.style.visibility = "";
      const x1 = a.left - base.left + a.width / 2, y1 = a.top - base.top;
      const x2 = b.left - base.left + b.width / 2, y2 = Math.min(clip.bottom, b.bottom) - base.top;
      // Route around the hint and the other cards in the narrow layout.
      const margin = x2 < base.width / 2 ? 7 : base.width - 7;
      const sign = margin < x1 ? 1 : -1;
      const bend = Math.max(32, (y1 - y2) * .56);
      const route = base.width < 525 || y1 - y2 > 205
        ? `Q ${x1} ${y1-6} ${x1-sign*8} ${y1-6}
           H ${margin+sign*6} Q ${margin} ${y1-6} ${margin} ${y1-14}
           V ${y2+12} Q ${margin} ${y2+4} ${margin+sign*8} ${y2+4}
           L ${x2} ${y2}`
        : `C ${x1} ${y1-bend} ${x2} ${y2+bend} ${x2} ${y2}`;
      path.setAttribute("d", `M ${x1} ${y1} ${route}`);
      [[x1, y1], [x2, y2]].forEach(([x,y], i) => {
        pins[i].setAttribute("cx", x);
        pins[i].setAttribute("cy", y);
      });
    }
    function queue() {
      if (!frame) frame = requestAnimationFrame(position);
    }
    const observer = new ResizeObserver(queue);
    [source.current, svg.parentElement, card].forEach(node => observer.observe(node));
    window.addEventListener("scroll", queue, true);
    position();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", queue, true);
    };
  }, [selection, source]);
  if (!selection?.anchor) return null;
  return (
    <svg ref={thread} className="source-thread" aria-hidden="true">
      <path key={selection.field + selection.evidence} pathLength="1" />
      <circle r="3.75"/><circle r="3.75"/>
    </svg>
  );
}
