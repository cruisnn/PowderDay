function prepareWipe(vista, clip) {
  const wipe = vista.querySelector(".hero-wipe") || document.createElement("div");
  wipe.classList.add("hero-wipe");
  wipe.setAttribute("aria-hidden", "true");
  wipe.innerHTML = `
    <img src="../assets/brand/wordmark.svg" width="1988" height="361" alt="">
    <svg viewBox="0 0 600 54" fill="none" focusable="false">
      <path pathLength="1" d="M4 35 C165 -32 317 83 596 8"/>
      <path pathLength="1" d="M4 43 C165 -24 317 91 596 16"/>
    </svg>`;
  clip.after(wipe);
}

export function initHero(vistaEl) {
  const clip = vistaEl.querySelector(".film-open");
  const snow = vistaEl.querySelector(".snow");
  const copy = vistaEl.querySelector(".hero-copy");
  const scene = vistaEl.querySelector("#scene");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  const classes = vistaEl.classList;
  let serial = 0, safety, cue, pause, hold;
  prepareWipe(vistaEl, clip);

  function updateTitles() {
    const clean = classes.contains("clean");
    copy.inert = clean || classes.contains("waiting");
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
    clip.onplaying = clip.ontimeupdate = clip.onended = clip.onerror = null;
    clip.pause();
    classes.remove("playing");
  }

  function showStill() {
    stop();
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
    phase("opening");
    safety = setTimeout(showStill, 6500);

    function fail() {
      if (version === serial) showStill();
    }

    // The veil stays opaque until the film is hidden and Yotei is decoded.
    function fadeFilm() {
      clearTimeout(cue);
      clip.ontimeupdate = clip.onended = clip.onplaying = null;
      classes.remove("playing");
      pause = setTimeout(async () => {
        clip.pause();
        try { await snow.decode(); } catch { return fail(); }
        if (version !== serial) return;
        hold = setTimeout(() => {
          stop();
          phase("settled");
        }, Math.max(0, releaseAt - performance.now()));
      }, 450);
    }

    let releaseAt;
    function sync() {
      clearTimeout(cue);
      const time = clip.currentTime;
      if (!classes.contains("wiping") && time >= 3.45) {
        if (time >= 4.35) return showStill();
        phase("wiping");
        releaseAt = performance.now() + 1650;
      }
      const fadeAt = Math.min(4.25, (clip.duration || Infinity) - 0.48);
      if (clip.ended || time >= fadeAt) {
        return classes.contains("wiping") ? fadeFilm() : showStill();
      }
      // Recheck the media clock at the cue even when timeupdate is sparse.
      const next = Math.min(time < 3.45 ? 3.45 : Infinity, fadeAt);
      cue = setTimeout(sync, Math.max(40, (next - time) * 1000));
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

  vistaEl.querySelector("#replay").onclick = play;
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
