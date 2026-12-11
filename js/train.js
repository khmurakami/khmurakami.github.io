// The station's train: one train, drawn in three places. The station film builds it in
// perspective; the house plan draws it from above on its track; and hovered, it rises off its
// rails on the plan, in place. All three take its measures from here, so it is the
// same train in each: the same doors, windows, stripe, bogies and pantograph, in the same places.
//
// Two cars of a plain local train, in metres. Along a car, x runs from its rear end (0) to its
// front (LENGTH), the head car's front being the cab; up, y runs from the rail head (0).
// Geometry only, no drawing.

export const TRAIN = {
    length: 20,                                // a car, end to end
    gap: 0.6,                                  // between the cars
    halfWidth: 1.45,                           // half the body's width
    body: [1.15, 4.0],                         // the body's floor and roof
    roof: { inset: 0.3, h: 0.22, side: 0.25 }, // the raised roof, in from the ends and the sides
    stripe: [1.85, 2.08],                      // the vermilion band at the waist
    doors: [3.4, 10, 16.6],                    // each pair of doors' middle
    door: { half: 0.66, top: 3.45, leaf: 0.65, glass: [2.35, 3.15] },
    windows: { runs: [[0.6, 2.5], [4.5, 9.0], [11.0, 15.5], [17.6, 19.4]], pane: 1.6, y: [2.35, 3.2] },
    bogies: { at: [2.6, 17.4], half: 1.3, y: [0.25, 1.1], halfWidth: 1.15 },
    under: { x: [5, 15], y: [0.65, 1.15] },    // the boxes slung under the floor
    pantograph: { at: 6, half: 1.3, top: 5.6, reach: 0.6 },   // on the head car only, raised to the wire
    units: { runs: [[8.4, 12.6]], halfWidth: 0.95, h: 0.4, fins: 0.42 },   // the air-conditioning on the roof: a long low box down its middle, finned across the top
    cab: { windows: [[-1.3, -0.08], [0.08, 1.3]], y: [2.5, 3.5], blind: [-0.62, 0.62, 3.62, 3.9], lamps: [-1.0, 1.0], lampY: [1.45, 1.65] },
    coupler: { reach: 0.5, y: [0.75, 1.05] },
    skirt: { reach: 0.15, y: [0.55, 1.15] }
};

/** Where a car's side windows fall along it: each pane's [from, to], in m from its rear. */
export function panes() {
    const W = TRAIN.windows, out = [];
    for (const [a, b] of W.runs) {
        const n = Math.max(1, Math.round((b - a) / W.pane)), step = (b - a) / n;
        for (let i = 0; i < n; i++) out.push([a + i * step + 0.06, a + (i + 1) * step - 0.06]);
    }
    return out;
}
