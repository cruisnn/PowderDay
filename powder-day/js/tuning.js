// Metadata stays separate from the flat numeric object used by the game and clipboard.
const param = (group, label, value, min, max, step) => ({ group, label, default: value, min, max, step });
const camera = "Camera", sky = "Atmosphere", ride = "Riding & Feel", audio = "Audio Stems";

export const DEFAULT_TUNING = {
  camDistance: param(camera, "Distance", 8, 4, 14, .1),
  camHeight: param(camera, "Height", 2.6, 1.2, 4.5, .1),
  fovBase: param(camera, "Base FOV", 60, 48, 72, 1),
  fovKick: param(camera, "FOV kick", 10, 0, 22, 1),
  springStiffness: param(camera, "Spring", 12, 4, 24, .5),
  fogDensity: param(sky, "Fog density", 1, .2, 2.5, .01),
  exposure: param(sky, "Exposure", 1, .6, 1.5, .01),
  bloomStrength: param(sky, "Bloom", .35, 0, 1.5, .01),
  speedScale: param(ride, "Speed", 1, .6, 1.5, .01),
  carveGrip: param(ride, "Carve grip", 1, .5, 1.8, .01),
  edgeSpring: param(ride, "Edge spring", 1, .5, 2, .01),
  coyoteMs: param(ride, "Coyote ms", 100, 0, 200, 5),
  bufferMs: param(ride, "Buffer ms", 100, 0, 200, 5),
  hitstopMs: param(ride, "Hitstop ms", 65, 0, 120, 5),
  shakeScale: param(ride, "Shake", 1, 0, 2, .05),
  stemAmbience: param(audio, "Ambience", 1, 0, 1.5, .01),
  stemCarve: param(audio, "Carve", 1, 0, 1.5, .01),
  stemWind: param(audio, "Wind", 1, 0, 1.5, .01),
  stemImpacts: param(audio, "Impacts", 1, 0, 1.5, .01),
  stemMusic: param(audio, "Music", .55, 0, 1.5, .01)
};

export function clampTuning(patch = {}) {
  const values = {};
  for (const [key, spec] of Object.entries(DEFAULT_TUNING)) {
    const value = patch?.[key];
    values[key] = Number.isFinite(value) ? Math.max(spec.min, Math.min(value, spec.max)) : spec.default;
  }
  return values;
}

