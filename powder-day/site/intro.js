import { createFlight } from "./flight.js";
import { clamp, DURATION, frameAt } from "./sequence.js";

// A playing video advances normally. When scrubbing, keep just the latest seek
// queued behind a decode, including the final frame after scrolling stops.
function media(video, src) {
  let goal = 0, playing = false, pending = false, lastSync = 0;
  function seek() {
    if (!pending || playing || !video.readyState || video.seeking) return;
    pending = false;
    if (Math.abs(video.currentTime - goal) > 0.017) video.currentTime = goal;
  }
  video.onloadedmetadata = video.onseeked = seek;
  video.onloadeddata = () => video.classList.add("ready");
  function pause() {
    pending = playing = false;
    video.pause();
  }
  function show(time, auto) {
    goal = time;
    if (!video.hasAttribute("src")) {
      video.muted = video.defaultMuted = true;
      video.preload = "auto";
      video.src = src;
    }
    if (!auto) {
      if (playing) pause();
      pending = true;
      seek();
    } else if (!playing) {
      playing = true;
      lastSync = -1;
      if (video.readyState) video.currentTime = time;
      video.play().catch(() => { /* The still stays visible when autoplay is blocked. */ });
    } else if (time - video.currentTime > 0.18 && time - lastSync > 0.7 && video.readyState >= 3 && !video.seeking) {
      // Recover after buffering, without starting a seek loop on slow decoders.
      lastSync = time;
      video.currentTime = time;
    }
  }
  function clear() {
    pause();
    if (!video.hasAttribute("src")) return;
    video.classList.remove("ready");
    video.removeAttribute("src");
    video.load();
  }
  return { show, pause, clear };
}

