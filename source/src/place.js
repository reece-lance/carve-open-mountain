/* place.js: which mountain you are on. Two real ones, either side of the gorge at Peisey, joined by the Vanoise Express, as they are.
   Everything that belongs to one of them rather than the other is written down here, or in spots.js. Only one is in the phone's memory at a time. */
let id = 'arcs'; try { if (localStorage.getItem('carve.open.place') === 'plagne') id = 'plagne'; } catch (e) {}
{ const q = typeof location !== 'undefined' && /[?&]at=(arcs|plagne)\b/.exec(location.search || ''); if (q) id = q[1]; }
const ARCS = {
  id: 'arcs', name: 'Les Arcs', live: [45.57, 6.8], express: 'La Plagne', other: 'plagne',
  towns: ['Arc 1600', 'Arc 1800', 'Arc 1950', 'Arc 2000', 'Vallandry', 'Plan Peisey', 'Charmettoger'],
  tops: ['Transarc II', 'Varet', 'Arpette', 'Grand Col', 'Plagnettes', 'Derby', 'Mont-Blanc', 'Vallandry'],
  bars: [['Le Vieux Mélèze', 'Arc 1800', 'Arc 1600', 'Charmettoger', 'Plan Peisey'], ['La Marmite', 'Arc 2000'], ['Le Grand Tétras', 'Vallandry'], ['La Louche', 'Arc 1950']],
  races: [['Renard', 1], ['Arpette', 1], ['Grands Mélèzes', 2], ['Myrtilles', 2], ['Grand Renard', 2], ['Vallée de l\'Arc 1', 1], ['Aiguille Rouge', 3], ['Aigle', 2], ['Morey', 2], ['Bois de l\'Ours', 3], ['Lac', 2], ['Droset', 3], ['Écureuils', 3], ['Mont-Blanc', 1]],
  // everybody at once. ids: pistes that follow on from each other, for one that is longer than any of them
  mass: [{ name: 'Mass start: Arpette', run: 'Arpette', from: 150, len: 3250 }, { name: 'Mass start: Aiguille Rouge', ids: [98, 111, 144, 278, 165, 16, 56, 192, 103], from: 24, len: 6440 }, { name: 'Sledge derby: Plan-Vert', run: 'Plan-Vert', from: 20, len: 1380, luge: true }],
  cross: { name: 'Ski cross: Boardercross', id: 250, shut: [250, 139], from: 26, to: 1010 }, // a real one
  pads: ['Arc 2000', 'Arc 1600'],
  trips: [
    { id: 'top', name: 'Aiguille Rouge', what: '3,200 m. The top of everything', fee: 350, to: [3235, -2560], v: 46 },
    { id: 'ridge', name: 'The far ridge', what: '3,000 m, no lifts, no pistes, over 1,000 m down. It fetches you from the bottom', fee: 450, to: [3500, -1900], v: 46 },
    { id: 'tour', name: 'Once round the resort', what: 'Sit back and look out of the window. You land where you started', fee: 250, via: [[3050, -1900], [2650, -2850], [1150, -2350], [-450, -1500], [-1750, -650], [-1150, 900], [300, 700]], v: 74 }],
  chalets: [['nid', 'Chalet Perce-Neige', 'Vallandry', 15000, [-3274, -1950], 'Down among the trees, with the forest pistes at the door.'], ['lune', 'Chalet Demi-Lune', 'Arc 1600', 20000, [-934, 2357], 'Quiet, sunny, and a long way from the crowds.'], ['hibou', 'Chalet Hibou', 'Arc 1950', 30000, [1442, -227], 'In the middle of everything, and five minutes from the party.'], ['roi', 'Chalet du Roi', 'Arc 2000', 45000, [1961, -534], 'The biggest and the highest. The Aiguille Rouge is the view from the kitchen.']],
  park: 'Snow Park', owed: (s) => s.x > 3900 && s.y < 2000,
};
const PLAGNE = {
  id: 'plagne', name: 'La Plagne', live: [45.507, 6.68], express: 'Les Arcs', other: 'arcs',
  towns: ['Belle Plagne', 'Plagne Centre', 'Plagne Bellecôte', 'Plagne 1800', 'Montchavin', 'Les Coches', 'Plagne Montalbert', 'Champagny-en-Vanoise', 'Aime 2000'],
  tops: ['Roche de Mio 2', 'Funiplagne Grande Rochette', 'Carella', 'Arpette', 'Verdons Sud', 'Glaciers 2', 'Dos Rond', 'Montalbert', 'Bécoin'],
  bars: [['Le Gros Flocon', 'Plagne Bellecôte', 'Belle Plagne'], ['La Cordée', 'Plagne Centre', 'Aime 2000'], ['Le Sanglier', 'Montchavin', 'Les Coches'], ['Chez Léonie', 'Champagny-en-Vanoise'], ['Le Traîneau', 'Plagne Montalbert', 'Plagne 1800']],
  races: [['Mira', 1], ['Mont Blanc', 1], ['Geisha', 1], ['Bellecôte', 1], ['Montchavin', 2], ['Les Coches', 2], ['Hara Kiri', 2], ['Les Inversens', 2], ['Esselet', 2], ['Les Sources', 2], ['Bois Crozelin', 2], ['Kamikaze', 2], ['Le Rochu', 1], ['Émile Allais', 2]],
  mass: [{ name: 'Mass start: Montalbert', run: 'Montalbert', from: 60, len: 3000 }, { name: 'Mass start: Levasset', run: 'Levasset', from: 60, len: 4920 }, { name: 'Sledge derby: Crépines', run: 'Les Crepines', from: 20, len: 1400, luge: true }],
  cross: { name: 'Ski cross: Fun Slope', id: 186, shut: [186], skip: [752, 800], round: 260, from: 26, to: 1310 },
  pads: ['Belle Plagne', 'Plagne Centre'],
  trips: [
    { id: 'top', name: 'The Bellecôte glacier', what: '3,000 m, on the ice under the summit', fee: 350, to: [5400, -1700], v: 46 },
    { id: 'ridge', name: 'Mont Jovet', what: 'A mountain on its own, no lifts, no pistes. It fetches you from the bottom', fee: 450, to: [-4899, -1463], v: 46 },
    { id: 'tour', name: 'Once round the resort', what: 'Sit back and look out of the window. You land where you started', fee: 250, via: [[2560, -1621], [4600, -1500], [2300, -3300], [-600, -4200], [-2234, -2160], [-3300, 1200], [300, 1900]], v: 80 }],
  chalets: [['edel', 'Chalet Edelweiss', 'Montchavin', 18000, [2554, 5700], 'An old farm by the church, and the cable car to Les Arcs up the hill.'], ['ours', 'Chalet des Ours', 'Champagny', 24000, [-664, -5804], 'South side of the mountain, sun until the very end of the day.'], ['floc', 'Chalet Flocon', 'Plagne 1800', 28000, [-2061, 464], 'Right above the Olympic bob run. You can hear them go by.'], ['belle', 'Chalet Belle Étoile', 'Belle Plagne', 48000, [430, -107], 'The best address in La Plagne, with the whole mountain on the doorstep.']],
  park: 'Col de Forcle', owed: (s, M) => s.x < -3700 && s.y < 2050 && M.sd(s.x, s.n) > 30,
};
export const ALL = { arcs: ARCS, plagne: PLAGNE }, HERE = ALL[id], away = id !== 'arcs';
// your spot on each mountain is kept apart
export const POS = away ? 'pos2' : 'pos';
export function go(to) { try { localStorage.setItem('carve.open.place', to); } catch (e) {} const u = new URL(location.href); u.searchParams.delete('at'); let kept = false; try { kept = localStorage.getItem('carve.open.place') === to; } catch (e) {} if (!kept) u.searchParams.set('at', to); if (u.href === location.href) location.reload(); else location.replace(u.href); }
// the second mountain comes in a file of its own, and only when you go there
export const fetchMap = () => new Promise((ok, no) => { if (window.PLAGNE) return ok(window.PLAGNE); const s = document.createElement('script'); s.src = 'plagne.js?v=' + __PLAGNE__; s.onload = () => (window.PLAGNE ? ok(window.PLAGNE) : no(new Error('empty'))); s.onerror = () => no(new Error('no map')); document.head.append(s); });
