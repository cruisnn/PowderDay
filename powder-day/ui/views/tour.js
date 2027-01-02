import { h } from "../parts/dom.js";
import { LINES } from "../../js/lines.js";

export const routeKeys = [...LINES.map(({ name }, i) => (i + 1) + " " + name), "0 Free"].join(" · ");

// The sheet holds the simulation. Only mark existing controls, so closing it
// leaves the rider's ticket, line and Ride menu as they were.
export function tourPanel(ctx, { hud }) {
  const touch = ctx.root.dataset.touch === "yes", park = ctx.game.state.run === "park";
  const kit = ctx.game.S?.kit || ctx.save?.data?.rider || {};
  const steps = [
    ["steer", ".pads-steer, .pad--tuck, .pad--brake", "Find your turn", touch
      ? "Drag across the snow or use the arrows to steer. Hold Tuck to go faster or Brake to slow down."
      : "Steer with A and D or the left and right arrows. Hold up to tuck for speed or down to brake."],
    ["jump", ".pad--pop", "Jump off the lip", "Hold " + (touch ? "Jump" : "Space") + " to crouch. Release at the edge of the jump. A longer crouch gives you more height."],
    ["tricks", ".pads-steer, .pad--tuck, .pad--brake, .pad--pop", "Spin, flip and grab", touch
      ? "Pop and steer briefly for a 180 to switch. Keep steering to spin further. Press Tuck or Brake again to flip. Hold Jump to grab, then let go before you land."
      : "Pop and tap A or D for a 180 to switch. Hold for more turns. Add a fresh W or S press in the air to flip. Hold G to grab."],
    ["mouse", ".ride-grab", "Choose a grab", "Drag with the left mouse button to steer or click to jump. Scroll to pick a grab, then hold the right button in the air. " +
      (touch ? "On touch, open Ride and tap the grab name." : "Z and X also cycle through grabs.")],
    ["freestyle", ".ride-tricks", "Choose a trick", touch
      ? "Tap the trick name to open the live tray. Cycle with the arrows, tap Arm, then jump. Use starts a trick in midair. Cancel gives you control again. The run keeps going."
      : "K opens the live tray without pausing. Cycle with [ and ] or the arrows. Press T to arm a trick, start one midair or exit a rail. Press T again for manual control. Hold G or the right mouse button to change the grab."],
    ["freeze", ".tab--freeze", "Freeze the moment", "Tap the camera, press F or middle-click to stop mid-turn. Drag to look around. Choose Carry on to resume."],
    ["ticket", ".ride-ticket", "Read your ticket", "Tap Ticket or press H to show or hide speed, time and score. " +
      (park ? "Watch the clock change to airtime and peak height on a jump." : "In the Terrain Park, choose a line with " + routeKeys + ".")]
  ];
  if (park) steps.push(
    ["rail", ".pad--pop", "Jump onto a rail", "Aim down the middle. " + (touch ? "Tap Jump" : "Click or release Space") + " just before the short blue line. Steer on the rail to turn sideways. Keep turning or hold Brake as you pop off for a spin or backflip. Ease off to land."],
    ["press", ".pads-do", "Press, slide or butter", touch
      ? "Hold Nose or Tail along the rail to press. Turn across and ease off steering for a noseslide or tailslide. Keep steering with the end held for a butter 180. Tuck or Brake across the rail tweaks a blunt."
      : "Hold Q for nose or E for tail. Ride straight to press, turn across and release A or D to slide, or keep steering to butter 180. W or S across the rail tweaks a blunt."],
    ...(!touch ? [["axis", ".ride-tricks", "Tilt a spin", "Spin with A or D. Before grabbing, add Q or E to bank a cork, W to dive into a misty or S to roll into a rodeo."]] : []),
    ["edge", ".pads-steer", "Land your first spin", "Hold to build rotation. Release just before you line up. Land on an edge to carve away. Too far sideways and you catch an edge."],
    ["lines", ".ride-lines", "Choose a park line", routeKeys + ". On a phone, tap Ride to see the lines. Steer to leave a guide and ride free."]);

  let index = 0;
  const count = h("span"), title = h("h2.lop-small-title"), body = h("p");
  const progress = h("progress", { max: steps.length, "aria-hidden": "true" });
  const lesson = h("div.tour-lesson", { "aria-live": "polite", "aria-atomic": "true", "data-first": true, tabindex: "-1" },
    h("p.tour-count.lop-sign", null, "How to Play · Paused", count), progress, title, body);
  const skip = h("button.tour-skip", { type: "button", onclick: () => view.close(true) }, "Skip");
  const back = h("button.tour-back", { type: "button", onclick: () => show(index - 1) }, "Back");
  const next = h("button.tour-next", { type: "button", onclick: () => index === steps.length - 1 ? view.close(true) : show(index + 1) });
  const el = h("section.tour-card", null, lesson, h("div.tour-actions", null, skip, back, next));
  const clear = () => {
    for (const node of hud.querySelectorAll(".tour-target")) node.classList.remove("tour-target");
    delete hud.dataset.tour;
  };
  function show(i) {
    clear();
    index = i;
    const [id, controls, heading, copy] = steps[i];
    hud.dataset.tour = el.dataset.step = id;
    for (const node of hud.querySelectorAll(controls)) node.classList.add("tour-target");
    count.textContent = (i + 1) + " of " + steps.length;
    progress.value = i + 1;
    title.textContent = heading;
    body.textContent = copy;
    next.textContent = i === steps.length - 1 ? "Done" : "Next";
    if (!i && document.activeElement === back) next.focus({ preventScroll: true });
    back.disabled = !i;
    lesson.scrollTop = 0;
  }
  const view = { label: "How to Play. Run paused.", el, destroy: clear };
  show(0);
  return view;
}
