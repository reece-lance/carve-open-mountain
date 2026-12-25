/* goods.js: everything the shop sells, and what each pair of skis or board does to the way you ride. */
const G = window.G;
// outfits. pat: 1 bands across the chest, 2 camouflage, 3 a knitted zigzag, 4 fades from one colour to another, 5 lumberjack checks
Object.assign(G.KITS, {
  pine: { bag: '#c9b592', name: 'Pine and sand', top: '#2f4a3a', low: '#2f4a3a', trim: '#d9c7a3', leg: '#cdbb98', hat: '#17181c', lens: '#c98a2b', ski: '#d9c7a3', edge: '#17181c', boot: '#1c1e22', neck: '#17181c' },
  retro: { bag: '#1d2b4f', name: 'Retro bands', top: '#f3ead6', low: '#1d2b4f', trim: '#d9472b', leg: '#1d2b4f', hat: '#d9472b', lens: '#f0b429', ski: '#d9472b', edge: '#f3ead6', boot: '#f3ead6', glove: '#d9472b', neck: '#1d2b4f', pat: 1, p1: '#d9472b', p2: '#f0b429', p3: '#1d2b4f' },
  hivis: { bag: '#2b2d33', name: 'High vis', top: '#d9f03a', low: '#2b2d33', trim: '#dfe3e8', leg: '#ff7a14', legx: '#dfe3e8', hat: '#d9f03a', lens: '#17181c', ski: '#ff7a14', edge: '#d9f03a', boot: '#2b2d33', glove: '#ff7a14', pat: 1, p1: '#dfe3e8', p2: '#ff7a14', p3: '#dfe3e8' },
  lumber: { bag: '#5b4636', name: 'Lumberjack', top: '#b3262e', low: '#17171a', trim: '#efe3cd', leg: '#3a4350', hat: '#5b4636', lens: '#e8a33a', ski: '#8a5a36', edge: '#17171a', boot: '#5b4636', glove: '#5b4636', pat: 5, p1: '#17171a', p2: '#5c1419' },
  nordic: { bag: '#7a2430', name: 'Nordic knit', top: '#22365c', low: '#22365c', trim: '#f4f2ec', leg: '#e9e4d8', hat: '#7a2430', lens: '#58c4b8', ski: '#f4f2ec', edge: '#7a2430', boot: '#7a2430', glove: '#f4f2ec', neck: '#f4f2ec', pat: 3, p1: '#f4f2ec', p2: '#b9323f' },
  camo: { bag: '#3b3f35', name: 'Snow camo', top: '#e4e8e6', low: '#4b5147', trim: '#8f978c', leg: '#4b5147', hat: '#8f978c', lens: '#e35b2c', ski: '#e4e8e6', edge: '#4b5147', boot: '#2d302a', glove: '#2d302a', pat: 2, p1: '#9aa39a', p2: '#5d655a', p3: '#2f342d' },
  dawn: { bag: '#5b2bd6', name: 'Alpenglow', top: '#ff8a5c', low: '#6a3fa0', trim: '#ffe0c2', leg: '#3b2a5e', hat: '#ff8a5c', lens: '#ff5fa2', ski: '#ff8a5c', edge: '#6a3fa0', boot: '#33264d', glove: '#6a3fa0', pat: 4, p1: '#5b2f9c', p2: '#ffb36b', puff: true },
  champ: { bag: '#e2b53a', legx: '#e2b53a', name: 'Champion', top: '#f8f8f5', low: '#e2b53a', trim: '#d3202f', leg: '#f8f8f5', hat: '#e2b53a', lens: '#d3202f', ski: '#e2b53a', edge: '#d3202f', boot: '#2b2b30', glove: '#d3202f', neck: '#e2b53a' },
  dinner: { bag: null, name: 'Dinner jacket', top: '#15161a', low: '#15161a', trim: '#f7f7f5', leg: '#15161a', hat: '#15161a', lens: '#17181c', ski: '#15161a', edge: '#f7f7f5', boot: '#0f1013', glove: '#f7f7f5', neck: '#f7f7f5', pat: 6, p1: '#f7f7f5', p2: '#b3262e' },
});
export const OUTFITS = [['pepper', 0], ['frost', 0], ['slate', 0], ['ember', 0], ['larch', 0], ['gold', 0], ['pine', 1800], ['hivis', 2000], ['lumber', 2400], ['retro', 2800], ['patrol', 3000], ['nordic', 3400], ['camo', 3600], ['neon', 4000], ['dawn', 4800], ['dinner', 6500], ['summit', 9000], ['champ', 0]].map(([id, price]) => ({ id, price, name: G.KITS[id].name, kind: 'kit', ...(id === 'champ' ? { need: 'Win the Les Arcs Cup to get this' } : {}) }));
export const HATS = [['helmet', 'Helmet', 0], ['beanie', 'Beanie', 0], ['santa', 'Santa hat', 500], ['bunny', 'Bunny ears', 800], ['trapper', 'Trapper hat', 1000], ['antlers', 'Antlers', 1200], ['marmot', 'Marmot hat', 0], ['spikes', 'Mohawk', 1400], ['horns', 'Horned helm', 1700], ['cowboy', 'Cowboy hat', 2200], ['tophat', 'Top hat', 3000], ['unicorn', 'Unicorn', 3800], ['crown', 'Crown', 12000]].map(([id, name, price]) => ({ id: 'h-' + id, name, price, kind: 'hat', ...(id === 'marmot' ? { need: 'Find 10 golden marmots to win this' } : {}) }));
export const WOOL = new Set(['h-marmot', 'h-beanie', 'h-santa', 'h-trapper', 'h-cowboy', 'h-tophat', 'h-crown']); // worn on a bare or woolly head; the rest go on a helmet
export const GOGGLES = [['kit', 'To match', 0, null, null], ['smoke', 'Smoke', 400, '#22252b', '#121317'], ['ice', 'Ice', 600, '#8fd8ff', '#f4f7fa'], ['ember', 'Ember', 800, '#ff6a2b', '#121317'], ['rose', 'Rose', 900, '#ff7fb0', '#f4f7fa'], ['emerald', 'Emerald', 1100, '#24c98a', '#121317'], ['violet', 'Violet', 1300, '#8a5cff', '#17181c'], ['mirror', 'Mirror', 2000, '#e9eef5', '#0f1013'], ['gold', 'Gold', 5000, '#ffc531', '#c9a227']].map(([id, name, price, lens, frame]) => ({ id: 'g-' + id, name, price, lens, frame, kind: 'gog' }));
/* skis and boards. m: what they do to the numbers in ride.js, as a multiplier. Everything has a cost somewhere until you reach the
   dear ones, and even those are only about a tenth better, so it is still the skier that wins the race. */
