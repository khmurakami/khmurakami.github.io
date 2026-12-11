// The house, as data, measured in mats. One unit (u) is half a ken: 0.91 m,
// the short side of a tatami. A mat is 1 x 2 u. North is up (smaller y).
//
// Each room is a work; a room without a work is drawn as planned. To add a work,
// give a planned room its `work` id (see works.js) and a revision date. A work can
// also be a place on the veranda (`veranda`) or grow in the garden (`garden`).

export const U = 0.91; // metres per unit

// Mat layouts, as [x, y, w, h] in u, laid so that four corners never meet.
const LAYOUTS = {
    4.5: [[0, 0, 2, 1], [2, 0, 1, 2], [1, 2, 2, 1], [0, 1, 1, 2], [1, 1, 1, 1]],
    6: [[0, 0, 1, 2], [1, 0, 2, 1], [3, 0, 1, 2], [1, 1, 2, 1], [0, 2, 2, 1], [2, 2, 2, 1]],
    8: [[0, 0, 2, 1], [2, 0, 2, 1], [0, 1, 1, 2], [3, 1, 1, 2], [1, 1, 2, 1], [1, 2, 2, 1], [0, 3, 2, 1], [2, 3, 2, 1]]
};

/** The mats of a room, turned a quarter if the room is taller than its layout. */
export function matsOf(room) {
    const base = LAYOUTS[room.mats];
    const wide = base.reduce((m, [x, , w]) => Math.max(m, x + w), 0);
    const turn = room.w !== wide;
    return base.map(([x, y, w, h]) => (turn ? [y, x, h, w] : [x, y, w, h])).map(([x, y, w, h]) => [room.x + x, room.y + y, w, h]);
}

