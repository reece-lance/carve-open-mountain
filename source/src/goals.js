/* goals.js: things to aim for, spread over the whole mountain. */
const near = (g, name, r = 420) => { const p = g.M.info.places.find((q) => q[0] === name), s = g.me.s; return p && Math.hypot(p[1] - s.x, p[2] - s.n) < r; };
// each: id, name, what to do, and a count so far out of a target. ctx is reset by lifts, travel and falls as noted
export const GOALS = [
  { id: 'lifts', t: 'Getting around', d: 'Ride 8 different lifts', of: 8, now: (g, D) => Object.keys(D.lifts).length },
  { id: 'pistes', t: 'Piste map in your head', d: 'Ski 25 different pistes', of: 25, now: (g, D) => Object.keys(D.runs).length },
  { id: 'arcs', t: 'All the Arcs', d: 'Visit Arc 1600, 1800, 1950 and 2000', of: 4, now: (g, D) => ['Arc 1600', 'Arc 1800', 'Arc 1950', 'Arc 2000'].filter((n) => (D.seen['at ' + n] ||= near(g, n) ? 1 : 0)).length },
  { id: 'summit', t: 'The roof', d: 'Stand above 3,150 m on the Aiguille Rouge', of: 1, now: (g) => (g.me.s.y > 3150 && !g.me.ride ? 1 : 0) },
  { id: 'long', t: 'The big descent', d: 'Descend 1,900 m without a lift or the map. Follow the Aiguille Rouge all the way to Villaroger', of: 1900, unit: 'm', now: (g) => Math.floor(g.run.drop) },
  { id: 'fast', t: 'Terminal velocity', d: 'Reach 130 km/h. Look for the Kilomètre Lancé, above Arc 2000', of: 130, unit: 'km/h', now: (g, D) => Math.floor(D.tot.top * 3.6) },
  { id: 'clean', t: 'Smooth operator', d: 'Ski 4 km without falling', of: 4000, unit: 'm', now: (g) => Math.floor(g.run.clean) },
  { id: 'dawn', t: 'First tracks', d: 'Ski 1 km before 9 in the morning', of: 1000, unit: 'm', now: (g, D) => Math.floor(D.seen.dawn || 0) },
  { id: 'dark', t: 'Lights out', d: 'Ski 2 km after dark', of: 2000, unit: 'm', now: (g, D) => Math.floor(D.seen.dark || 0) },
  { id: 'win', t: 'On the podium', d: 'Win a race', of: 1, now: (g, D) => (Object.values(D.races).some((r) => r.place === 1) ? 1 : 0) },
  { id: 'expert', t: 'Local legend', d: 'Win a race against Expert rivals', of: 1, now: (g, D) => (D.seen.expert ? 1 : 0) },
  { id: 'both', t: 'Two ways down', d: 'Finish a race on skis and one on a board', of: 2, now: (g, D) => { const k = Object.keys(D.races); return (k.some((n) => n.endsWith('/board')) ? 1 : 0) + (k.some((n) => !n.endsWith('/board')) ? 1 : 0); } },
  { id: 'pals', t: 'Bragging rights', d: 'Beat a friend in a race. Ride to a race start while you’re skiing together', of: 1, now: (g, D) => (D.seen.pals ? 1 : 0) },
  { id: 'fly1', t: 'Off you go', d: 'Fly 1 km on a paraglider. The shop has three', of: 1000, unit: 'm', now: (g, D) => D.seen.flew || 0 },
  { id: 'fly2', t: 'Rising air', d: 'Gain 150 m in one flight. Air goes up slopes that face the wind, in the west, and over warm ground', of: 150, unit: 'm', now: (g, D) => D.seen.soar || 0 },
  { id: 'spin', t: 'Dizzy', d: 'Land a 720', of: 720, unit: '°', now: (g, D) => D.seen.spin || 0 },
  { id: 'grab', t: 'Hold on', d: 'Hold a grab for a full second and land it', of: 1, now: (g, D) => (D.seen.grab ? 1 : 0) },
  { id: 'rails', t: 'Steel nerves', d: 'Ride 5 rails or boxes in one park run', of: 5, now: (g, D) => D.seen.rails || 0 },
  { id: 'pipe', t: 'Above the lip', d: 'Get 4 m out of the halfpipe', of: 4, unit: 'm', now: (g, D) => Math.floor((D.seen.pipe || 0) * 10) / 10 },
  { id: 'line', t: 'Park rat', d: 'Bank a chain of 1,500 in the snow park', of: 1500, now: (g, D) => D.park || 0 },
  { id: 'chain', t: 'Unbroken', d: 'Bank a chain of 2,500 anywhere. Crash and you lose it', of: 2500, now: (g, D) => D.tot.chain || 0 },
  { id: 'skill', t: 'Style counts', d: 'Earn 50,000 skill points in all', of: 50000, now: (g, D) => D.tot.skill || 0 },
  { id: 'tiles', t: 'On the tiles', d: 'Ski over 3 different roofs. Look for snow banked up behind a chalet', of: 3, now: (g, D) => D.seen.roofs || 0 },
  { id: 'marm1', t: 'What was that?', d: (g) => 'Find 3 of the golden marmots hidden off the pistes. They whistle when you’re near. ' + g.finds.clue(), of: 3, now: (g) => g.finds.count },
  { id: 'marm2', t: 'Marmot whisperer', d: 'Find 25 golden marmots. Ten of them win you a hat', of: 25, now: (g) => g.finds.count },
  { id: 'job1', t: 'First day at work', d: 'Finish a job. There’s a green noticeboard at the top of every big lift', of: 1, now: (g, D) => (D.tot.jobs ? 1 : 0) },
  { id: 'job2', t: 'On the payroll', d: 'Finish 20 jobs', of: 20, now: (g, D) => D.tot.jobs || 0 },
  { id: 'star1', t: 'Have a go', d: 'Earn 5 stars at speed traps, big jumps and carve zones. They’re the yellow discs on the map', of: 5, now: (g) => g.stunts.total },
  { id: 'star2', t: 'Star turn', d: 'Earn 40 stunt stars', of: 40, now: (g) => g.stunts.total },
  { id: 'star3', t: 'All-rounder', d: 'Earn 90 stunt stars', of: 90, now: (g) => g.stunts.total },
  { id: 'far', t: 'Long haul', d: 'Fly 60 m off a big jump and land it', of: 60, unit: 'm', now: (g, D) => Math.floor(Math.max(0, ...Object.keys(D.stunt || {}).filter((k) => k.startsWith('jump/')).map((k) => D.stunt[k]))) },
  { id: 'slide', t: 'White thunder', d: 'Outrun an avalanche', of: 1, now: (g, D) => (D.tot.slides ? 1 : 0) },
];
// what each is worth when it is done; the hard ones pay properly
export const REWARD = { expert: 1500, chain: 1500, skill: 3000, line: 1000, long: 800, fast: 800, pistes: 600, rails: 600, spin: 600, pipe: 600, win: 500, slide: 500, job2: 2000, fly1: 600, fly2: 1500, marm2: 6000, star2: 1500, star3: 5000, far: 800 }, ELSE = 300;
