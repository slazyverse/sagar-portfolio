/** The avenue the work section swims along: cards every GAP units, the path swinging SWING either side; the world repeats every LEN (a whole number of swings). */
export const PATH = { GAP: 13, SWING: 1.5, LEN: 78, x: (z) => 1.5 * Math.cos((Math.PI * z) / 13) };
export const LAMPS = 5; // how many cards light the water at once
