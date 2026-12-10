// The works in the playground: each one shows the same portfolio in its own way.
// Add a new one here; the landing page lays them out in this order.

export const WORKS = [
    {
        id: 'engawa',
        title: 'Engawa',
        line: 'My projects as things on a pixel-art veranda you can sit on, looking out at the garden, kept on real time.',
        tags: ['pixel art', 'canvas', 'real time'],
        year: 2026,
        href: 'room/',
        poster: 'works/engawa/poster.png',
        posterTall: 'works/engawa/poster-tall.png'        // what it looks like on a phone
    },
    {
        id: 'research',
        title: 'Research',
        line: 'My papers as the plum tree in the garden, seen from the veranda: a blossom for each, red where I led.',
        tags: ['ink', 'svg', 'kept on real time'],
        year: 2026,
        href: 'research/',
        poster: 'works/research/poster.png',              // the scroll, as you see it when the door opens
        posterTall: 'works/research/poster-tall.png'
    },
    {
        id: 'experience',
        title: 'Experience',
        line: 'Where I have worked, played as a game of riichi mahjong with three plushes: each job a hand, the one I am in now still being played.',
        tags: ['mahjong', 'svg', 'web audio'],
        year: 2026,
        href: 'experience/',
        poster: 'works/experience/poster.png',            // the room from its doorway, as you see it when the door opens
        posterTall: 'works/experience/poster-tall.png',
        doorway: true                                     // the room walks you in from its doorway, so the house stops there
    },
    {
        id: 'station',
        title: 'Station',
        line: 'Out of the front door and down the path: a local train, drawn in ink, to a stop for each piece still to come.',
        tags: ['ink', 'perspective', 'web audio'],
        year: 2026,
        href: 'station/',
        poster: 'works/station/poster.png',               // out of the front door, down the path, as you see it when the door opens
        posterTall: 'works/station/poster-tall.png',
        doorway: true                                     // the station walks you out from the doorstep, so the house stops there
    }
];