export const HOUSE = {
    w: 10, h: 6, // the house, without the garden
    rooms: [
        {
            id: 'west', name: 'Room D', mats: 6, x: 0, y: 1, w: 3, h: 4, rev: 'D'
        },
        {
            // The middle room: you cross it to the veranda, and to the room behind the cupboard.
            id: 'middle', name: 'Room E', mats: 8, x: 3, y: 1, w: 4, h: 4, rev: 'E'
        },
        {
            // Behind the cupboard, so its door is in its west wall: you reach it through the middle room.
            id: 'experience', name: 'Experience', mats: 4.5, x: 7, y: 2, w: 3, h: 3, work: 'experience', rev: 'C', door: 'w',
            pop: 'mahjong',   // hovered, a mahjong table and a hand of tiles stand up (popups.js)
            // A drafting room: the table against the east wall, a stool at it, the drawings rolled in a box.
            things: [
                { kind: 'drafting', x: 9.05, y: 3.15, w: 0.8, h: 1.5 },
                { kind: 'stool', x: 8.62, y: 3.9, r: 0.17 },
                { kind: 'rolls', x: 7.25, y: 4.38, w: 0.55, h: 0.42 }
            ]
        }
    ],
    closet: { x: 7, y: 1, w: 3, h: 1 },     // oshiire: a cupboard for futons
    corridor: { x: 0, y: 0, w: 10, h: 1 }, // the inside corridor, along the north
    engawa: { x: 0, y: 5, w: 10, h: 1 },   // the veranda, along the south, open to the garden
    entry: { x: 0, y: 0.5 },               // where you come in: the west end of the corridor
    // Places on the veranda: a work you sit down to, out on the boards, looking at the garden.
    // `view` is the middle of the opening between two posts you look out through, at the veranda's edge.
    veranda: [
        {
            // The Engawa, the pixel veranda, is this spot: a cushion on the boards, the garden and the sea beyond,
            // the plum ahead on the left. Its things, as plan symbols, are where the picture has them:
            // facing out, the radio and laptop on your right, the watermelon, the crane game, the books and the cat on your left.
            id: 'engawa', name: 'Engawa', work: 'engawa', rev: 'A', x: 2.5, y: 5, w: 2.5, h: 1, view: { x: 3.75, y: 6 },
            pop: 'things',    // hovered, its paper crane and its cat get up (popups.js)
            things: [
                { kind: 'cushion', x: 3.48, y: 5.3, w: 0.54, h: 0.54 },
                { kind: 'radio', x: 2.62, y: 5.14, w: 0.3, h: 0.2 },
                { kind: 'laptop', x: 2.92, y: 5.42, w: 0.45, h: 0.3 },
                { kind: 'tray', x: 4.1, y: 5.46, w: 0.42, h: 0.3 },
                { kind: 'crane', x: 4.18, y: 5.08, w: 0.3, h: 0.3 },
                { kind: 'books', x: 4.6, y: 5.08, w: 0.3, h: 0.5 },
                { kind: 'cat', x: 4.72, y: 5.8, r: 0.17 }
            ]
        }
    ],
    // Out of the house: the front door, at the west end of the corridor, and the path from it west
    // to the station. The Station is a work: its place is the whole station, and its door is the
    // house's own front door (geometry.js, doorOf).
    gate: [
        { id: 'station', name: 'Station', work: 'station', rev: 'F', x: -13.0, y: -0.95, w: 11.5, h: 9.05,
            pop: 'train' }   // hovered or tapped, its train rises off its rails, in place (popups.js)
    ],
    // The station, a small country one on a line with a passing loop: its station house (ekisha)
    // with the ticket office and the gates, and its forecourt; platform 1 under a canopy, beside
    // the station house, and platform 2 across the tracks, reached by a footbridge; the two tracks,
    // which run off the sheet both ways. The path from the front door comes in at the station
    // house's east door.
    station: {
        house: { x: -4.6, y: -0.9, w: 2.0, h: 2.8 },        // the station house; the office is its north end
        office: -0.1,                                       // the office wall, with the ticket window in it
        door: { y0: 0.1, y1: 0.9 },                         // its east door, off the path, and its west one, through the gates
        platforms: [
            { n: 1, x: -6.8, y: -0.9, w: 2.2, h: 8.6, edge: -6.8, back: -4.6 },
            { n: 2, x: -12.9, y: -0.9, w: 1.3, h: 8.6, edge: -11.6, back: -12.9 }
        ],
        canopy: { x: -6.15, y: -0.9, w: 1.55, h: 5.1 },
        shelter: { x: -12.75, y: 1.3, w: 0.7, h: 1.9 },     // platform 2's waiting room
        tracks: [[-8.5, -7.35], [-10.975, -9.825]],         // each pair 1,067 mm apart, as on Japan's local lines
        line: { y0: -1.0, y1: 8.2 },                        // where the track is broken off
        bridge: { y: 7.0, h: 0.6, stairs: 1.5 },            // the footbridge over the tracks, its stairs down to each platform
        // The local, in at platform 1, seen from above: its lead car, cab to the north, and the next
        // car behind it, which runs on past the bridge and off the sheet.
        train: { x: -8.8, w: 1.75, cars: [[-0.6, 4.9], [5.15, 8.2]] },
        forecourt: { x: -4.5, y: 1.95, w: 3.0, h: 5.75 }    // in front of the station house: bicycles, machines, the post box
    },
    garden: [
        { kind: 'stone', x: 2.2, y: 6.9, r: 0.28 }, { kind: 'stone', x: 3.1, y: 7.35, r: 0.24 }, { kind: 'stone', x: 4.0, y: 7.1, r: 0.3 },
        { kind: 'stone', x: 4.9, y: 7.55, r: 0.22 }, { kind: 'tree', x: 8.6, y: 7.4, r: 0.9 }, { kind: 'lantern', x: 7.3, y: 6.95, r: 0.22 },
        { kind: 'tree', x: 0.7, y: 7.6, r: 0.6 },
        // The shishi-odoshi below the stepping stones: a bamboo on a pivot, filled by a pipe (kakehi)
        // until it tips and spills into its stone basin, then swings back and knocks on its stone
        // (heard: ambience.js; seen tipping: draw.js, drawShishi). From its pivot: the bamboo's two
        // ends, the stone its end knocks on (radius), the basin [dx, dy, radius], and the pipe's run from
        // its bamboo post to over the mouth; `r`, how far it all reaches.
        { kind: 'shishi', x: 3.6, y: 8.05, r: 0.9, tail: 0.45, mouth: 0.37, knock: 0.08, basin: [0.62, 0.1, 0.21], pipe: [[0.76, -0.36], [0.4, -0.05]] },
        // The plum tree (ume) is a work: my research, growing. You see it from the veranda,
        // sitting between two of its posts: `view` is the middle of that opening, at the veranda's edge.
        { kind: 'plum', id: 'research', name: 'Research', work: 'research', rev: 'B', x: 6.1, y: 7.45, r: 0.82, view: { x: 6.25, y: 6 } }
    ],
    // The north point, beside the house's east wall near its north end (clear of the dimensions
    // above): its ring's radius, and how far out (as a share of that radius) its letter and the
    // sun's path reach.
    compass: { x: 11.25, y: 0.95, r: 0.42, reach: 1.8 },
    // The sound dial, below the compass and drawn like it (draw.js, drawDial): how loud the house is.
    dial: { x: 11.25, y: 3.1, r: 0.42, reach: 1.8 }
};

/** The works that grow in the garden rather than live in a room. */
export const gardenWorks = () => HOUSE.garden.filter(g => g.work);
/** The works out of the front door, down the path. */
export const gateWorks = () => HOUSE.gate.filter(s => s.work);
/** The works that are a place on the veranda. */
export const verandaWorks = () => HOUSE.veranda.filter(s => s.work);

export const WALL_H = 2.6; // wall height in u (2.4 m), for when a room stands up
