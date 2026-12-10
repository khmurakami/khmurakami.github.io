// The line: Home, and a stop for each piece. The pieces are still to be made, so each stop is
// drawn and numbered and says so ("to come"). When a piece is made, give its stop a `href`
// (its own page, a folder of its own beside this one) and a line saying what it is.

export const STOPS = [
    { id: 'home', n: '家', jp: '家', kana: 'いえ', name: 'Home', line: 'The house, up the path.' },
    { id: 'p01', n: '01', jp: '作品 01', kana: 'さくひん ぜろいち', name: 'Piece 01', soon: true },
    { id: 'p02', n: '02', jp: '作品 02', kana: 'さくひん ぜろに', name: 'Piece 02', soon: true },
    { id: 'p03', n: '03', jp: '作品 03', kana: 'さくひん ぜろさん', name: 'Piece 03', soon: true },
    { id: 'p04', n: '04', jp: '作品 04', kana: 'さくひん ぜろよん', name: 'Piece 04', soon: true }
];
export const stopById = id => STOPS.find(s => s.id === id);
/** The stops either side of one, for its nameboard: [before, after] (null at the ends). */
export const besides = id => { const i = STOPS.findIndex(s => s.id === id); return [STOPS[i - 1] || null, STOPS[i + 1] || null]; };
