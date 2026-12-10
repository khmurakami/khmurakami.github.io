# khmurakami.github.io

My playground: one portfolio, shown many ways. The front page is the plan of a
house, measured in tatami mats, and each room is a work. Hover a room and it
pops up off the paper while the page stays still; click and the camera glides
to it, its walls stand, and a panel offers Step in or Back. Stepping in is a
short walk: a route draws itself from the entry along the corridor, the camera
comes down to standing height facing the room's sliding door, the door slides
open on the room in colour, and you step through and sit; your eyes close, and
the room opens them. Inside, a small plan in the corner marks where you are,
and leaving walks the same way back out.

**[khmurakami.github.io](https://khmurakami.github.io)**

[![Portfolio checks](https://github.com/khmurakami/khmurakami.github.io/actions/workflows/portfolio-checks.yml/badge.svg)](https://github.com/khmurakami/khmurakami.github.io/actions/workflows/portfolio-checks.yml)

![The playground: the floor plan of a Japanese house, with the Engawa, a place on the veranda, at the front, the Experience room on the right behind the cupboard, two planned rooms, and the plum tree of my research in the garden](docs/images/playground.png)

![The Engawa chosen on the plan: its cushion on the veranda's boards between two posts, the radio, laptop, crane game, books and cat around it](docs/images/playground-room.png)

| Work | Where | What it is |
|---|---|---|
| Engawa | [/room/](https://khmurakami.github.io/room/) | my projects as things on a pixel-art veranda, looking out at the garden, kept on real time |
| Research | [/research/](https://khmurakami.github.io/research/) | my papers as the plum tree in the garden, seen from the veranda and painted in ink from 2018 to today: a blossom for each, red where I led |
| Experience | [/experience/](https://khmurakami.github.io/experience/) | where I have worked, drawn as a house built in phases, each with its revision mark; the roof, the job I'm in now, still going up |
| Station | [/station/](https://khmurakami.github.io/station/) | out of the front door and down the path: a local train drawn in ink, in perspective, to a stop for each piece still to come |

Research and Experience read `data/record.json`, my public record of work, which is also
where the resume comes from (`node scripts/resume.mjs --pdf`). Add a paper there
and a blossom opens on the branch; add a job, with the part of the house it is, and
a phase is drawn. Keep drafts and nonpublic projects in a private authoring file
outside this checkout. Run `node scripts/export-record.mjs <private-record.json>`
to update the public copy before committing.

A new work is a folder of its own, an entry in `js/playground/works.js`, and a
place for it in `js/playground/house.js`, plus a row in the title block's
revisions. Most works are rooms (give a planned room its `work`). A room's door is in
its north wall, on the corridor, unless the room says otherwise: the Experience room
sits behind the cupboard, so its door is in its west wall and the walk to it goes
through the middle room. A work can also be a place on the veranda, like the Engawa
(`veranda` in `house.js`), or grow in the garden, like the plum tree: the walk goes
through a room and out onto the veranda, and you see it through the opening between
two posts (its `view`). `node scripts/test.mjs house` checks that
every work has everything it needs.

## The Station

Out of the house's front door, down the path to the line, filmed shot by shot in ink:
the camera cranes up over the roof, comes down onto the platform as the crossing rings,
watches the train come head on and slide in, and goes in close as its doors part. Aboard,
the map of the line is over the far door: choose a stop, ride the cab there, and the
nameboard says where you are. Home is a stop too, and walking home plays it all back up
the path to the front door. Everything is flat paper, ink and one vermilion stripe,
projected in perspective by `js/station/ink.js`; the world is `world.js`, the shots
`shots.js`. The stops are for pieces still to be made, each marked "to come": a new piece
is a stop in `js/station/line.js`. `/station/?shot=stop&t=2&stop=p01` holds one frame.

## The Engawa

A pixel-art veranda you can sit on: the edge of a Japanese room, open onto the
garden and the rice paddies, drawn on a canvas at a pixel artist's resolution and kept
on real time. Morning light moves across the mats, evening turns to night with
a moon, and the season changes with the calendar. The things in it are the
navigation.

![The room on a summer morning: the door open onto rice paddies, a cat asleep on the veranda, a laptop on the futon](docs/images/room-day.png)

Plain HTML, CSS and JavaScript: no framework, no build step, no bundler.
Push directly to `main`. GitHub Actions publishes that commit to GitHub Pages
after the portfolio tests and browser checks pass.

## What's in the room

Tap (or click) things:

| Thing | What it does |
|---|---|
| the books | a shelf of my public projects, from my record; pick one and it opens to its page |
| the laptop | a little terminal (`help` lists the commands) |
| the crane machine | a ¥100 crane game; what you win sits on its roof |
| the cat | wake her up for a stretch and a purr |
| the radio | lo-fi, a baseball game, a festival, off |
| the hanging scroll | turn the season (on a phone, tap the season under my name) |
| the lantern, the chime, the blind, the futon | light, ring, roll up, nap |
| the paddies | rings on the water |

A quick swipe sends a gust through the room. At night a finger held still (or
the mouse) carries a little light, and the cat's eyes catch it. With a mouse
the room shifts as you look around; on a phone it stays still under your
finger, and tilting the phone shifts it a little where the phone allows.

![The same room at 10 pm: the moon, stars, fireflies and the lit lantern](docs/images/room-night.png)

On a phone, with the crane game, the bookshelf and the terminal:

![Four phone screens: the room in autumn, the crane game, a book open on the shelf, and the terminal's help](docs/images/phone.png)

The season follows the calendar:

![The room at 3 pm in spring, summer, autumn and winter](docs/images/seasons.png)

Terminal commands: `help`, `ls`, `cat`, `projects`, `open`, `books`, `crane`,
`date`, `nap`, `lantern`, `season`, `radio`, `neko`, `whoami`, `clear`, `exit`.

## Running it

```bash
npm run serve                   # http://127.0.0.1:4173 (the room is at /room/)
npm test                        # unit tests: Python analysis + node --test
```

For the Python studio and its tests, install `python -m pip install -r requirements.txt`
in a Python 3.12+ environment. Headless checks use Chromium's sandbox by default.
On a machine that explicitly requires unsandboxed rendering, the local override is
`PORTFOLIO_CHROME_NO_SANDBOX=1`.

Useful options for the room (`/room/?…`):

| Option | Effect |
|---|---|
| `?hour=21` | pin the room's clock to an hour (0 to 23.99) |
| `?date=2026-07-05` | pin the date, which picks the season and the moon |
| `?still` | draw one frame and stop |
| `?look=x,y` | where you're looking from, -1 to 1 |
| `?scene=tatami` | an earlier painted version of the room (`tatami`, `futon`); the default is `tatami-pixel` |

## How it's put together

The long version, with the pixel rules, the camera, time, touch and sound, is
in [docs/how-it-works.md](docs/how-it-works.md).

- `index.html`, `css/playground.css` and `js/playground/` are the playground:
  `house.js` (the rooms, in mats), `geometry.js` (the drawing and when each
  line draws in), `camera.js` (one spring camera), `style.js` (line weights,
  inks, fonts), `draw.js` (lines, sun, standing walls, crosshair), `labels.js`
  (the plan's words), `sheet.js` (laying the plan on the screen), `poses.js`
  (where the camera stands for each place), `story.js` (walking in and out of a
  work), `input.js` (pointer and keys), `lights.js` (the light switch) and
  `plan.js`, which holds the house's state and ties them together.
- `room/index.html` is the Engawa's page.
- `js/stage.js` runs a scene: the canvas, the frame loop, sound, the clock.
- `js/scenes/tatami-pixel/` is the room, as ES modules, one per part:

  | Module | What it does |
  |---|---|
  | `index.js` | starts the room and registers it with the stage |
  | `base.js`, `state.js` | shared helpers, the room in metres; the baked state |
  | `palette.js` | one colour ramp per material, repainted per season |
  | `camera.js`, `bake.js` | the camera; painting sky, clouds, hills, garden |
  | `objects.js` | the room and every object in it, each its own sprite |
  | `night.js` | stars, moon, lantern, fireflies, the moon rabbit, naps |
  | `things.js` | what you can touch: declaring things, taps and swipes |
  | `draw.js`, `motion.js` | drawing things each frame, and how they react |
  | `world.js` | the wind you make, the light you carry, the seasons |
  | `view.js`, `frame.js` | where you look from; one frame, back to front |

  Every object is its own sprite (`js/pixel.js`) with its own colour ramp and
  light from the door, outlined and dithered by hand rules, and drawn at a
  whole-number scale.
- `js/roomtime.js` keeps the room's time: sun, moon, season.
- `js/stack.js` and `js/sky.js` paint the clouds and plants; `js/layers.js`
  composes painted layers.
- `js/soundscape.js` is the sound, all synthesized with Web Audio.
- `js/terminal.js`, `js/shelf.js` and `js/crane.js` are the laptop's terminal,
  the bookshelf and the crane game, each drawn in pixels with real buttons
  over the drawn ones.
- `js/site.js` names the GitHub account, in one place; `js/links.js` is the
  only way out of the room: it allows http(s) links only, opened with
  `noopener noreferrer`.

### House rules

- **No source file over 1,400 lines.** `npm test` checks it; split a growing
  file into modules, as the room is.
- **Run `npm run stamp` before pushing script changes.** It versions every script
  and stylesheet address by its content (and its imports'), so phones fetch only
  what changed after a deploy, and lists each page's modules in its head so they
  are fetched together, not a level at a time.
- **Run `python scripts/posters.py` after drawing a poster again.** It writes the
  lossless WebP the house shows (the same pixels in about half the bytes).
- **Open the room through `npm run serve`,** not from disk: its modules don't
  load from `file://`.
- Every page has a Content Security Policy: its own scripts, styles and
  data only, and nothing fetched from any other host. `node scripts/test.mjs licence`
  fails if a page or script reaches outside the site.

## The studio

`studio/` is where the art is made and judged: study pages that paint one
thing at a time, and tools that measure renders against references. See
[`studio/README.md`](studio/README.md). Reference images are other people's
work and are never committed.

`scripts/check-things.mjs` takes pictures of the room in headless Chrome
(`--look=out.png`, `--film=…`, `--map` for where a finger would land) for
judging by eye.

## Resources

What the site uses, all of it free:

- **Fonts:** none downloaded: the system's own sans and monospace.
- **Data:** only `data/record.json`, in this repo. No analytics, no trackers,
  no calls to any other service: a visit asks nothing of anyone but this site.
- **Browser features:** Canvas 2D for all the drawing,
  [Web Audio](https://developer.mozilla.org/docs/Web/API/Web_Audio_API) for all
  the sound, pointer events for touch and mouse, and device orientation for
  tilt.
- **Studio tools:** Python with [NumPy](https://numpy.org) and
  [Pillow](https://python-pillow.org) for measuring renders; headless
  Chrome for taking pictures.
- **Hosting:** [GitHub Pages](https://pages.github.com), from `main` after the checks pass.

No images, sounds or code from anywhere else are in the room: every pixel and
every sound is made by the code in `js/`. The reference pictures used while
learning to paint clouds are other people's work and stay out of the
repository.

## License

See [LICENSE](LICENSE).
