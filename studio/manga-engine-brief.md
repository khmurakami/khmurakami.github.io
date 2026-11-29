# Brief: professional manga engine (for a new session)

The user's words: "make a new conversation that builds on this make it more manga manga like focus on professionalism", then "Find a way now".

## Task
Build on the manga drawing engine in `js/manga/` so its output reads as a professional printed manga manuscript, not as code-drawn art.

## What exists
These files are uncommitted, in the main checkout `C:\Users\khmur\projects\khmurakami.github.io`, branch `main`.
- `js/manga/path.js`: an SVG-style path reader (M L H V C S Q Z, absolute and relative), adaptive flattening, and arc-length resampling with tangents.
- `js/manga/pen.js`: dip pens with a pressure model (`gpen`, `maru`, `brush`), with taper in and out, thinning on tight turns, and a slow seeded swell. `ink()`, `fill()`, `clipTo()`.
- `js/manga/tone.js`: screentone grown from a spot function, rendered per pixel at the canvas's resolution. Exact coverage, a ruling in lpi, an angle, and no seam at 50%.
- `js/manga/specimen.js` + `studio/manga.html`: a specimen sheet of every pen and tone.
- `scripts/test-manga.mjs` (7 tests), registered as the `manga` part in `scripts/test.mjs`. Run `node scripts/test.mjs manga`.

## How to work
The user was firm about this, after several rejected attempts that "looked vibe coded".
- **Slow down. One tool at a time.** For each tool:
  1. Research how professionals actually do it.
  2. Build it.
  3. Unit-test its geometry.
  4. Add it to the specimen sheet.
  5. Render the sheet: `node scripts/check-things.mjs 940x1240 --page=studio/manga.html --wait=1500 --look=<file>`.
  6. Judge it critically by eye against real printed manga.
  7. Send the user the image with SendUserFile. They're often on their phone over Remote Control, where inline widgets don't show.
  8. Stop and wait for their OK before the next tool.
- **No characters or story** until the engine itself looks professional.
- **Candidate order** (confirm it with the user first):
  1. Ink quality: line-weight hierarchy, clean joins, pen speed.
  2. More tones: line tone, sand tone, gradations, and scraping white highlights out of tone (tone-kezuri).
  3. Panel layout (koma-wari) on a B4 manuscript page, with gutters, bleed and slanted panels.
  4. Effect lines: speed lines, focus lines, flash and beta-flash.
  5. Balloons: speech, shout, thought, whisper.
  6. Hand-drawn sound effects as drawn shapes, not system-font text.

## Hard rules
These are also in the project's memory files.
- **Own work only, under MIT:** no third-party fonts, libraries, images or data, and no outside network calls. `node scripts/test.mjs licence` checks this.
- **Never copy** a particular artist's or series' look.
- **Testing:** test one part at a time with `node scripts/test.mjs <part>`. Keep `sizes` and `parse` passing.
- **Don't commit or push** unless the user says "Push".

## Why it exists
It's for the site's 404 page: a yonkoma, "Chapter 404 · Wrong Room".
1. A night room, a futon lump with a tuft of hair sticking up, Z's.
2. ガラッ: a door slides open, light cuts across, a "!" pops up.
3. A close-up: a deadpan face peeks over the quilt at an alarm clock reading 4:04, sweat drop.
4. The punchline: back under the futon, one arm out pointing at the door, "あっち。 that way → the house".

The strip comes later, after the engine is approved.