export function initIntro(stage) {
  const $ = selector => stage.querySelector(selector);
  const home = $(".home"), flight = $(".flight"), film = $(".film-open");
  const marks = stage.querySelectorAll(".wordmark");
  const wings = stage.querySelectorAll(".wing"), skip = $("#skip"), scene = $("#scene");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const turn = media(film, "site/utsuroi.mp4");
  let gallery, reel, active, request, last, started, t = 0, target = 0;
  const range = () => stage.scrollHeight - stage.clientHeight;
  const auto = () => stage.dataset.mode === "auto";

  function render(position) {
    t = position;
    const f = frameAt(t), homeNow = f.phase === "home";
    const inFlight = ["opening", "montage", "closing"].includes(f.phase);
    if ((inFlight || f.phase === "wordmark") && !gallery) {
      gallery = createFlight(flight);
      reel = media(gallery.cut, "site/community-cut.mp4");
    }
    const next = f.phase === "film" ? turn : inFlight ? reel : null;
    if (next !== active) {
      active?.pause();
      active = next;
    }
    if (stage.dataset.intro !== f.phase) {
      stage.dataset.intro = f.phase;
      flight.hidden = !inFlight;
    }
    // Tiny trackpad nudges should never leave an apparently usable home inert.
    const usable = homeNow || (!auto() && f.home > 0.82);
    if (home.inert === usable) {
      home.inert = !usable;
      skip.hidden = usable;
    }
    if (next) next.show(next === turn ? f.s : f.reel, auto());
    if (f.phase === "film") {
      film.style.opacity = f.film;
      // Follow Blaize across the landscape shot when a phone crops the sides.
      const pan = f.s < 1.8 ? 62 - 31 * (1 - Math.cos(Math.PI * f.s / 1.8)) / 2
        : 31 + 28 * (1 - Math.cos(Math.PI * (f.s - 1.8) / 1.65)) / 2;
      film.style.setProperty("--pan", `calc(${pan}cqw - ${pan}%)`);
    }
    if (f.phase !== "montage" && !homeNow) {
      for (const mark of marks) {
        mark.style.opacity = f.ink;
        mark.style.transform = `translate(-50%,-50%) scale(${0.965 + 0.035 * f.ink})`;
      }
    }
    if (f.phase !== "montage") {
      wings[0].style.transform = `translate3d(${-50 * f.split}%,0,0)`;
      wings[1].style.transform = `translate3d(${54 * f.split}%,0,0)`;
    }
    if (inFlight) gallery.render(f.reel);
    skip.style.opacity = 1 - f.home;
    if (homeNow || f.phase === "reveal" || f.phase === "lock") {
      home.style.setProperty("--arrival", clamp((f.home - 0.45) / 0.55));
    }
  }

  function land(focus = false) {
    cancelAnimationFrame(request);
    request = 0;
    stage.dataset.mode = motion.matches ? "still" : "explore";
    stage.tabIndex = motion.matches ? -1 : 0;
    target = 1;
    render(1);
    stage.scrollTop = range();
    if (focus) $("#hub-title").focus({ preventScroll: true });
    if (motion.matches) {
      turn.clear();
      reel?.clear();
    }
  }

  function tick(now) {
    request = 0;
    if (auto()) {
      // Honour the actual powder frame. A failed or stalled film cannot trap the visitor.
      const elapsed = (now - started) / 1000;
      if (stage.dataset.intro === "film") {
        if (film.currentTime < 3.45 && !film.error && elapsed - film.currentTime < 3) {
          render(film.currentTime / DURATION);
        } else {
          started = now - 3450;
          render(3.45 / DURATION);
        }
      } else {
        if (elapsed >= DURATION) return land(document.activeElement === skip);
        render(elapsed / DURATION);
      }
    } else {
      const weight = 1 - Math.exp(-Math.max(1, now - last) / 65);
      const position = t + (target - t) * weight;
      render(Math.abs(position - target) < 0.0004 ? target : position);
      if (t === target) return;
    }
    last = now;
    request = requestAnimationFrame(tick);
  }

  function pause() {
    cancelAnimationFrame(request);
    request = 0;
    active?.pause();
    if (auto()) {
      stage.dataset.mode = "explore";
      stage.tabIndex = 0;
      skip.textContent = "Back to home";
      stage.scrollTop = t * range();
    }
    target = t;
  }

  function play() {
    if (motion.matches || document.hidden) return land();
    cancelAnimationFrame(request);
    stage.dataset.mode = "auto";
    stage.tabIndex = -1;
    stage.scrollTop = 0;
    film.poster = "site/utsuroi.jpg";
    skip.textContent = "Skip Intro";
    started = performance.now();
    render(0);
    request = requestAnimationFrame(tick);
  }

  // Native scrolling is enabled only after the first pass. The viewport stays pinned.
  stage.addEventListener("scroll", () => {
    if (auto() || motion.matches || document.querySelector("dialog[open]")) return;
    target = clamp(stage.scrollTop / Math.max(1, range()));
    if (target === t || request) return;
    skip.textContent = "Back to home";
    last = performance.now();
    request = requestAnimationFrame(tick);
  }, { passive: true });
  addEventListener("resize", () => {
    if (!auto()) stage.scrollTop = target * range();
  });
  function titles(hide) {
    stage.classList.toggle("clean", hide);
    for (const el of [$(".hero-copy"), $(".hub-deck")]) el.inert = hide;
    scene.setAttribute("aria-pressed", String(hide));
    scene.querySelector("span").textContent = hide ? "Show titles" : "Hide titles";
  }
  skip.onclick = () => {
    titles(false);
    land(true);
  };
  scene.onclick = () => titles(!stage.classList.contains("clean"));
  $("#replay").onclick = () => {
    titles(false);
    play();
    skip.focus({ preventScroll: true });
  };
  addEventListener("keydown", e => {
    if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
    if (t !== 1) land(true);
    else titles(false);
  });
  addEventListener("hashchange", () => { if (location.hash === "#hub") land(true); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && auto()) land();
  });
  motion.addEventListener("change", () => land());
  if (motion.matches || navigator.connection?.saveData || location.hash === "#hub") land();
  else play();
  return { pause };
}
