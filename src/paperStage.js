import { sheets, notePose, gatherNotes, flightAt } from "./paperMotion.js";

const away = { x: -500, y: -500 };
const rest = () => sheets.map(s => ({ ...s, scale: 1, yaw: 0 }));

// A single portal carries the same canvas from the hero to the review.
// Animation never awaits analysis, and analysis never awaits animation.
export function mountPaper(host, paused) {
  const world = host.firstElementChild;
  const canvas = world.querySelector("canvas");
  const labels = [...world.querySelectorAll(".scrap")];
  const desktop = matchMedia("(min-width: 801px) and (pointer: fine)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false, disposed = false, frame = 0, last = 0, time = 0;
  let paper, loading = false, failed = false, home, meter, flight;
  let lights = [], celebrate = false, dockedAt = 0, scoreAt = 0;
  let target = away, pointer = { ...away }, poses = rest();
  const moving = () => !paused && !reduced.matches;
  const depth = () => moving() && desktop.matches;
  function paint(state) {
    labels.forEach((label, i) => {
      const p = poses[i];
      const s = sheets[i];
      const x = 100 * (p.x - s.x) / s.w - 50;
      const y = 100 * (p.y - s.y) / s.h - 50;
      label.style.transform = "translate3d(" + x + "%," + y + "%,0) rotate(" + p.tilt + "deg) scale(" + p.scale + ")";
    });
    if (state) {
      world.style.setProperty("--ink-alpha", 1 - state.press);
      world.style.setProperty("--fold", state.fold);
    }
    if (paper && depth()) paper.render(poses, state);
  }

  function idle(dt) {
    time += dt;
    const factor = 1 - Math.exp(-11 * dt);
    pointer.x += (target.x - pointer.x) * factor;
    pointer.y += (target.y - pointer.y) * factor;
    poses.forEach((p, i) => {
      const next = notePose(sheets[i], i, time, pointer);
      for (const key of ["x", "y", "tilt", "yaw"])
        p[key] += (next[key] - p[key]) * factor;
    });
    paint();
  }

  function reset() {
    flight = null;
    poses = rest();
    world.style.removeProperty("--ink-alpha");
    world.style.removeProperty("--fold");
    host.removeAttribute("style");
    host.classList.remove("in-flight", "docked", "painted");
    if (home) {
      home.append(host);
      paper?.resize(world.clientWidth, false);
      paint();
    } else if (meter) {
      dockedAt = performance.now();
      host.classList.add("docked");
      meter.append(host);
      paper?.resize(world.clientWidth, true);
    } else host.remove();
  }

  function travel(now) {
    const { start, origin, result, before } = flight;
    const state = flightAt(now - start, result ? now - result : -Infinity);
    if (state.arrived) { reset(); return true; }
    poses = gatherNotes(before, state);
    if (result) {
      const box = meter.getBoundingClientRect();
      const x = box.left + box.width / 2 - origin.left - origin.width / 2;
      const y = box.top + box.height / 2 - origin.top - origin.height / 2;
      const { fly, unfold, alpha } = state;
      const size = box.width / origin.width * 1.62;
      const scale = 1 + (size - 1) * fly + .35 * unfold;
      const arc = Math.sin(fly * Math.PI) * Math.min(70, innerHeight * .09);
      host.style.transform = "translate3d(" + x*fly + "px," + (y*fly - arc) + "px,0) scale(" + scale + ")";
      host.style.opacity = alpha * (1 - .54 * state.press + .42 * state.fold);
    }
    paint(state);
    return result || now - start < 500;
  }

  function draw(now) {
    frame = 0;
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    if (flight) {
      if (!travel(now)) return;
    } else if (home && depth()) idle(dt);
    else if (meter && paper && depth()) {
      const ms = now - dockedAt;
      paper.score(lights, now - scoreAt, celebrate ? ms : Infinity);
      host.classList.add("painted");
      if (ms > (celebrate ? 910 : 780)) return;
    } else return;
    frame = requestAnimationFrame(draw);
  }
  function size() {
    if (paper && world.clientWidth) {
      paper.resize(world.clientWidth, host.classList.contains("docked"));
      if (!frame) sync();
    }
  }
  function lost(event) {
    event.preventDefault();
    failed = true;
    host.classList.remove("painted");
    world.classList.remove("has-depth");
    paper?.dispose();
    paper = null;
  }
  async function load() {
    if (loading || paper || failed) return;
    loading = true;
    try {
      const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
      if (!gl) { failed = true; return; }
      const { createPaper } = await import("./paper3d.js");
      if (disposed || failed || !depth()) return;
      paper = createPaper(canvas, gl);
      size();
      world.classList.add("has-depth");
      sync();
    } catch {
      failed = true;
      world.classList.remove("has-depth");
    } finally {
      loading = false;
    }
  }
  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!moving() && flight) reset();
    if (!depth()) {
      paper?.dispose();
      paper = null;
      world.classList.remove("has-depth");
      host.classList.remove("painted");
      if (!flight && home) { poses = rest(); paint(); }
    }
    if (document.hidden || !visible || !host.isConnected) return;
    if (depth()) load();
    last = performance.now();
    if (flight || (depth() && (home || meter))) frame = requestAnimationFrame(draw);
  }
  function aim(e) {
    if (e.pointerType !== "mouse" || !depth()) return;
    const rect = world.getBoundingClientRect();
    target = {
      x: (e.clientX - rect.left) * 560 / rect.width,
      y: (e.clientY - rect.top) * 344 / rect.height,
    };
  }
  function leave() { target = away; }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  const bounds = new ResizeObserver(size);
  bounds.observe(world);
  observer.observe(host);
  desktop.addEventListener("change", sync);
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  canvas.addEventListener("webglcontextlost", lost);
  world.addEventListener("pointermove", aim);
  world.addEventListener("pointerleave", leave);
  return {
    launch() {
      if (!home || !moving()) return;
      const origin = host.getBoundingClientRect();
      origin.y = Math.max(0, origin.y);
      flight = {
        start: performance.now(), origin,
        before: poses.map(p => ({ ...p })),
      };
      sync();
    },
    update(nextHome, nextMeter, busy, nextLights, loop) {
      const returned = home !== nextHome;
      const newResult = nextMeter !== meter;
      if (newResult) scoreAt = performance.now();
      home = nextHome;
      meter = nextMeter;
      lights = nextLights;
      celebrate = loop && moving();
      if (home && (returned || !busy)) reset();
      if (!home && flight && !flight.result && meter) {
        flight.result = performance.now();
        const rect = flight.origin;
        host.classList.add("in-flight");
        host.style.width = rect.width + "px";
        host.style.left = rect.left + "px";
        host.style.top = rect.top + "px";
        document.body.append(host);
      } else if (!home && newResult) reset();
      sync();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      bounds.disconnect();
      observer.disconnect();
      desktop.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("webglcontextlost", lost);
      world.removeEventListener("pointermove", aim);
      world.removeEventListener("pointerleave", leave);
      world.classList.remove("has-depth");
      paper?.dispose();
      host.remove();
      host.removeAttribute("style");
      host.classList.remove("in-flight", "docked", "painted");
    },
  };
}
