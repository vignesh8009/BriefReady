import React, { useLayoutEffect, useState } from "react";
import { CalendarDays, IndianRupee, ListPlus, Pause, Play } from "lucide-react";
import { createPortal } from "react-dom";
import { mountPaper } from "./paperStage.js";
import { sheets } from "./paperMotion.js";
import "./scene.css";

const notes = [
  [CalendarDays, "Can we launch", "by Friday?"],
  [IndianRupee, "Budget TBD", ""],
  [ListPlus, "One more thing…", ""],
];

export function MotionToggle({ paused, toggle }) {
  const label = paused ? "Enable animations" : "Skip animations";
  return (
    <button type="button" className="motion-control" aria-label={label}
      title={label} onClick={() => toggle(!paused)}>
      {paused ? <Play /> : <Pause />}
    </button>
  );
}

export default function FlightScene({ paused, controller, home, meter, busy, screen, lights, celebrate }) {
  const [host] = useState(() => {
    const node = document.createElement("div");
    node.className = "paper-carrier";
    node.setAttribute("aria-hidden", "true");
    return node;
  });
  useLayoutEffect(() => {
    const stage = mountPaper(host, paused);
    controller.current = stage;
    return () => {
      controller.current = null;
      stage.dispose();
    };
  }, [host, controller, paused]);
  useLayoutEffect(() => {
    controller.current.update(home.current, meter.current, busy, lights, celebrate);
  }, [home, meter, controller, paused, busy, screen, lights, celebrate]);
  return createPortal(
      <div className="paper-world">
        <svg className="sky-trace" viewBox="0 0 560 344" fill="none">
          <path d="M-10 213 C18 319 180 328 161 282 C144 251 70 314 185 319 Q287 325 414 176 T553 85" />
          <path d="M102 84 Q234 -19 341 53" />
        </svg>
        <i className="glint g1"/><i className="glint g2"/><i className="glint g3"/>
        <canvas />
        {notes.map(([Icon, title, sub], i) => (
          <div key={title} className={"scrap scrap-" + i} style={{
            left: sheets[i].x / 5.6 + "%", top: sheets[i].y / 3.44 + "%",
            width: sheets[i].w / 5.6 + "%", height: sheets[i].h / 3.44 + "%",
          }}>
            <div className="paper-back" />
            <div className="scrap-ink">
              <span><Icon strokeWidth={2.3}/><b/><b/></span>
              {title}{sub && <><br/>{sub}</>}
            </div>
          </div>
        ))}
      </div>, host
  );
}