// Mutates the supplied values in place for live readers. Callbacks get a snapshot
// plus the changed key (null for reset). Copy exports only known numeric fields.
export function mountTuningPanel({ tuning = {}, onChange, onReset, getTelemetry, toggleKey = "Backquote" } = {}) {
  Object.assign(tuning, clampTuning(tuning));
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;inset:auto auto max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));z-index:10000;pointer-events:none";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      :host { color-scheme:dark; font:14px/1.35 system-ui,sans-serif; color:#f3f8ff; }
      button,section { pointer-events:auto; background:#0e1a26ed; color:inherit; border:1px solid #afdcff45; border-radius:12px; }
      button { font:inherit; min-height:44px; padding:0 14px; cursor:pointer; }
      button:hover { background:#224359; }
      :focus-visible { outline:2px solid #8ff3de; outline-offset:1px; }
      section { width:min(336px,92vw); max-height:calc(100dvh - 100px - env(safe-area-inset-bottom)); overflow:auto;
        overscroll-behavior:contain; box-sizing:border-box; padding:0 14px; margin-bottom:6px; backdrop-filter:blur(16px); }
      header,footer { position:sticky; background:#101f2f; padding:10px 0; z-index:1; }
      header { top:0; color:#b8deed; font-variant-numeric:tabular-nums; }
      footer { bottom:0; display:flex; flex-wrap:wrap; gap:6px; }
      footer button { flex:auto; padding:0 6px; }
      h3 { color:#92efdc; margin:12px 0 4px; font-size:14px; }
      label { display:grid; grid-template-columns:86px 1fr 42px; align-items:center; gap:6px; min-height:40px; }
      input { width:100%; min-width:0; margin:0; height:32px; accent-color:#92efdc; cursor:pointer; }
      output { text-align:right; font-variant-numeric:tabular-nums; }
      textarea { width:100%; height:80px; }
    </style>
    <section hidden id="panel" aria-label="Live tuning">
      <header></header><div></div>
      <textarea hidden readonly aria-label="Tuning JSON"></textarea>
      <footer><button id="reset">Reset Defaults</button><button id="copy">Copy JSON</button></footer>
    </section>
    <button id="chip" aria-expanded="false" aria-controls="panel">Tune</button>`;

  const find = selector => root.querySelector(selector);
  const panel = find("section"), chip = find("#chip"), fields = find("div");
  const copy = find("#copy"), fallback = find("textarea");
  const controls = new Map();
  let group, timer;
  function refresh() {
    copy.textContent = "Copy JSON";
    fallback.hidden = true;
    for (const [key, { input, output }] of controls) {
      input.value = tuning[key];
      output.value = tuning[key];
    }
  }

  for (const [key, spec] of Object.entries(DEFAULT_TUNING)) {
    if (group !== spec.group) {
      group = spec.group;
      const title = document.createElement("h3");
      title.textContent = group;
      fields.append(title);
    }
    const label = document.createElement("label");
    const input = document.createElement("input"), output = document.createElement("output");
    Object.assign(input, { type: "range", name: key, min: spec.min, max: spec.max, step: spec.step });
    input.setAttribute("aria-label", spec.label);
    input.oninput = () => {
      tuning[key] = input.valueAsNumber;
      output.value = tuning[key];
      copy.textContent = "Copy JSON";
      fallback.hidden = true;
      onChange?.(clampTuning(tuning), key);
    };
    label.append(spec.label, input, output);
    fields.append(label);
    controls.set(key, { input, output });
  }

  find("#reset").onclick = () => {
    Object.assign(tuning, clampTuning());
    refresh();
    onReset?.(clampTuning(tuning));
    onChange?.(clampTuning(tuning), null);
  };
  copy.onclick = async () => {
    const json = JSON.stringify(clampTuning(tuning), null, 2);
    try {
      await navigator.clipboard.writeText(json);
      copy.textContent = "Copied";
    } catch {
      fallback.value = json;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      copy.textContent = "Select JSON";
    }
  };

  function readout() {
    const { fps, phase, speed, calls, tris } = getTelemetry?.() ?? {};
    const parts = [phase];
    for (const [value, unit] of [[fps, "FPS"], [speed, "km/h"], [calls, "calls"], [tris, "tris"]]) {
      if (Number.isFinite(value)) parts.push(Math.round(value) + " " + unit);
    }
    find("header").textContent = parts.filter(Boolean).join(" / ") || "Live tuning";
  }
  function toggle(open = panel.hidden) {
    clearInterval(timer);
    panel.hidden = !open;
    chip.hidden = !open && !!host.dataset.compact;
    chip.setAttribute("aria-expanded", String(open));
    chip.textContent = open ? "Close tuning" : "Tune";
    if (open) {
      refresh();
      readout();
      if (getTelemetry) timer = setInterval(readout, 250);
    } else chip.blur();
  }
  function keyboard(e) {
    if (e.code === toggleKey && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey &&
        !e.target.isContentEditable && !e.target.matches?.("textarea,input,select")) {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    } else if (e.target === host) {
      if (e.key === "Escape") toggle(false);
      e.stopPropagation();
    }
  }
  chip.onclick = () => toggle();
  document.body.append(host);
  window.addEventListener("keydown", keyboard, true);
  return {
    tuning, toggle,
    setCompact(value) { host.dataset.compact = value ? "yes" : ""; chip.hidden = value && panel.hidden; },
    destroy() {
      clearInterval(timer);
      window.removeEventListener("keydown", keyboard, true);
      host.remove();
    }
  };
}
