// The Experience room as a game of riichi mahjong: every job is a hand, played in the
// order it happened. A new company is the next hand (East 1, East 2 … then South); a
// promotion at the same place is a renchan, the same hand again with one more bonus
// stick on the table. Every hand ends in a win except the job I'm in now, which is
// still being played: riichi is declared and it's waiting on its tile.
//
// Which hand a job plays comes from what it was (a first job plays quiet and clean, a
// company I founded bets the riichi stick, a long stretch builds a straight), or from
// its "hand" in the record. Each set in the hand is one thing I did there.
// Rules and tiles only, no drawing, so it can be tested without a browser.

import { shown } from '../record.js?v=20261129-1232';

// Tiles: 'm1'..'m9' characters, 'p1'..'p9' circles, 's1'..'s9' bamboo, and the honours
// 'z1'..'z7': east, south, west, north, white, green, red. A red five is 'm0', 'p0' or 's0'.
export const SUITS = ['m', 'p', 's'];
export const HONOURS = ['東', '南', '西', '北', '白', '發', '中'];
export const WINDS = ['東', '南', '西', '北'];
const ROUND_EN = ['East', 'South', 'West', 'North'];

/** A tile's number, with a red five read as a five; honours are 1..7. */
export const rank = t => (t[1] === '0' ? 5 : Number(t[1]));
/** The tile as the rules see it: a red five is a five. */
export const plain = t => t[0] + rank(t);
const run = (suit, from) => [0, 1, 2].map(k => suit + (from + k));
const set = t => [t, t, t];

/** The hands a job can play: their yaku, in Japanese and English, and what each says about the job. */
export const YAKU = {
    'tanyao-pinfu': {
        names: [['断幺九', 'Tanyao', 'all simples'], ['平和', 'Pinfu', 'all runs']],
        story: 'A first hand. No big tiles, nothing flashy: every set a run, and done right.',
        call: 'ron'
    },
    'riichi-ippatsu': {
        names: [['立直', 'Riichi', 'bet the stick'], ['一発', 'Ippatsu', 'won on the very next draw'], ['門前清自摸和', 'Tsumo', 'drew it myself']],
        story: 'Put the riichi stick down on it, and drew the winning tile straight away.',
        call: 'tsumo', riichi: true
    },
    ittsu: {
        names: [['一気通貫', 'Ittsu', 'one to nine in one suit'], ['門前清自摸和', 'Tsumo', 'drew it myself']],
        story: 'A long hand, built end to end: one straight run from start to finish.',
        call: 'tsumo'
    },
    sanshoku: {
        names: [['三色同順', 'Sanshoku', 'the same run in all three suits'], ['立直', 'Riichi', 'bet the stick']],
        story: 'The same thing, done again in a new field.',
        call: 'ron', riichi: true
    },
    'riichi-tsumo': {
        names: [['立直', 'Riichi', 'bet the stick'], ['門前清自摸和', 'Tsumo', 'drew it myself']],
        story: 'Called riichi, and drew the winning tile myself.',
        call: 'tsumo', riichi: true
    },
    waiting: {
        names: [['立直', 'Riichi', 'bet the stick'], ['聴牌', 'Tenpai', 'one tile from winning']],
        story: 'Still being played. Riichi is declared, and the hand is waiting on its tile.',
        call: null, riichi: true
    }
};

/**
 * The fourteen tiles of a winning hand of this kind, as four sets and a pair, and `win`,
 * the one of them that came last and completed it (always on a two-sided wait). For the
 * hand still being played, thirteen tiles and the ones it waits on. `n` varies the
 * suits from hand to hand, so no two hands look alike.
 */
export function tilesFor(kind, n = 0) {
    const [a, b, c] = [SUITS[n % 3], SUITS[(n + 1) % 3], SUITS[(n + 2) % 3]];
    const red = t => t.replace(/5$/, '0');
    switch (kind) {
        case 'tanyao-pinfu':   // all runs of simples and a pair of simples, won on the 8 off a 6-7
            return { sets: [run(a, 2), run(a, 5).map(red), run(b, 3), run(c, 6)], pair: [b + 8, b + 8], win: c + 8 };
        case 'riichi-ippatsu':
            return { sets: [run(a, 1), run(b, 4).map(red), set(c + 7), run(c, 2)], pair: ['z5', 'z5'], win: c + 4 };
        case 'ittsu':
            return { sets: [run(a, 1), run(a, 4), run(a, 7), set(b + 2)], pair: [c + 9, c + 9], win: a + 9 };
        case 'sanshoku':
            return { sets: [run(a, 3), run(b, 3), run(c, 3), set('z1')], pair: [a + 7, a + 7], win: c + 5 };
        case 'waiting':        // riichi on a two-sided wait: 3-4, waiting on the 2 or the 5
            return { sets: [run(a, 1), run(b, 6), set(c + 6), [b + 3, b + 4]].map(r => r.map(red)), pair: ['z3', 'z3'] };
        default:               // riichi-tsumo
            return { sets: [run(a, 2), run(b, 6), set(c + 1), run(c, 3)], pair: [a + 9, a + 9], win: c + 5 };
    }
}