const gear = (kind) => ([id, name, price, what, m, c, d]) => ({ id, name, price, what, m, c, d, kind });
export const SKIS = [
  ['s-hire', 'Hire skis', 0, 'Worn, blunt and paid for. They do everything, a bit.', {}, null, 0],
  ['s-all', 'All-mountain', 3000, 'A little better everywhere than what the hire shop gave you.', { drag: 0.98, soft: 0.9, turn: 1.02, pop: 1.02, push: 1.05 }, ['#1f7a8c', '#e9f2f8', '#0d3b45'], 1],
  ['s-slalom', 'Slalom', 6000, 'Short and sharp. Snap from edge to edge on the piste. Sink in powder.', { turn: 1.07, most: 1.08, edge: 1.12, grip: 1.1, drag: 0.985, soft: 1.25, wild: 1.15 }, ['#f4f7fa', '#d3202f', '#17181c'], 2],
  ['s-twin', 'Twin tip', 6500, 'Soft and springy, for the park. Jump higher, spin and flip faster.', { pop: 1.1, spin: 1.12, flip: 1.1, drag: 1.015, grip: 0.98 }, ['#ffd23f', '#5b2bd6', '#ff3fa4'], 3],
  ['s-powder', 'Powder', 7000, 'Wide as a door. They float where others wade. Slower to turn.', { soft: 0.45, wild: 0.45, turn: 0.97, edge: 0.94, drag: 1.01, pop: 1.02 }, ['#2f9e6f', '#eaf7ef', '#134a34'], 4],
  ['s-giant', 'Giant slalom', 15000, 'Long, stiff and fast. They want speed and a firm piste.', { drag: 0.95, tuck: 1.03, grip: 1.07, edge: 1.03, turn: 0.98, soft: 1.25, wild: 1.1 }, ['#0f1f4a', '#ffcf3a', '#e9f2f8'], 5],
  ['s-guide', 'Mountain guide', 25000, 'What the guides ride. Good at all of it, piste, powder or park.', { drag: 0.965, soft: 0.65, wild: 0.65, turn: 1.04, edge: 1.06, grip: 1.05, pop: 1.05, spin: 1.05, flip: 1.05, push: 1.1 }, ['#17181c', '#ff7a14', '#c9ced6'], 6],
  ['s-down', 'Downhill', 40000, 'The fastest things on the mountain. Look well ahead.', { drag: 0.915, tuck: 1.02, grip: 1.08, turn: 0.94, edge: 0.95, soft: 1.1 }, ['#b8121f', '#f4f2ec', '#0f1013'], 7],
].map(gear('ski'));
export const BOARDS = [
  ['b-hire', 'Hire board', 0, 'Scratched, but it slides.', {}, null, 0],
  ['b-all', 'All-mountain', 3000, 'A little better everywhere than what the hire shop gave you.', { drag: 0.98, soft: 0.9, turn: 1.02, pop: 1.02, push: 1.05 }, ['#1f7a8c', '#e9f2f8', '#0d3b45'], 1],
  ['b-carve', 'Carver', 6000, 'Holds an edge like a rail. Lay it right over on the piste.', { turn: 1.07, most: 1.06, edge: 1.1, grip: 1.12, drag: 0.98, soft: 1.3, wild: 1.2 }, ['#f4f7fa', '#1c62d1', '#17181c'], 2],
  ['b-park', 'Park', 6500, 'Soft and springy. Jump higher, spin and flip faster.', { pop: 1.1, spin: 1.12, flip: 1.1, drag: 1.015, grip: 0.98 }, ['#ff3fa4', '#19d3c5', '#ffe14a'], 3],
  ['b-fish', 'Powder fish', 7000, 'A fat nose and a swallow of a tail. It planes over the deep stuff.', { soft: 0.4, wild: 0.5, drag: 0.99, turn: 0.98, edge: 0.95 }, ['#e8b04a', '#5b3a1e', '#fff1cf'], 4],
  ['b-cross', 'Boardercross', 15000, 'Stiff and quick, for racing skiers and beating them.', { drag: 0.94, tuck: 1.03, grip: 1.07, edge: 1.04, soft: 1.2, pop: 1.02 }, ['#0f1f4a', '#ffcf3a', '#e9f2f8'], 5],
  ['b-guide', 'Mountain guide', 25000, 'What the guides ride. Good at all of it, piste, powder or park.', { drag: 0.96, soft: 0.65, wild: 0.65, turn: 1.04, edge: 1.06, grip: 1.05, pop: 1.05, spin: 1.05, flip: 1.05, push: 1.1 }, ['#17181c', '#ff7a14', '#c9ced6'], 6],
  ['b-speed', 'Speed', 40000, 'The fastest board on the mountain. Look well ahead.', { drag: 0.905, tuck: 1.02, grip: 1.08, turn: 0.95, edge: 0.95, soft: 1.1 }, ['#b8121f', '#f4f2ec', '#0f1013'], 7],
].map(gear('board'));
// paragliders. v: cruising speed, fast: with the stick pushed forward, sink: metres a second it loses in still air
export const WINGS = [
  { id: 'w-breeze', name: 'Breeze', price: 2500, kind: 'wing', c: ['#ff7a1f', '#fff4e2'], m: { v: 10.5, fast: 15.5, sink: 1.6, turn: 1 }, sort: 'The easy one', what: 'A paraglider that packs into your rucksack. Slow, steady and forgiving. Get some speed up, tap the wing button and you’re flying.' },
  { id: 'w-swift', name: 'Swift', price: 7000, kind: 'wing', c: ['#1f8fe0', '#eafcff'], m: { v: 12.5, fast: 21, sink: 1.6, turn: 1.35 }, sort: 'The fast one', what: 'A paraglider for speed. Quick, and turns on a sixpence. The one for following a slope a few metres up.' },
  { id: 'w-condor', name: 'Condor', price: 14000, kind: 'wing', c: ['#17181c', '#ffc21a'], m: { v: 12, fast: 18.5, sink: 1.15, turn: 1.05 }, sort: 'The far one', what: 'A paraglider for distance. Goes ten metres for every one down, and climbs on almost nothing.' },
];
export const SLEDS = [{ id: 'm-trail', name: 'Snowmobile', price: 18000, kind: 'sled', c: ['#16181d', '#8bd12e'], what: 'Your own, wherever you are. Stand still and tap its button, and never pay to hire one again. You can hire one for 150 outside any village.' }];
const DOG = 'She runs down beside you, rides the chairlift next to you, sniffs out golden marmots and digs you out of avalanches twice as fast. Tap her again to leave her at home.';
export const DOGS = [{ id: 'd-collie', name: 'Réglisse', price: 8000, kind: 'dog', sort: 'Border collie', c: ['#17171c', '#f0ede6'], what: 'A border collie. ' + DOG }, { id: 'd-golden', name: 'Miel', price: 8000, kind: 'dog', sort: 'Golden retriever', c: ['#b9752c', '#e9bf80'], what: 'A golden retriever. ' + DOG }, { id: 'd-husky', name: 'Brume', price: 8000, kind: 'dog', sort: 'Husky', c: ['#4a4f59', '#f3f3f1'], what: 'A husky. ' + DOG }];
export const ALL = new Map([...OUTFITS, ...HATS, ...GOGGLES, ...SKIS, ...BOARDS, ...WINGS, ...SLEDS, ...DOGS].map((g) => [g.kind === 'kit' ? 'k-' + g.id : g.id, g]));
export const keyOf = (g) => (g.kind === 'kit' ? 'k-' + g.id : g.id);
// the numbers ride.js works with, for one pair of skis or board
const made = new Map(); export function rideWith(base, id) { const g = ALL.get(id); if (!g || !g.m) return null; const k = id; let R = made.get(k); if (!R) { R = { ...base }; for (const q in g.m) R[q] *= g.m[q]; made.set(k, R); } return R; }
// how good it is at four things, out of ten, for the bars in the shop
export function stats(g) { if (g.kind === 'wing') return [['Speed', g.m.fast / 2.3], ['Glide', (g.m.v / g.m.sink) * 0.88], ['Turning', g.m.turn * 6], ['Climbing', 15 - g.m.sink * 6.2]]; const m = g.m || {}, q = (k) => (m[k] === undefined ? 1 : m[k]), c = (v) => Math.max(1, Math.min(10, v)); return [['Speed', c(5 + (1 - q('drag')) * 46 + (q('tuck') - 1) * 12)], ['Turning', c(5 + (q('turn') - 1) * 32 + (q('edge') - 1) * 8 + (q('grip') - 1) * 10)], ['Powder', c(5 + (1 - q('soft')) * 6 + (1 - q('wild')) * 2)], ['Tricks', c(5 + (q('pop') - 1) * 18 + (q('spin') - 1) * 14 + (q('flip') - 1) * 6)]]; }
