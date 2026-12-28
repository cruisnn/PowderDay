# Powder Day

A single-player downhill run through a fictional Japanese ski area. Serve the repository root with `python3 -m http.server 8000` and open `http://localhost:8000/` in a WebGL 2 browser. All models and runtime dependencies are local.

## Ski the course

- Press Space or tap Start run. Use the arrow keys or WASD to steer, tuck and brake. The skis follow the broad bends when you release the edges.
- Hold Space to preload a jump and release to pop. In the air, hold left or right to spin and G to grab. Stop turning near a full rotation to land cleanly. On touchscreens, use the two steering buttons and the four action buttons together.
- Steer into the left fork before 360 m for Daily Slalom. Aim between each pair of matching flags. The initial translucent skier sets a reference pace. Finishing all eight gates saves your fastest valid run in this browser. The next run compares each split with that replay. The seed changes at UTC midnight on the next load.
- Choose the right fork for the terrain park. The two lips launch automatically. Centre the skis over the rail to lock on. A clean landing adds speed.
- Hike higher climbs 18 m in nine seconds. Skip climb takes you directly to the upper start. The clock begins when you ski. The narrow 200 m line joins the normal course at the 136 m mark.
- Press R or tap the restart arrow to return to the summit. M toggles the procedural soundscape. Audio starts on the first key or pointer gesture.

## Rebuild the artwork

The checked-in glTF binaries contain the skier joints, forest, volcanic rock, race course, park and base buildings. Cross sections and vertex colours are generated in Blender. With Blender 4.0 and NumPy available to its Python interpreter, run the following from the project root.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/generate_glb_assets.py
```

For a distribution build of Blender using system Python 3.12 without NumPy, install NumPy into an isolated directory and pass it to Blender.

```sh
python3 -m pip install --target /tmp/powder-python numpy==1.26.4
PYTHONPATH=/tmp/powder-python blender --background --factory-startup --python-use-system-env --python-exit-code 1 --python tools/generate_glb_assets.py
```

The exporter writes uncompressed GLBs. No Draco library is required.

## Verify

```sh
npm ci
npx playwright install chromium
npm test
npm run test:browser
```

The browser suite drives real-time runs on desktop and mobile, with Chromium's speaker output muted. Set `POWDER_SHOTS` to a temporary directory to capture the WebGL scenes. The tests check wall time, slalom replay, controls, scoring, model requests, overflow, audio modulation, audio output samples and browser diagnostics.

For live inspection, `window.__POWDER_DEBUG__` exposes the run, course seed, gates, ghost, loaded model names, trail and particle counts. Its `audio` property reads current gain and filter parameters, an analyser peak and effect counters.
