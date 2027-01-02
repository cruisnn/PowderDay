import { createFlight } from "./flight.js";
import { clamp, CUT, DURATION, REEL, frameAt } from "./sequence.js";

// A playing video advances normally. When scrubbing, keep just the latest seek
// queued behind a decode, including the final frame after scrolling stops.
function media(video, src) {
  let goal = 0, playing = false, pending = false, blocked = false, lastSync = 0;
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
  function prime() {
    if (video.hasAttribute("src")) return;
    video.muted = video.defaultMuted = true;
    video.preload = "auto";
    video.src = src;
  }
  function show(time, auto) {
    goal = time;
    prime();
    if (!auto) {
      if (playing) pause();
      pending = true;
      seek();
    } else if (!playing) {
      playing = true;
      blocked = false;
      lastSync = -1;
      if (video.readyState) video.currentTime = time;
      video.play().catch(() => { blocked = true; });
    } else if (time - video.currentTime > 0.3 && time - lastSync > 0.7 && video.readyState >= 3 && !video.seeking) {
      lastSync = time;
      video.currentTime = time;
    }
  }
  function lead(time) {
    if (blocked || video.error) return 0;
    if (playing && video.ended) return video.currentTime - time;
    return playing && !video.paused && !video.seeking && video.readyState >= 3 ? video.currentTime - time : null;
  }
  function clear() {
    pause();
    if (!video.hasAttribute("src")) return;
    video.classList.remove("ready");
    video.removeAttribute("src");
    video.load();
  }
  return { show, pause, prime, lead, clear };
}

export function initIntro(stage) {
  const $ = selector => stage.querySelector(selector);
  const home = $(".home"), flight = $(".flight"), film = $(".film-open");
  const filmTag = $(".film-tag"), bloom = $(".bloom"), parting = $(".parting");
  const skip = $("#skip"), scene = $("#scene");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => motion.matches || !!navigator.connection?.saveData;
  const turn = media(film, "site/utsuroi.mp4");
  const arrival = {};
  let gallery, reel, active, request, last, clock = 0, patience = 0, owed = 0, t = 0, target = 0;
  const range = () => stage.scrollHeight - stage.clientHeight;
  const auto = () => stage.dataset.mode === "auto";
  stage.clock = () => t * DURATION;

  function render(position) {
    t = position;
    const f = frameAt(t), homeNow = f.phase === "home";
    if (!gallery && !homeNow && f.s > 0.7) {
      gallery = createFlight(flight);
      reel = media(gallery.cut, "site/community-cut.mp4");
      $(".snow")?.decode?.().catch(() => {});
    }
    const next = f.film ? turn : f.s < CUT + REEL ? reel : null;
    if (next !== active) {
      active?.pause();
      active = next;
    }
    if (stage.dataset.intro !== f.phase) stage.dataset.intro = f.phase;
    if (flight.hidden === f.flying) flight.hidden = !f.flying;
    const usable = homeNow || (!auto() && f.home > 0.82);
    if (home.inert === usable) {
      home.inert = !usable;
      skip.hidden = usable;
    }
    if (next) next.show(next === turn ? f.s : f.reel, auto());
    if (f.film) {
      if (auto() && reel) reel.prime();
      // Keep Blaize framed across narrow mobile viewports and punch into his spray.
      const pan = f.s < 1.8 ? 62 - 31 * (1 - Math.cos(Math.PI * f.s / 1.8)) / 2
        : 31 + 28 * (1 - Math.cos(Math.PI * Math.min(1, (f.s - 1.8) / 1.65))) / 2;
      film.style.setProperty("--pan", `calc(${pan}cqw - ${pan}%)`);
      film.style.setProperty("--push", (1 + 0.52 * f.push).toFixed(4));
      film.style.setProperty("--roll", (-2.1 * f.push).toFixed(3) + "deg");
    }
    film.style.opacity = f.film ? "1" : "0";
    if (filmTag) {
      filmTag.style.opacity = f.film ? String(clamp(f.s / 0.45) * (1 - f.bloom)) : "0";
    }
    bloom.style.opacity = f.bloom.toFixed(3);
    bloom.style.transform = `scale(${(0.65 + f.bloom * 0.95).toFixed(3)})`;
    if (parting.hidden === (f.veil > 0)) parting.hidden = !(f.veil > 0);
    if (f.veil) {
      parting.style.opacity = f.veil.toFixed(3);
      parting.style.transform = `skewX(-14deg) scaleX(${(1 + 2.4 * f.shutter).toFixed(3)}) translate3d(${(f.shutter * 115).toFixed(1)}%,0,0)`;
    }
    if (f.flying && gallery) {
      flight.style.opacity = f.flightFade.toFixed(3);
      gallery.render(f.s - CUT);
    } else {
      flight.style.opacity = "0";
    }
    // Fade Skip Intro cleanly before the white header docks at 9.05s.
    skip.style.opacity = (1 - clamp((f.s - 8.65) / 0.32)).toFixed(3);
    for (const [name, value] of [["--arrive", f.arrive], ["--mast", f.mast], ["--arrival", f.home]]) {
      if (arrival[name] !== value) home.style.setProperty(name, arrival[name] = value);
    }
  }

  function land(focus = false) {
    cancelAnimationFrame(request);
    request = 0;
    stage.dataset.mode = still() ? "still" : "explore";
    stage.tabIndex = -1;
    target = 1;
    render(1);
    stage.scrollTop = range();
    if (focus) $("#hub-title")?.focus({ preventScroll: true });
    if (still()) {
      turn.clear();
      reel?.clear();
    }
  }

  function tick(now) {
    request = 0;
    const real = Math.max(0, now - last) / 1000, passed = Math.min(0.1, real);
    if (auto()) {
      let step = passed;
      const ahead = active ? active.lead(active === turn ? clock : clock - CUT) : 0;
      owed = Math.min(1, owed + real - passed);
      if (ahead === null) {
        if (patience > 0) {
          patience -= passed;
          step = 0;
        }
      } else if (active) step = Math.min(2 * passed, Math.max(0, passed + ahead * 0.25));
      else step = passed + Math.min(passed, owed);
      owed = Math.max(0, owed - Math.max(0, step - passed));
      clock += step;
      if (clock >= DURATION) return land(document.activeElement === skip);
      render(clock / DURATION);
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
      stage.tabIndex = -1;
      skip.textContent = "Back to home";
      stage.scrollTop = t * range();
    }
    target = t;
  }

  function play() {
    if (still() || document.hidden) return land();
    cancelAnimationFrame(request);
    active?.pause();
    stage.dataset.mode = "auto";
    stage.tabIndex = -1;
    stage.scrollTop = 0;
    film.poster = "site/utsuroi.jpg";
    skip.textContent = "Skip Intro";
    clock = owed = 0;
    patience = 2.5;
    last = performance.now();
    render(0);
    request = requestAnimationFrame(tick);
  }

  stage.addEventListener("scroll", () => {
    if (auto() || still() || document.querySelector("dialog[open]")) return;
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
    for (const el of [$(".hub-editorial"), $(".hub-subdeck")]) if (el) el.inert = hide;
    if (scene) {
      scene.setAttribute("aria-pressed", String(hide));
      scene.querySelector("span").textContent = hide ? "Show home" : "View mountain";
    }
  }
  skip.onclick = () => {
    titles(false);
    land(true);
  };
  if (scene) scene.onclick = () => titles(!stage.classList.contains("clean"));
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
  if (still() || location.hash === "#hub") land();
  else play();
  return { pause };
}
