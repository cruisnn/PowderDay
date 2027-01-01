import { createFlight } from "./flight.js";
import { clamp, CUT, DURATION, ease, frameAt } from "./sequence.js";

// A playing video advances normally. When scrubbing, keep just the latest seek
// queued behind a decode, including the final frame after scrolling stops.
function media(video, src) {
  let goal = 0, playing = false, pending = false, lastSync = 0;
  function seek() {
    if (!pending || playing || !video.readyState || video.seeking) return;
    pending = false;
    if (Math.abs(video.currentTime - goal) > 0.001) video.currentTime = goal;
  }
  video.onloadedmetadata = video.onseeked = seek;
  video.onloadeddata = seek;
  function pause() {
    pending = playing = false;
    if (!video.paused) video.pause();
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
      pending = false;
      lastSync = -1;
      if (video.readyState) video.currentTime = time;
      video.play().catch(() => { /* The still stays visible when autoplay is blocked. */ });
    } else if (Math.abs(time - video.currentTime) > 0.075 && time - lastSync > 0.7 && video.readyState >= 3 && !video.seeking) {
      // Recover after buffering, without starting a seek loop on slow decoders.
      lastSync = time;
      video.currentTime = time;
    }
  }
  function clear() {
    pause();
    if (!video.hasAttribute("src")) return;
    video.removeAttribute("src");
    video.load();
  }
  return { show, pause, clear };
}

export function initIntro(stage) {
  const $ = selector => stage.querySelector(selector);
  const home = $(".home"), flight = $(".flight"), film = $(".film-open");
  const opener = $(".turn"), vista = $(".vista"), skip = $("#skip"), scene = $("#scene");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const turn = media(film, "site/utsuroi.mp4");
  const grid = $(".turn-media"), badge = $(".vista-mark");
  let gallery, reels = [], request, last, started, waitingForFilm, t = 0, target = 0;
  const range = () => stage.scrollHeight - stage.clientHeight;
  const auto = () => stage.dataset.mode === "auto";

  function render(position) {
    t = position;
    const f = frameAt(t), homeNow = f.phase === "home";
    if (f.s >= 1 && f.s < 12.28 && !gallery) {
      gallery = createFlight(flight);
      reels = gallery.tracks.map(({ film, src }) => media(film, src));
      // Decode the three first frames behind the opening turn.
      for (const track of reels) track.show(0, false);
    }
    if (stage.dataset.intro !== f.phase) stage.dataset.intro = f.phase;
    // Tiny trackpad nudges should never leave an apparently usable home inert.
    const usable = homeNow || (!auto() && f.home > 0);
    if (home.inert === usable) {
      home.inert = !usable;
      skip.hidden = usable;
    }
    const hold = f.s >= CUT || f.pull > 0.3;
    if (opener.hidden !== (f.exit === 1)) opener.hidden = f.exit === 1;
    if (!opener.hidden) {
      const time = Math.min(f.s, CUT);
      turn.show(time, auto() && !hold);
      const pan = time < 1.8 ? 62 - 31 * (1 - Math.cos(Math.PI * time / 1.8)) / 2
        : 31 + 28 * (1 - Math.cos(Math.PI * (time - 1.8) / 1.65)) / 2;
      const focus = pan + (45.5 - pan) * f.pull;
      grid.style.setProperty("--pan", `calc(${focus}cqw - ${focus}%)`);
      grid.classList.toggle("held", hold);
      grid.style.setProperty("--pull", f.pull);
      opener.style.opacity = 1 - ease(f.exit, 0.35, 1);
      opener.style.transform = `translate3d(calc(var(--depart-x) * ${f.pull} - ${64 * f.exit}cqw),calc(var(--depart-y) * ${f.pull}),calc(var(--depart-z) * ${f.pull} + ${440 * f.exit}px)) rotateY(${10 * f.pull}deg) rotateX(${-4 * f.pull}deg)`;
    } else turn.pause();

    for (const track of reels) {
      if (f.s >= CUT && f.s < 12.08) track.show(f.reel, auto() && f.reel < 8.76);
      else track.pause();
    }
    gallery?.render(f);

    if (vista.hidden !== !f.mountain) vista.hidden = !f.mountain;
    if (!vista.hidden) {
      const closed = 1 - f.expand;
      vista.style.setProperty("--closed", closed);
      vista.style.opacity = ease(f.s, 11.45, 12.08);
      vista.style.transform = f.mountain === 1 ? "none" : `translate3d(0,0,${-620 * (1 - f.mountain)}px)`;
      badge.style.transform = `translate(-50%,calc(-50% - ${f.expand * 20}cqh))`;
      badge.style.opacity = 1 - ease(f.expand, 0.1, 0.88);
    }
    skip.style.opacity = clamp((13.15 - f.s) / 0.22);
    skip.style.pointerEvents = f.home > 0 ? "none" : "";
    home.style.setProperty("--arrival", f.home);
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
      for (const track of reels) track.clear();
    }
  }

  // A queued animation timestamp can predate the first decoded frame by a
  // second on a cold launch. Sample both clocks together at playback start.
  film.addEventListener("playing", () => {
    if (!auto() || !waitingForFilm) return;
    started = performance.now() - film.currentTime * 1000;
    waitingForFilm = false;
  });

  function tick(now) {
    request = 0;
    if (auto()) {
      if (waitingForFilm) {
        if (!film.error && now - started < 3000) {
          request = requestAnimationFrame(tick);
          return;
        }
        started = now - CUT * 1000;
        waitingForFilm = false;
      }
      const elapsed = Math.max(0, now - started) / 1000;
      if (elapsed >= DURATION) return land(document.activeElement === skip);
      render(elapsed / DURATION);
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
    turn.pause();
    for (const track of reels) track.pause();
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
    // Prepare the hidden photograph and the home artwork before the camera reaches them.
    for (const image of stage.querySelectorAll(".flight img, .home img")) {
      image.decode().catch(() => { /* Normal rendering can still use a later load. */ });
    }
    skip.textContent = "Skip Intro";
    waitingForFilm = true;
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
  else {
    // Get the poster and the static UI through their first paint before starting
    // the camera. Loading the muted opener can overlap that work.
    film.poster = "site/utsuroi.jpg";
    turn.show(0, false);
    request = requestAnimationFrame(() => { request = requestAnimationFrame(play); });
  }
  return { pause };
}