/** Is this a complete hand of four sets and a pair? (The rules, checked: the tests use it.) */
export function isWinning(tiles) {
    if (tiles.length !== 14) return false;
    const count = {};
    for (const t of tiles.map(plain)) count[t] = (count[t] || 0) + 1;
    if (Object.values(count).some(c => c > 4)) return false;
    const melds = c => {
        const k = Object.keys(c).filter(t => c[t] > 0).sort()[0];
        if (!k) return true;
        if (c[k] >= 3) { c[k] -= 3; if (melds(c)) return true; c[k] += 3; }
        if (k[0] !== 'z' && Number(k[1]) <= 7) {
            const n1 = k[0] + (Number(k[1]) + 1), n2 = k[0] + (Number(k[1]) + 2);
            if (c[n1] > 0 && c[n2] > 0) { c[k]--; c[n1]--; c[n2]--; if (melds(c)) return true; c[k]++; c[n1]++; c[n2]++; }
        }
        return false;
    };
    for (const p of Object.keys(count)) if (count[p] >= 2) { const c = { ...count }; c[p] -= 2; if (melds(c)) return true; }
    return false;
}

/** The tiles a hand of thirteen is waiting on. */
export function waitsOf(tiles) {
    const all = [...SUITS.flatMap(s => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => s + n)), ...[1, 2, 3, 4, 5, 6, 7].map(n => 'z' + n)];
    return all.filter(t => isWinning([...tiles, t]));
}

const monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
const ym = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Which hand a job plays, if the record doesn't say. */
export function kindOf(job, i, { present, promoted }) {
    if (present) return 'waiting';
    if (job.hand && YAKU[job.hand]) return job.hand;
    if (i === 0) return 'tanyao-pinfu';
    if (/found/i.test(job.title)) return 'riichi-ippatsu';
    if (promoted) return 'riichi-tsumo';
    if (job.months >= 36) return 'ittsu';
    return 'riichi-tsumo';
}

/**
 * The game, from the record as it stands on `date`: the seat draw (where I studied), then
 * one hand per job, oldest first. Each hand has its round (東1, 東3 1本場…), its tiles, its
 * yaku, and the job, its sets each tied to one thing I did there.
 */
export function game(record, { date = new Date() } = {}) {
    const r = shown(record);
    const jobs = [...r.experience].reverse().map(j => ({ ...j, months: monthsBetween(j.start, j.end === 'present' ? ym(date) : j.end) }));
    let kyoku = -1, honba = 0;
    const hands = jobs.map((job, i) => {
        const promoted = i > 0 && jobs[i - 1].org === job.org;
        if (promoted) honba++; else { kyoku++; honba = 0; }
        const present = job.end === 'present';
        const kind = kindOf(job, i, { present, promoted });
        const t = tilesFor(kind, i);
        if (present) t.waits = waitsOf([...t.sets.flat(), ...t.pair]);
        const wind = Math.floor(kyoku / 4) % 4, number = (kyoku % 4) + 1;
        const round = { wind, number, honba, short: `${WINDS[wind]}${number}${honba ? `·${honba}` : ''}`,
            jp: `${WINDS[wind]}${number}局${honba ? ` ${honba}本場` : ''}`, en: `${ROUND_EN[wind]} ${number}${honba ? `, ${honba} bonus stick${honba > 1 ? 's' : ''}` : ''}` };
        // The sets hold what I did there, in order; the pair holds whatever's left over.
        const did = job.highlights.map((h, k) => ({ text: h, set: Math.min(k, 4) }));
        return { i, job, round, kind, yaku: YAKU[kind], present, promoted, ...t, did };
    });
    const school = r.education[0] || null;
    return { seat: school && { school, round: { short: '席', jp: '場決め', en: 'The seat draw' } }, hands };
}

/**
 * Little things a flipped dora tile can tell, from the record: where I studied, what I
 * build with, where I play from. Never a draft.
 */
export function doraFacts(record) {
    const r = shown(record), s = record.skills || {}, list = a => (a || []).slice(0, 4).join(', ');
    const facts = [];
    if (r.education[0]) facts.push(`Learned the game at ${r.education[0].school}: ${r.education[0].degree}, ${r.education[0].year}.`);
    if (s.languages) facts.push(`Thinks in ${list(s.languages)}.`);
    if (s.ml) facts.push(`Plays with ${list(s.ml)}.`);
    if (s.tools) facts.push(`Keeps ${list(s.tools)} on the table.`);
    if (s.cloud) facts.push(`Deals from ${list(s.cloud)}.`);
    if (record.profile && record.profile.location) facts.push(`Plays from ${record.profile.location}.`);
    if (r.publications.length) facts.push('Grows papers on the plum tree in the garden.');
    for (const h of r.hackathons) facts.push(`${h.awards.join(' and ')} at the ${h.event}, ${h.year}.`);
    return facts;
}
