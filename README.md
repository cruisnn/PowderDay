# Powder Day

The last run of the day, from the summit to the village lights. One mountain, one line, about two and a half minutes. A Love of Powder gift.

![Powder Day on a laptop and a phone](reports/opus_rebuild_contact_sheet.png)

You drop in under blue sky, find the rhythm in the bowl, thread the birches while the sun gets low, float off the rollers in the last pink light, then follow the lanterns home. At the bottom the camera turns round so you can see the line you drew. You can keep it as a picture.

There is no score to chase, no timer and no way to fail. Trees dust you with snow and turn you aside. Let go and the hill still carries you down.

## Ski it

| | Keyboard | Phone |
| --- | --- | --- |
| Carve | Hold `←` or `→` (or `A` / `D`) | Slide your thumb left or right |
| Slash | `↓` or `S` | Pull your thumb down |
| Hop | `Space` or `↑` | Flick up |
| Back to the top | `R` | Round arrow |
| Sound | `M` | Speaker |

On a phone the middle of the steering follows your thumb, so changing direction always answers straight away. Sound starts with your first touch or key, and rests when the tab is hidden.

## Run it

There is nothing to build. Serve the folder and open it in any browser with WebGL 2.

```sh
python3 -m http.server 8000
```

Everything is local, about 900 KB before compression. The only library is three.js r170, in `vendor/`.

## How it is made

- **The mountain** (`mountain.js`) is one smooth formula. The skis, trees, camera and drawn snow all ask it for the height, so nothing floats or sinks. It falls 587 metres.
- **The skiing** (`ride.js`) steps 120 times a second. Turning swings the skis, the edges bend your speed round with them, a clean carve keeps its pace and a slash spends it as spray. Lips throw you because the snow really does fall away.
- **The light** (`light.js`) is a colour script, keyed to how far down you are: bluebird, gold, alpenglow, blue hour. Snow is painted in three tones: cobalt shade, a coloured half-light and warm sun. Every other material uses the same light, so it all belongs together.
- **The line** (`trail.js`) is real geometry with two cut edges and a raised lip. It stays for the whole run.
- **The skier** (`skier.js`) is one soft body on springs: ankles, knees and hips that load up, reach and settle, and a scarf that follows.
- **The sound** (`audio.js`) is all made in the browser: snow under the edge, wind, and a felt piano in D major that plays a little more when your turns link up.
- **Keeping it smooth** (`pace.js`): if a device falls behind it gets fewer pixels, never fewer trees. If that does not help, it gets its sharpness back.

There are no model files or textures to download. Every shape is modelled in code when the page opens.

## Check it

```sh
npm ci
npx playwright install chromium
npm test
npm run test:browser
```

`npm test` skis whole runs without a screen: the slope has no cliffs, the best line is clear of trees, steering answers within a tenth of a second, and no way of playing can strand you.

`npm run test:browser` plays the real page at 1440 × 900 and 390 × 844. It fails on any console error, page error, missing file or WebGL error, and on any frame over 200,000 triangles or 40 draw calls. It uses software rendering, so it takes several minutes and says nothing about frame rate. Measure that on a real device.

To take the pictures again, serve the folder on port 4179 and run `node tools/contact-sheet.mjs`.

`window.__POWDER__` is a small window into the game for the tests: the ride, the sound meters and drawing figures.

## Credits

Saira and Hanken Grotesk are used under the SIL Open Font Licence. Their licences are in `assets/fonts/`. three.js is under the MIT licence.
