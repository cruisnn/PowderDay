import { SOCIAL_PROOF } from "../../shared/content.js";

function prepareWipe(vista, clip, proof) {
  const wipe = vista.querySelector(".hero-wipe") || document.createElement("div");
  wipe.classList.add("hero-wipe");
  wipe.setAttribute("aria-hidden", "true");
  const frame = document.createElement("div");
  frame.className = "hero-wipe-frame";
  wipe.replaceChildren(frame);
  // Only fixed artwork and structure belong in this template.
  frame.innerHTML = `
    <div class="hero-wipe-core">
      <span class="hero-roots"></span>
      <img src="../assets/brand/wordmark.svg" width="1988" height="361" alt="">
      <svg viewBox="0 0 600 54" fill="none" focusable="false">
        <path pathLength="1" d="M4 35 C165 -32 317 83 596 8"/>
        <path pathLength="1" d="M4 43 C165 -24 317 91 596 16"/>
      </svg>
      <p>Real roots in the snow. Now building a global community beyond the comment box.</p>
    </div>
    <div class="hero-hype-stage"></div>`;
  const { since, followers, posts, hypeCards } = proof;
  wipe.querySelector(".hero-roots").textContent = `Since ${since} · ${followers} followers · ${posts} posts`;
  const stage = wipe.querySelector(".hero-hype-stage");
  const counters = [];
  for (const [index, corner] of ["tl", "tr", "bl", "br"].entries()) {
    const item = { ...SOCIAL_PROOF.hypeCards[index], ...hypeCards?.[index] };
    const card = document.createElement("div");
    card.className = `hype-card hype-card--${corner}`;
    const source = document.createElement("strong");
    source.textContent = `${item.platform} · ${item.badge ?? item.handle}`;
    card.append(source);
    const body = document.createElement("p");
    const meta = document.createElement("small");
    if (Number.isFinite(item.statTarget)) {
      const stat = document.createElement("span");
      stat.className = "hype-stat";
      card.append(stat);
      counters.push({ stat, item });
      body.textContent = item.statLabel;
      // Keep the two short highlights that fit the intro.
      meta.textContent = index === 0
        ? `${followers} followers · ${posts} posts`
        : `${item.meta.split(" · ")[0]} · ${proof.replyRate} replies`;
    } else {
      body.textContent = item.quote;
      meta.textContent = item.meta;
    }
    card.append(body, meta);
    stage.append(card);
  }
  clip.after(wipe);
  return counters;
}

export function initHero(vistaEl, options = {}) {
  const clip = vistaEl.querySelector(".film-open");
  const snow = vistaEl.querySelector(".snow");
  const copy = vistaEl.querySelector(".hero-copy");
  const portals = vistaEl.querySelector(".hub-portal-host");
  const scene = vistaEl.querySelector("#scene");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const classes = vistaEl.classList;
  const counters = prepareWipe(vistaEl, clip, { ...SOCIAL_PROOF, ...options.socialProof });
  let serial = 0, safety, cue, pause, hold, frame;

  function drawCounters(progress) {
    const eased = 1 - (1 - progress) ** 3;
    for (const { stat, item } of counters) {
      const value = (item.statTarget * eased).toFixed(item.statDecimals ?? 0);
      stat.textContent = value + item.statSuffix;
    }
  }

  function updateTitles() {
    const clean = classes.contains("clean");
    copy.inert = clean || classes.contains("waiting");
    if (portals) portals.inert = copy.inert;
    scene.setAttribute("aria-pressed", String(clean));
    scene.title = clean ? "Show titles" : "Hide titles";
    scene.setAttribute("aria-label", scene.title);
  }

  function phase(state) {
    vistaEl.dataset.heroState = state;
    classes.toggle("waiting", state === "opening" || state === "wiping");
    classes.toggle("wiping", state === "wiping");
    classes.toggle("settled", state === "settled");
    updateTitles();
  }

  function stop() {
    serial++;
    clearTimeout(safety);
    clearTimeout(cue);
    clearTimeout(pause);
    clearTimeout(hold);
    cancelAnimationFrame(frame);
    clip.onplaying = clip.ontimeupdate = clip.onended = clip.onerror = null;
    clip.pause();
    classes.remove("playing");
  }

  function showStill() {
    stop();
    classes.remove("clean");
    if (clip.hasAttribute("src")) {
      clip.removeAttribute("src");
      clip.load();
    }
    phase("still");
  }

  async function play() {
    classes.remove("clean");
    if (motion.matches || connection?.saveData) return showStill();
    stop();
    const version = serial;
    drawCounters(0);
    phase("opening");
    safety = setTimeout(showStill, 9500);

    function fail() {
      if (version === serial) showStill();
    }

    function sync() {
      clearTimeout(cue);
      // Use the film clock so buffering cannot reveal the cards early.
      const remaining = 3.45 - clip.currentTime;
      if (remaining > 0) {
        if (clip.ended) return fail();
        cue = setTimeout(sync, Math.max(16, remaining * 1000));
        return;
      }
      clip.ontimeupdate = clip.onended = clip.onplaying = null;
      phase("wiping");
      const start = performance.now();
      const releaseAt = start + 2900;
      function tick(now) {
        const progress = Math.max(0, Math.min(1, (now - start) / 1100));
        drawCounters(progress);
        if (progress < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);

      // Keep the film painted until the snow bloom covers it.
      pause = setTimeout(async () => {
        clip.pause();
        classes.remove("playing");
        try { await snow.decode(); } catch { return fail(); }
        if (version !== serial) return;
        hold = setTimeout(() => {
          stop();
          phase("settled");
        }, Math.max(0, releaseAt - performance.now()));
      }, 320);
    }

    clip.muted = clip.defaultMuted = clip.playsInline = true;
    clip.loop = false;
    clip.onplaying = () => {
      if (clip.paused) return;
      classes.add("playing");
      sync();
    };
    clip.ontimeupdate = clip.onended = sync;
    clip.onerror = fail;
    try {
      if (clip.hasAttribute("src")) clip.currentTime = 0;
      else clip.src = "site/utsuroi.mp4";
      await clip.play();
    } catch {
      fail();
    }
  }

  vistaEl.querySelector("#replay").onclick = () => {
    // On phones the controls can be below the visible part of the opening.
    if (vistaEl.getBoundingClientRect().top < 0) {
      vistaEl.scrollIntoView({ block: "start", behavior: "instant" });
    }
    play();
  };
  scene.onclick = () => {
    classes.toggle("clean");
    updateTitles();
  };
  function respectPreference() {
    if (motion.matches || connection?.saveData) showStill();
  }
  motion.addEventListener("change", respectPreference);
  connection?.addEventListener?.("change", respectPreference);
  play();
}
