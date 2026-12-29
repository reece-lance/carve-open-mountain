/* skier.js: the skier. One smooth skinned body per person, posed every frame by working out where
   the hips, knees, elbows and hands should be for the way they are moving. */
(function (root) {
  const G = root.G;
  const { clamp, lerp, damp, smooth, TAU } = G;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // bones, all positioned directly in the skier's own space
  const PULL = '{ vec4 e_ = viewMatrix * vec4(vW, 1.); e_.xyz *= 1. - min(.02, .05 / length(e_.xyz) + .004); vec4 c_ = projectionMatrix * e_; gl_Position.z = c_.z / c_.w * gl_Position.w; }'; // judged a hand's width nearer than it is, so the last few millimetres of snow never flicker over a ski
  const B = { hips: 0, chest: 1, head: 2, thighL: 3, thighR: 4, shinL: 5, shinR: 6, footL: 7, footR: 8, armL: 9, armR: 10, foreL: 11, foreR: 12, handL: 13, handR: 14, deck: 15, skiL: 16, skiR: 17, poleL: 18, poleR: 19 }; // skis and poles have bones of their own so that they can come off
  const NB = 20, GRIP = [new THREE.Quaternion(0.93028, 0.02839, -0.18467, 0.31572), new THREE.Quaternion(0.93482, -0.02928, 0.18809, 0.29981)]; // how a hand sits on its pole
  const NAPE = 0.438 /* collarbone to chin: the head sits down in the collar */, THIGH = 0.45, SHIN = 0.46, ARM = 0.3, FORE = 0.32;

  const BULK = [[2, 1.075], [7, 1.13], [8, 1.13], [13, 1.14], [14, 1.14]]; // a helmet, ski boots and thick gloves are all a good deal bigger than what is inside them

  // kits: jacket top, jacket bottom, trim, trousers, helmet, goggle lens, skis, boots
  const KITS = {
    pepper: { cut: 0, puff: false, legx: '#c9b592', bag: '#c23a2e', name: 'White pepper', top: '#efe3cd', low: '#17171a', trim: '#c9b592', leg: '#333842', hat: '#19191c', lens: '#e8a33a', ski: '#c23a2e', edge: '#17171a', boot: '#26262b' },
    frost: { bag: '#27406b', name: 'Frost blue', top: '#9ccbe8', low: '#8fbfdd', trim: '#f4f7fa', leg: '#2a3040', hat: '#f1f3f5', lens: '#2f6fd0', ski: '#e9f2f8', edge: '#2f6fd0', boot: '#24262c' },
    slate: { bag: '#c98a2b', name: 'Slate', top: '#2c3a52', low: '#6d7480', trim: '#d8dce2', leg: '#15161a', hat: '#20262f', lens: '#58c4b8', ski: '#2c3a52', edge: '#d8dce2', boot: '#1c1e23' },
    ember: { bag: '#2b2d33', name: 'Ember', top: '#e4572e', low: '#17171a', trim: '#ffd9b0', leg: '#36332f', hat: '#e4572e', lens: '#ffd23f', ski: '#17171a', edge: '#e4572e', boot: '#222' },
    larch: { bag: '#3d5a4a', name: 'Larch', top: '#d7a83a', low: '#5a4a2c', trim: '#fff1cf', leg: '#2b2a26', hat: '#efe7d6', lens: '#7a3b8f', ski: '#fff1cf', edge: '#b9791f', boot: '#2b2a26' },
    gold: { bag: '#7a3b2e', name: 'Aiguille gold', top: '#f6d674', low: '#d8a531', trim: '#fffaf0', leg: '#f4eee0', hat: '#f6d674', lens: '#1a1a1d', ski: '#f6d674', edge: '#fffaf0', boot: '#efe6d2' },
    patrol: { bag: '#d3202f', legx: '#f4f2ec', name: 'Ski patrol', top: '#d3202f', low: '#17181c', trim: '#f4f2ec', leg: '#2b2e35', hat: '#f4f2ec', lens: '#2b2f38', ski: '#d3202f', edge: '#f4f2ec', boot: '#26262b', glove: '#17181c' },
    neon: { bag: '#19d3c5', legx: '#ffe14a', puff: true, name: 'Neon 88', top: '#ff3fa4', low: '#5b2bd6', trim: '#ffe14a', leg: '#1ecbe1', hat: '#ffe14a', lens: '#ff3fa4', ski: '#19d3c5', edge: '#ff3fa4', boot: '#f4f2ec', glove: '#5b2bd6', neck: '#19d3c5' },
    summit: { bag: '#c9a227', legx: '#c9a227', name: 'Black and gold', top: '#16171b', low: '#0f1013', trim: '#c9a227', leg: '#131418', hat: '#16171b', lens: '#f0b429', ski: '#0f1013', edge: '#c9a227', boot: '#1a1b1f', glove: '#0f1013' },
    // the rivals
    margaux: { pony: true, fem: true, name: 'Margaux', top: '#d62a3c', low: '#d62a3c', trim: '#ffffff', leg: '#ffffff', hat: '#d62a3c', lens: '#222', ski: '#d62a3c', edge: '#fff', boot: '#ddd' },
    theo: { wool: true, name: 'Théo', top: '#2aa36b', low: '#1c6b48', trim: '#eaf7ef', leg: '#23302b', hat: '#2aa36b', lens: '#f4c542', ski: '#2aa36b', edge: '#fff', boot: '#222' },
    ines: { pony: true, fem: true, puff: true, name: 'Inès', top: '#8a4fd3', low: '#f29ac0', trim: '#fff', leg: '#3b2a5e', hat: '#f29ac0', lens: '#48d6d2', ski: '#f29ac0', edge: '#8a4fd3', boot: '#33264d' },
    bastien: { name: 'Bastien', top: '#1f5fc4', low: '#1f5fc4', trim: '#ffcf3a', leg: '#122a55', hat: '#ffcf3a', lens: '#e35b2c', ski: '#1f5fc4', edge: '#ffcf3a', boot: '#1a2233' },
  };

  /* ---------- body ---------- */
  class Body {
    constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.idx = []; this.nv = 0; }
    vert(p, c, b0, b1, w) {
      this.p.push(p.x, p.y, p.z); this.c.push(c.r, c.g, c.b);
      this.si.push(b0, b1, 0, 0); this.sw.push(1 - w, w, 0, 0);
      return this.nv++;
    }
    // a tube through rings: each ring is {at, rx, rz, b0, b1, w, c, sq}
    tube(rings, seg, capA = true, capB = true) {
      seg = Math.round(seg * 1.5); if (rings.length > 3) { const o = []; for (let i = 0; i < rings.length - 1; i++) { const p = rings[Math.max(0, i - 1)], a = rings[i], b = rings[i + 1], q = rings[Math.min(rings.length - 1, i + 2)]; o.push(a); if (a.c !== b.c || a.at.distanceTo(b.at) < 0.04) continue; const cr = (w, x, y, z) => (9 * (x + y) - w - z) / 16, wa = a.b1 === undefined ? 0 : a.w || 0, wb = b.b1 === undefined ? 0 : b.w || 0, own = a.b1 !== undefined ? a : b; o.push({ ...own, at: V(cr(p.at.x, a.at.x, b.at.x, q.at.x), (a.at.y + b.at.y) / 2, cr(p.at.z, a.at.z, b.at.z, q.at.z)), rx: cr(p.rx, a.rx, b.rx, q.rx), rz: cr(p.rz, a.rz, b.rz, q.rz), c: a.c, sq: a.sq, tip: ((a.tip || 0) + (b.tip || 0)) / 2, ...(a.b1 !== undefined && b.b1 !== undefined && a.b0 === b.b0 && a.b1 === b.b1 ? { w: (wa + wb) / 2 } : a.b1 === undefined && b.b1 === undefined ? {} : a.b1 !== undefined ? (b.b0 === a.b1 ? { w: (wa + 1) / 2 } : { w: wa / 2 }) : a.b0 === b.b0 ? { w: wb / 2 } : { w: (1 + wb) / 2 }) }); } o.push(rings[rings.length - 1]); rings = o; }
      let prev = null;
      rings.forEach((r, ri) => {
        const row = [], col = new THREE.Color(r.c);
        for (let i = 0; i < seg; i++) {
          const a = (i / seg) * TAU; let x = Math.cos(a), z = Math.sin(a);
          if (r.sq) { const k = 1 / Math.pow(Math.pow(Math.abs(x), r.sq) + Math.pow(Math.abs(z), r.sq), 1 / r.sq); x *= k; z *= k; }
          row.push(this.vert(V(r.at.x + x * r.rx, r.at.y + (r.tip ? z * r.tip : 0), r.at.z + z * r.rz), col, r.b0, r.b1 === undefined ? r.b0 : r.b1, r.w || 0));
        }
        if (prev) for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.idx.push(prev[i], row[i], prev[j], prev[j], row[i], row[j]); }
        if ((ri === 0 && capA) || (ri === rings.length - 1 && capB)) {
          const m = this.vert(r.at.clone(), col, r.b0, r.b1 === undefined ? r.b0 : r.b1, r.w || 0);
          for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; if (ri === 0) this.idx.push(m, row[i], row[j]); else this.idx.push(m, row[j], row[i]); }
        }
        prev = row;
      });
    }
    geo(g, bone, color) {
      const p = g.attributes.position, col = new THREE.Color(color), base = this.nv, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) this.vert(v.fromBufferAttribute(p, i), col, bone, bone, 0);
      if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i)); else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    }
    build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
      g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
      g.setIndex(this.idx); g.computeVertexNormals();
      return g;
    }
  }

  /* The rest pose stands with each limb hanging straight down from its bone, so a bone is just
     "start here, point that way". Rest positions are listed here and undone by the bind matrices. */
  const REST = [
    V(0, 0.98, 0), V(0, 1.12, 0), V(0, 1.6, 0),
    V(-0.11, 0.95, 0), V(0.11, 0.95, 0), V(-0.11, 0.5, 0), V(0.11, 0.5, 0), V(-0.11, 0.04, 0), V(0.11, 0.04, 0),
    V(-0.22, 1.435, 0), V(0.22, 1.435, 0), V(-0.22, 1.135, 0), V(0.22, 1.135, 0), V(-0.22, 0.815, 0), V(0.22, 0.815, 0), V(0, 0, 0), V(-0.11, 0.04, 0), V(0.11, 0.04, 0), V(-0.22, 0.815, 0), V(0.22, 0.815, 0),
  ];

  // a long thin thing from its cross-sections: smooth along its length, with crisp edges across it. every six corners make one flat piece
  function plank(rings) {
    const R = rings[0].length, N = rings.length, face = [], p = [], n = [], a = V(0, 0, 0), b = V(0, 0, 0), sub = (o, q, r) => o.set(q[0] - r[0], q[1] - r[1], q[2] - r[2]);
    for (let i = 1; i < N; i++) for (let j = 0; j < R; j++) { const k = (j + 1) % R, A = rings[i - 1], B = rings[i]; face.push(sub(a, B[j], A[k]).cross(sub(b, B[k], A[j])).normalize().clone()); }
    const at = (i, j) => { const o = V(0, 0, 0); if (i > 0) o.add(face[(i - 1) * R + j]); if (i < N - 1) o.add(face[i * R + j]); return o.normalize(); };
    for (let i = 1; i < N; i++) for (let j = 0; j < R; j++) { const k = (j + 1) % R, n0 = at(i - 1, j), n1 = at(i, j); for (const [r, c, m] of [[i - 1, j, n0], [i, j, n1], [i - 1, k, n0], [i - 1, k, n0], [i, j, n1], [i, k, n1]]) { p.push(...rings[r][c]); n.push(m.x, m.y, m.z); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.userData.quads = true; return g;
  }
  const span = (list) => { const o = [list[0][0]]; for (const [from, to, n] of list) for (let i = 1; i <= n; i++) o.push(from + (to - from) * i / n); return o; }, slab = (w, y, z, th, in_) => [[-w, y, z], [w, y, z], [w, y + 0.004, z], [w - in_ * 0.45, y + th * 0.8, z], [w - in_ * 1.6, y + th, z], [-(w - in_ * 1.6), y + th, z], [-(w - in_ * 0.45), y + th * 0.8, z], [-w, y + 0.004, z]];
  function skiGeo(rough) {
    // a parabolic ski: wide round tip, narrow waist, turned-up tip and tail, thick under the boot and thin at the ends, with sides that slope in above a steel edge
    const L = 1.68, end = (a) => Math.sqrt(Math.max(0, 1 - a)), half = (k) => (0.041 + 0.026 * Math.pow(Math.abs(k * 2 - 1), 2.2) * (k > 0.5 ? 1 : 0.8)) * end(Math.pow(Math.max(0, k - 0.9) / 0.1005, 2.6)) * end(Math.pow(Math.max(0, 0.04 - k) / 0.052, 3));
    return plank((rough ? [0, 0.05, 0.12, 0.3, 0.5, 0.71, 0.78, 0.82, 0.86, 0.92, 0.97, 1] : span([[0, 0.05, 4], [0.05, 0.8, 20], [0.8, 0.94, 7], [0.94, 0.985, 4], [0.985, 1, 3]])).map((k) => {
      const z = L * 0.44 - k * L, w = Math.max(0.004, half(k)), y = 0.115 * Math.pow(smooth(0.8, 1.06, k), 1.5) + 0.03 * Math.pow(smooth(0.09, -0.05, k), 1.5), th = 0.007 + 0.014 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(k - 0.46) * 2.05, 2)), 1.2), in_ = Math.min(w * 0.4, 0.007);
      return rough ? [[-w, y, z], [w, y, z], [w - in_, y + th, z], [in_ - w, y + th, z]] : slab(w, y, z, th, in_); }));
  }
  const SKI = { g: null, b: null }; G.skiRough = () => (SKI.r = SKI.r || skiGeo(true));
  // a wooden sledge, 1.15 m long: two runners that curl up at the front, slats across the top. c: 0 slats, 1 runners, 2 steel. it hangs off the deck bone
  const PARTS = []; const sledge = () => { if (PARTS.length) return PARTS; const add = (w, h, d, x, y, z, c, rx = 0, rz = 0) => PARTS.push([new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z).toNonIndexed(), c]); for (const s of [-1, 1]) { const x = s * 0.2, line = [[0.55, 0.012], [0.2, 0.012], [-0.3, 0.012], [-0.47, 0.03], [-0.6, 0.085], [-0.68, 0.17], [-0.7, 0.26], [-0.66, 0.32]]; for (let i = 1; i < line.length; i++) { const [z0, y0] = line[i - 1], [z1, y1] = line[i], l = Math.hypot(z1 - z0, y1 - y0), a = Math.atan2(y1 - y0, -(z1 - z0)); add(0.042, 0.034, l + 0.012, x, (y0 + y1) / 2 + 0.012, (z0 + z1) / 2, 1, a); add(0.046, 0.008, l + 0.01, x, (y0 + y1) / 2 - 0.008, (z0 + z1) / 2, 2, a); } for (const z of [0.4, 0.02, -0.34]) add(0.034, 0.2, 0.045, x * 0.96, 0.12, z, 1, 0, s * 0.1); add(0.036, 0.034, 1.08, x * 0.9, 0.225, -0.04, 1); }
    for (const z of [0.4, 0.02, -0.34]) add(0.4, 0.03, 0.04, 0, 0.2, z, 1); for (let i = 0; i < 5; i++) add(0.062, 0.018, 1.1, (i - 2) * 0.078, 0.252, -0.03, 0); add(0.44, 0.03, 0.035, 0, 0.3, -0.665, 1); return PARTS; };
  G.sledge = sledge;
  function boardGeo() {
    // a twin-tip board: round nose and tail turned up, a slight waist
    const L = 1.56; return plank(span([[0, 0.02, 4], [0.02, 0.07, 4], [0.07, 0.17, 5], [0.17, 0.83, 18], [0.83, 0.93, 5], [0.93, 0.98, 4], [0.98, 1, 4]]).map((k) => {
      const q = Math.abs(k * 2 - 1), w = Math.max(0.006, (0.122 + 0.02 * smooth(0, 0.8, q)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, q - 0.78) / 0.2205, 2.5)))), th = 0.022 - 0.011 * smooth(0.45, 0.85, q);
      return slab(w, 0.115 * Math.pow(smooth(0.7, 1.07, q), 1.5), L * 0.5 - k * L, th, Math.min(w * 0.4, 0.006)); }));
  }

  function makeBody(kit, hat, board) {
    const b = new Body(), K = kit, skin = '#e8b895';
    // legs, with loose trousers gathered over the boot
    for (const s of [-1, 1]) {
      const th = s < 0 ? B.thighL : B.thighR, sh = s < 0 ? B.shinL : B.shinR, ft = s < 0 ? B.footL : B.footR, x = 0.11 * s;
      b.tube([
        { at: V(x * 0.85, 1.0, 0.0), rx: 0.118, rz: 0.135, b0: B.hips, b1: th, w: 0.35, c: K.leg },
        { at: V(x, 0.88, 0.0), rx: 0.112, rz: 0.128, b0: th, c: K.leg },
        { at: V(x, 0.7, -0.005), rx: 0.098, rz: 0.108, b0: th, c: K.leg },
        { at: V(x, 0.57, -0.01), rx: 0.09, rz: 0.098, b0: th, b1: sh, w: 0.22, c: K.leg },
        { at: V(x, 0.5, -0.012), rx: 0.089, rz: 0.099, b0: th, b1: sh, w: 0.5, c: K.leg },
        { at: V(x, 0.43, -0.004), rx: 0.088, rz: 0.096, b0: th, b1: sh, w: 0.8, c: K.leg },
        { at: V(x, 0.3, 0.012), rx: 0.092, rz: 0.102, b0: sh, c: K.leg },
        { at: V(x, 0.2, 0.014), rx: 0.1, rz: 0.11, b0: sh, c: K.leg },
        { at: V(x, 0.17, 0.01), rx: 0.094, rz: 0.104, b0: sh, c: K.leg },
      ], 10);
      // boot
      b.tube([
        { at: V(x, 0.25, 0.012), rx: 0.075, rz: 0.088, b0: sh, c: K.trim, sq: 3 },
        { at: V(x, 0.16, 0.004), rx: 0.077, rz: 0.098, b0: sh, b1: ft, w: 0.5, c: K.boot, sq: 3 },
        { at: V(x, 0.1, -0.03), rx: 0.072, rz: 0.145, b0: ft, c: K.boot, sq: 3 },
        { at: V(x, 0.035, -0.035), rx: 0.07, rz: 0.165, b0: ft, c: K.boot, sq: 3.5 },
      ], 10);
      const bind = new THREE.BoxGeometry(0.075, 0.035, 0.42).translate(x, 0.034, -0.03);
      b.geo(bind.toNonIndexed(), ft, K.edge);
      if (board || K.sit) continue;
      SKI.g = SKI.g || skiGeo();
      const ski = SKI.g.clone().translate(x, 0.0, -0.04), col = [new THREE.Color(K.ski), new THREE.Color(K.edge)];
      const p = ski.attributes.position, v = new THREE.Vector3(), base = b.nv;
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const band = (v.z < -0.42 && v.z > -0.6) || v.z > 0.42 || v.y < 0.008; b.vert(v, col[band ? 1 : 0], ft + 9, ft + 9, 0); }
      for (let i = 0; i < p.count; i++) b.idx.push(base + i);
    }
    if (K.sit) for (const [g, c] of sledge()) b.geo(g, B.deck, [K.ski, K.edge, '#aeb6c0'][c]);
    else if (board) {
      SKI.b = SKI.b || boardGeo(); const p = SKI.b.attributes.position, v = new THREE.Vector3(), base = b.nv, col = [new THREE.Color(K.ski), new THREE.Color(K.edge), new THREE.Color(K.top)];
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = Math.abs(v.z); b.vert(v, col[v.y < 0.012 && q < 0.5 ? 1 : q > 0.42 && q < 0.6 ? 1 : q < 0.09 ? 2 : 0], B.deck, B.deck, 0); }
      for (let i = 0; i < p.count; i++) b.idx.push(base + i);
      for (const z of [-0.27, 0.27]) b.geo(new THREE.BoxGeometry(0.21, 0.02, 0.13).translate(0, 0.03, z).toNonIndexed(), B.deck, '#1b1d22');
    }
    // jacket: dark lower half, light upper half, a longer cut at the back
    b.tube([
      { at: V(0, 0.84, 0.012), rx: 0.206, rz: 0.158, b0: B.hips, c: K.low, tip: -0.03 },
      { at: V(0, 0.9, 0.008), rx: 0.2, rz: 0.152, b0: B.hips, c: K.low },
      { at: V(0, 1.02, 0), rx: 0.187, rz: 0.14, b0: B.hips, b1: B.chest, w: 0.35, c: K.low },
      { at: V(0, 1.12, -0.003), rx: 0.186, rz: 0.138, b0: B.hips, b1: B.chest, w: 0.75, c: K.low },
      { at: V(0, 1.175, -0.005), rx: 0.192, rz: 0.142, b0: B.chest, c: K.low },
      { at: V(0, 1.18, -0.005), rx: 0.194, rz: 0.144, b0: B.chest, c: K.trim },
      { at: V(0, 1.205, -0.005), rx: 0.196, rz: 0.145, b0: B.chest, c: K.trim },
      { at: V(0, 1.21, -0.005), rx: 0.198, rz: 0.146, b0: B.chest, c: K.top },
      { at: V(0, 1.33, -0.006), rx: 0.212, rz: 0.152, b0: B.chest, c: K.top },
      { at: V(0, 1.43, 0), rx: 0.206, rz: 0.142, b0: B.chest, c: K.top },
      { at: V(0, 1.495, 0.008), rx: 0.15, rz: 0.116, b0: B.chest, c: K.top },
      { at: V(0, 1.53, 0.012), rx: 0.092, rz: 0.092, b0: B.chest, c: K.top },
      { at: V(0, 1.6, 0.005), rx: 0.078, rz: 0.082, b0: B.chest, b1: B.head, w: 0.5, c: K.low },
      { at: V(0, 1.64, 0.0), rx: 0.07, rz: 0.076, b0: B.head, c: K.low },
    ], 14);
    // hood, folded down
    b.tube([
      { at: V(0, 1.42, 0.13), rx: 0.1, rz: 0.03, b0: B.chest, c: K.top },
      { at: V(0, 1.49, 0.135), rx: 0.118, rz: 0.05, b0: B.chest, c: K.top },
      { at: V(0, 1.555, 0.1), rx: 0.105, rz: 0.055, b0: B.chest, c: K.trim },
    ], 10);
    if (K.bag) {
      const C1 = K.bag, C2 = '#1a1c21', at = (y, z) => V(0, y, z), R = (y, z, rx, rz, c) => ({ at: at(y, z), rx, rz, b0: B.chest, c, sq: 3.4 });
      b.tube([R(1.02, 0.2, 0.1, 0.045, C2), R(1.04, 0.205, 0.128, 0.068, C2), R(1.1, 0.212, 0.138, 0.08, C1), R(1.26, 0.218, 0.142, 0.086, C1), R(1.4, 0.215, 0.138, 0.08, C1), R(1.475, 0.205, 0.122, 0.066, C1)], 12);
      b.tube([R(1.455, 0.205, 0.134, 0.076, C2), R(1.49, 0.2, 0.132, 0.074, C2), R(1.53, 0.19, 0.1, 0.05, C2)], 12); b.tube([R(1.1, 0.3, 0.085, 0.02, C2), R(1.13, 0.305, 0.098, 0.03, C1), R(1.28, 0.306, 0.098, 0.03, C1), R(1.31, 0.3, 0.085, 0.018, C1)], 10);
      for (const s of [-1, 1]) { const p = [[0.1, 1.44, 0.15], [0.105, 1.525, 0.05], [0.11, 1.515, -0.04], [0.112, 1.42, -0.135], [0.118, 1.3, -0.152], [0.14, 1.18, -0.132], [0.178, 1.1, -0.06], [0.19, 1.07, 0.05], [0.14, 1.06, 0.15]].map((q) => V(q[0] * s, q[1], q[2])); for (let i = 1; i < p.length; i++) { const d = p[i].clone().sub(p[i - 1]), l = d.length(), g = new THREE.BoxGeometry(i < 6 ? 0.05 : 0.026, l + 0.012, 0.018), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()); g.applyQuaternion(q).translate(...p[i].clone().add(p[i - 1]).multiplyScalar(0.5).toArray()); b.geo(g.toNonIndexed(), B.chest, C2); } b.geo(new THREE.BoxGeometry(0.012, 0.3, 0.13).translate(s * 0.143, 1.27, 0.215).toNonIndexed(), B.chest, C2); }
      b.geo(new THREE.BoxGeometry(0.2, 0.022, 0.012).translate(0, 1.36, -0.162).toNonIndexed(), B.chest, C2); b.geo(new THREE.CylinderGeometry(0.013, 0.013, 0.46, 8).rotateZ(0.12).translate(0.075, 1.4, 0.325).toNonIndexed(), B.chest, '#ff7a14'); b.geo(new THREE.BoxGeometry(0.1, 0.026, 0.026).rotateZ(0.12).translate(0.047, 1.63, 0.325).toNonIndexed(), B.chest, '#17181c');
    }
    // arms
    for (const s of [-1, 1]) {
      const a = s < 0 ? B.armL : B.armR, f = s < 0 ? B.foreL : B.foreR, h = s < 0 ? B.handL : B.handR, x = 0.22 * s;
      b.tube([
        { at: V(x * 0.8, 1.49, 0), rx: 0.055, rz: 0.07, b0: B.chest, b1: a, w: 0.45, c: K.top },
        { at: V(x, 1.455, 0), rx: 0.075, rz: 0.08, b0: a, b1: B.chest, w: 0.25, c: K.top },
        { at: V(x, 1.34, 0), rx: 0.069, rz: 0.073, b0: a, c: K.top },
        { at: V(x, 1.21, 0), rx: 0.063, rz: 0.066, b0: a, b1: f, w: 0.3, c: K.top },
        { at: V(x, 1.16, 0.003), rx: 0.062, rz: 0.066, b0: a, b1: f, w: 0.5, c: K.top },
        { at: V(x, 1.11, 0), rx: 0.06, rz: 0.063, b0: a, b1: f, w: 0.75, c: K.top },
        { at: V(x, 1.0, 0), rx: 0.057, rz: 0.06, b0: f, c: K.top },
        { at: V(x, 0.945, 0), rx: 0.06, rz: 0.063, b0: f, c: K.low },
        { at: V(x, 0.905, 0), rx: 0.054, rz: 0.057, b0: f, c: K.low },
      ], 9);
      const glove = new THREE.SphereGeometry(0.062, 9, 7).scale(0.95, 1.15, 1.12).translate(x, 0.845, -0.005);
      b.geo(glove, h, K.low);
      if (board || K.sit) continue;
      // pole: grip, shaft and basket. in the hand's rest pose it hangs straight down
      b.geo(new THREE.CylinderGeometry(0.017, 0.017, 0.13, 6).translate(x, 0.87, -0.05), h + 5, '#111');
      b.geo(new THREE.CylinderGeometry(0.0085, 0.0065, 1.02, 5).translate(x, 0.33, -0.05), h + 5, K.ski);
      b.geo(new THREE.CylinderGeometry(0.042, 0.05, 0.012, 8).translate(x, -0.09, -0.05), h + 5, K.edge);
    }
    // head
    b.geo(new THREE.SphereGeometry(0.105, 14, 10).scale(0.95, 1.12, 1).translate(0, 1.715, -0.012), B.head, skin);
    const he = new THREE.SphereGeometry(0.146, 18, 12, 0, TAU, 0, Math.PI * 0.6).scale(0.96, 1.0, 1.1).rotateX(0.16).translate(0, 1.752, 0.012);
    b.geo(he, B.head, K.hat);
    // helmet vents and brim
    for (const x of [-0.055, 0, 0.055]) b.geo(new THREE.TorusGeometry(0.1475, 0.0065, 5, 10, Math.PI * 0.42).rotateY(Math.PI / 2).rotateX(-Math.PI * 0.3).scale(1, 1, 1.1).translate(x, 1.752 - Math.abs(x) * 0.2, 0.012), B.head, K.trim);
    // goggles: strap, frame, lens
    b.geo(new THREE.CylinderGeometry(0.15, 0.151, 0.036, 20, 1, true).scale(0.965, 1, 1.09).translate(0, 1.748, 0.008), B.head, K.trim);
    b.geo(new THREE.SphereGeometry(0.128, 14, 8, Math.PI * 1.13, Math.PI * 0.74, Math.PI * 0.34, Math.PI * 0.29).scale(1.04, 0.92, 1.12).translate(0, 1.735, -0.024), B.head, '#101014');
    b.geo(new THREE.SphereGeometry(0.133, 14, 8, Math.PI * 1.17, Math.PI * 0.66, Math.PI * 0.37, Math.PI * 0.225).scale(1.04, 0.92, 1.14).translate(0, 1.735, -0.024), B.head, K.lens);
    // neck warmer over the chin
    b.geo(new THREE.CylinderGeometry(0.098, 0.105, 0.085, 14, 1, true).scale(0.95, 1, 1.05).translate(0, 1.625, -0.01), B.head, K.low);
    if (hat === 'santa') {
      b.tube([
        { at: V(0, 1.8, 0.012), rx: 0.158, rz: 0.17, b0: B.head, c: '#c8202b' }, { at: V(0, 1.87, 0.02), rx: 0.13, rz: 0.14, b0: B.head, c: '#d4242f' },
        { at: V(0.02, 1.97, 0.06), rx: 0.082, rz: 0.09, b0: B.head, c: '#d4242f' }, { at: V(0.05, 2.03, 0.13), rx: 0.05, rz: 0.055, b0: B.head, c: '#c8202b' }, { at: V(0.09, 2.0, 0.21), rx: 0.025, rz: 0.028, b0: B.head, c: '#c8202b' },
      ], 12);
      b.geo(new THREE.TorusGeometry(0.158, 0.032, 7, 18).rotateX(Math.PI / 2).scale(1, 1, 1.08).translate(0, 1.805, 0.012), B.head, '#ffffff');
      b.geo(new THREE.SphereGeometry(0.047, 9, 7).translate(0.1, 1.965, 0.235), B.head, '#ffffff');
    }
    return b.build();
  }

  let MAT = null, MINE = null, GHOST = null;
  const down = V(0, -1, 0), fwd = V(0, 0, -1);
  const tip = V(0, 0, 0), tipQ = V(0, 0, 0), grip = V(0, 0, 0), ta = V(0, 0, 0), tb = V(0, 0, 0), tc = V(0, 0, 0), tv = V(0, 0, 0), tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), tm = new THREE.Matrix4(), one = V(1, 1, 1);

  // the middle joint of a two-part limb, bent towards "hint"
  function bend(a, c, l1, l2, hint, out) {
    ta.subVectors(c, a); let d = ta.length(); const m = (l1 + l2) * 0.998;
    if (d > m) { c.copy(a).addScaledVector(ta, m / d); d = m; ta.subVectors(c, a); }
    ta.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    tb.copy(hint).addScaledVector(ta, -hint.dot(ta)).normalize();
    return out.copy(a).addScaledVector(ta, x).addScaledVector(tb, h);
  }
  // turn "down" to point from a to b, with the front of the limb facing f
  function aim(a, b, f, q) {
    const y = ta.subVectors(a, b).normalize(), z = tb.copy(f).negate(); z.addScaledVector(y, -z.dot(y)).normalize();
    const x = tc.crossVectors(y, z);
    tm.makeBasis(x, y, z); return q.setFromRotationMatrix(tm);
  }

  // bodies are cut once per outfit and shared
  const CUT = new Map(), body = (id, hat, board) => { const k = id + '|' + (hat || '') + '|' + board; let g = CUT.get(k); if (!g) CUT.set(k, (g = makeBody(KITS[id] || KITS.pepper, hat, board))); return g; };
  // the detailed ones share a shape between everybody dressed alike, and a cloth each
  const FINE = new Map(), fine = (id, board, less = 0) => { const K = KITS[id] || KITS.pepper, k = [board, !!K.wool, !!K.pony, !!K.fem, !!K.bag, K.hatx || '', K.sit ? 's' : K.design || 0, less].join(); let g = FINE.get(k); if (!g) FINE.set(k, (g = G.stitch(K, board, () => (SKI.g = SKI.g || skiGeo()), () => (SKI.b = SKI.b || boardGeo()), less, () => fine(id, board)))); return g; }; G.fine = fine;
  // how: for people who have been set in one pose, any movement of their own done on the graphics chip
  const CLOTH = new Map(), cloth = (id, own, how) => { const k = id + (own ? '!' : '') + (how ? '~' + how.key : ''); let m = CLOTH.get(k); if (m) return m; const K = KITS[id] || KITS.pepper;
    m = G.dress(new THREE.MeshLambertMaterial({ color: '#ffffff' }), { key: how ? 'suit~' + how.key : 'suit', vHead: 'varying vec3 vR; varying vec2 vK;' + (how ? 'attribute vec3 rest;' + (how.vHead || '') : ''), vBegin: how ? 'vR = rest; vK = uv;' : 'vR = position; vK = uv;', vMid: (how && how.vMid) || '', vEnd: how ? '' : PULL, uniforms: { ...((how && how.uniforms) || {}), uVeil: own ? Skier.own : Skier.veil, tKit: { value: G.dye(id, K) }, tFold: { value: G.folds }, uPuff: { value: K.puff ? 1 : 0 }, uPat: { value: K.pat || 0 }, uP1: { value: new THREE.Color(K.p1 || '#fff') }, uP2: { value: new THREE.Color(K.p2 || '#fff') }, uP3: { value: new THREE.Color(K.p3 || '#fff') } },
      fHead: ((how && how.fHead) || '') + `uniform float uVeil, uPuff, uPat, uNight; uniform vec3 uMid, uTop, uHor, uP1, uP2, uP3; uniform sampler2D tKit, tFold; uniform mediump sampler2DArray tSurf; varying vec3 vR; varying vec2 vK; float dust_ = 0.;
        // what a mirror would show out here: sky, a line of mountains, and snow below
        vec3 around_(vec3 r) { float h = r.y + (texture2D(uNoise, vec2(atan(r.x, r.z) * .32, .3)).r - .5) * .28; vec3 sky = mix(uHor, uTop, clamp(r.y * 1.5 + .1, 0., 1.)); sky *= sky; vec3 lie = uAir * 1.15 + uSunCol * .55 * sunOn_ * sh_; return mix(mix(lie, lie * vec3(.30, .34, .42), smoothstep(-.10, -.02, h)), sky, smoothstep(.05, .09, h)); }`,
      fColor: ((how && how.fColor) || '') + `vec3 hemi_ = hemisphereLights[0].skyColor * .3; float cam_ = distance(vW, cameraPosition); if (cam_ < 2.6 && fract(sin(dot(floor(gl_FragCoord.xy * .5), vec2(12.9898, 78.233))) * 43758.5453) > mix(1., smoothstep(1.2, 2.6, cam_), uVeil)) discard;
        vec4 kit_ = texture2D(tKit, vK), fold_ = texture2D(tFold, vK); diffuseColor.rgb = kit_.rgb * kit_.rgb * (.92 + .16 * texture2D(uNoise, vec2(vR.x + vR.z, vR.y) * 6.1).r); if (uPat > .5) { float m_ = smoothstep(.082, .1, kit_.a) * (1. - smoothstep(.14, .17, kit_.a)); if (m_ > .01) { // what is printed or knitted into the jacket, laid out on the body as it stands
            vec3 q_ = diffuseColor.rgb; float y_ = vR.y, c_ = abs(vR.x) > .165 ? vR.z : vR.x * sign(vR.z + .001); float dim_ = mix(.62, 1.03, fold_.b);
            if (uPat < 1.5) q_ = mix(mix(mix(q_, uP1 * dim_, step(1.335, y_) * step(y_, 1.378)), uP2 * dim_, step(1.282, y_) * step(y_, 1.325)), uP3 * dim_, step(1.229, y_) * step(y_, 1.272));
            else if (uPat < 2.5) { float a_ = texture2D(uNoise, vec2(vR.x + vR.z * .7, y_) * .62).r, b_ = texture2D(uNoise, vec2(vR.z - vR.x * .8, y_ * 1.2 + .3) * .74 + .4).r, e_ = texture2D(uNoise, vec2(vR.x - vR.z, y_) * .95 + .7).r; q_ = mix(q_, uP1 * dim_, smoothstep(.50, .515, a_)); q_ = mix(q_, uP2 * dim_, smoothstep(.555, .57, b_)); q_ = mix(q_, uP3 * dim_, smoothstep(.61, .625, e_)); }
            else if (uPat < 3.5) { float z_ = abs(fract(c_ * 15.) - .5) * .05, w_ = fwidth(y_) + .001; float l1_ = smoothstep(.0085 + w_, .0085, abs(y_ - 1.372 - z_)), l2_ = smoothstep(.0085 + w_, .0085, abs(y_ - 1.272 + z_)), d_ = step(length(vec2(fract(c_ * 30.) - .5, (y_ - 1.335) * 30.)), .34), d2_ = step(length(vec2(fract(c_ * 30. + .5) - .5, (y_ - 1.309) * 30.)), .34); q_ = mix(q_, uP1 * dim_, max(l1_, l2_)); q_ = mix(q_, uP2 * dim_, max(d_, d2_)); q_ = mix(q_, uP1 * dim_, step(.5, fract(c_ * 45.)) * step(1.418, y_) * step(y_, 1.43)); }
            else if (uPat < 4.5) q_ = mix(mix(uP1 * dim_, q_, smoothstep(.98, 1.24, y_)), uP2 * dim_, smoothstep(1.3, 1.5, y_));
            else if (uPat < 5.5) { float a_ = step(.5, fract(c_ * 12. + .25)), b_ = step(.5, fract(y_ * 12.)); q_ = mix(q_, a_ * b_ > .5 ? uP1 * dim_ : uP2 * dim_, max(a_, b_)); }
            else { float f_ = step(vR.z, .0) * step(abs(vR.x), .165), v_ = step(abs(vR.x), clamp((y_ - 1.16) * .26, 0., .078)); q_ = mix(q_, uP1 * dim_, f_ * v_ * step(y_, 1.5)); float b_ = abs(vR.x); q_ = mix(q_, uP2 * dim_, f_ * step(b_, .055) * step(abs(y_ - 1.452), .008 + b_ * .3)); q_ = mix(q_, vec3(.01), f_ * step(length(vec2(vR.x, fract((y_ - 1.2) * 14.) / 14. - .035)), .0055) * step(1.2, y_) * step(y_, 1.42)); }
            diffuseColor.rgb = mix(diffuseColor.rgb, q_, m_); } } float quilt_ = uPuff * step(1.212, vR.y) * step(vR.y, 1.5) * step(vR.z, .13) + uPuff * step(.17, abs(vR.x)) * step(.95, vR.y) * step(vR.y, 1.212); quilt_ = min(quilt_, 1.); diffuseColor.rgb *= 1. - .25 * quilt_ * smoothstep(.6, 1., -sin(vR.y * 78.));
        // the weave of the cloth, close to; and snow that has settled on skis and boots
        float weave_ = (1. - smoothstep(5., 14., cam_)) * step(kit_.a, .14) * step(.2, vR.y); vec2 wu_ = abs(vR.x) > .19 ? vR.zy : vR.xy; vec4 wv_ = texture(tSurf, vec3(wu_ / .26, 4.)); diffuseColor.rgb *= 1. + (wv_.b - .5) * 1.1 * weave_; diffuseColor.rgb = max(diffuseColor.rgb, vec3(.021, .022, .025));
        dust_ = smoothstep(.22, .0, vR.y) * step(-.06, vR.y) * smoothstep(.55, .9, normalize(vWN).y) * smoothstep(.54, .72, texture2D(uNoise, vec2(vR.x * 2.6, vR.z * 1.7) + vR.y * .7).r + .05 * smoothstep(.2, .7, abs(vR.z))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.88, .91, .97), dust_ * .9); { vec3 up_ = normalize(vWN); float sn_ = 0.; if (vR.y < .56 && kit_.a < .19) { vec3 rn_ = abs(normalize(cross(dFdx(vR), dFdy(vR)))); float si_ = smoothstep(.45, .85, rn_.x / max(.001, rn_.x + rn_.z)); sn_ = mix(texture2D(uNoise, vR.xy * 1.31 + .2).r, texture2D(uNoise, vR.zy * 1.31 + .5).r, si_) * .55 + mix(texture2D(uNoise, vR.xy * 3.7).g, texture2D(uNoise, vR.zy * 3.7 + .3).g, si_) * .30 + .11; } float w_ = smoothstep(.50, .60, smoothstep(.26, .03, vR.y) * .46 + (sn_ - .5) * 1.5 + .10 * up_.y) * smoothstep(.30, .22, vR.y) * step(kit_.a, .19); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.90, .93, .98), w_ * .94); dust_ = max(dust_, w_ * .9); } /* clumps of snow with a clear edge: half-see-through snow on dark cloth looks like fur */`,
      fNormal: `{ vec3 t_ = vec3((fold_.xy * 2. - 1.) * 1.12 + (wv_.rg * 2. - 1.) * .22 * weave_, 0.); t_.z = sqrt(max(.04, 1. - dot(t_.xy, t_.xy))); vec3 a_ = dFdx(-vViewPosition), b_ = dFdy(-vViewPosition); vec2 s_ = dFdx(vK), u_ = dFdy(vK); vec3 p1_ = cross(b_, normal), p0_ = cross(normal, a_), T_ = p1_ * s_.x + p0_ * u_.x, B_ = p1_ * s_.y + p0_ * u_.y; float m_ = max(dot(T_, T_), dot(B_, B_)), k_ = m_ > 0. ? inversesqrt(m_) : 0.; normal = normalize(T_ * (t_.x * k_) + B_ * (t_.y * k_) + normal * t_.z + (viewMatrix * vec4(0., cos(vR.y * 78.) * .55 * quilt_, 0., 0.)).xyz); }`,
      fLight: `vec3 view_ = normalize(cameraPosition - vW), wn_ = normalize((vec4(normal, 0.) * viewMatrix).xyz), hv_ = normalize(view_ + uSunDir); outgoingLight -= reflectedLight.indirectDiffuse * (1. - fold_.b) * .72; float sun_ = clamp(dot(reflectedLight.directDiffuse, vec3(1.)) * 4., 0., 1.), gls_ = kit_.a; gls_ *= 1. - dust_; outgoingLight += uSunCol * sun_ * gls_ * gls_ * 1.7 * pow(max(dot(wn_, hv_), 0.), mix(12., 120., gls_)); float fr_ = pow(1. - max(dot(wn_, view_), 0.), 4.); if (gls_ > .3) { vec3 env_ = around_(reflect(-view_, wn_)); float lens_ = smoothstep(.92, .98, gls_), nv_ = max(dot(wn_, view_), 0.); /* a mirrored lens: the mountain in it, in the lens's own colour, sliding towards another at the edges */ vec3 ir_ = mix(diffuseColor.rgb * 1.75 + .03, diffuseColor.brg * 1.2 + diffuseColor.rgb * .5 + .05, smoothstep(.95, .35, nv_)); outgoingLight = mix(outgoingLight, outgoingLight * .10, lens_); outgoingLight += env_ * mix(vec3(gls_ * (.05 + .5 * fr_)), ir_ * .8 + .5 * fr_, lens_); outgoingLight += uSunCol * sunOn_ * lens_ * 2.2 * pow(max(dot(wn_, hv_), 0.), 420.); } else { /* a shell jacket: not shiny, but light slides along it */ float nl_ = max(dot(wn_, uSunDir), 0.); outgoingLight += (uSunCol * sun_ * .05 * pow(max(dot(wn_, hv_), 0.), 7.) * nl_ + hemi_ * .12 * fr_) * (1. - dust_) * fold_.b; }
        float rim_ = pow(1. - abs(dot(wn_, view_)), 3.2) * mix(.13, .4, step(.18, kit_.a)); outgoingLight += (hemi_ * .5 + uSunCol * .35 * max(dot(-view_, uSunDir), 0.)) * rim_; outgoingLight += diffuseColor.rgb * uNight * vec3(.085, .1, .14) + uNight * vec3(.05, .07, .11) * rim_;` }); CLOTH.set(k, m); return m; }; G.clothFor = (id, how) => cloth(id, false, how); G.forget = (id) => { for (const k of [id, id + '!']) { const m = CLOTH.get(k); if (m) { m.dispose(); CLOTH.delete(k); } } CUT.delete(id + '||0'); CUT.delete(id + '||1'); };

  class Skier {
    static own = { value: 1 }; // your own body: 1 dissolves when the camera is on top of it, 0 never does
    static veil = { value: 1 }; // 1: anybody right in front of the camera dissolves. 0 while looking over your own shoulder
    constructor(scene, kitId, hat, ghost, board) {
      this.ghost = ghost; this.board = board ? 1 : 0;
      const clothes = (veil) => G.dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
        key: 'skier', vHead: 'varying vec3 vR;', vBegin: 'vR = position;', vEnd: PULL,
        fNormal: `vec3 f1_ = texture2D(uNoise, vec2(vR.x * 1.3 + vR.z, vR.y * .8) * 2.3).gbr - .5, f2_ = texture2D(uNoise, vec2(vR.x + vR.z * 1.4, vR.y * 2.6) * 1.1).gbr - .5; float cloth_ = step(.16, vR.y) * step(vR.y, 1.62);
          float arm_ = step(.185, abs(vR.x)) * step(.95, vR.y), quilt_ = step(1.212, vR.y) * step(vR.y, 1.5) * step(vR.z, .16) + arm_ * step(vR.y, 1.212); quilt_ = min(quilt_, 1.); float ph_ = vR.y * 74.;
          normal = normalize(normal + (viewMatrix * vec4(f1_ * .75 + f2_ * .9, 0.)).xyz * cloth_ + (viewMatrix * vec4(0., cos(ph_) * .5 * quilt_, 0., 0.)).xyz);`,
        // a rim of sky light so the figure stands out from the snow
        fLight: `vec3 view_ = normalize(cameraPosition - vW); { float gls_ = step(1.655, vR.y) * step(length(vR.xz), .3), lens_ = gls_ * step(vR.z, -.09) * step(vR.y, 1.79); vec3 hv_ = normalize(view_ + uSunDir), wn_ = normalize(vWN); outgoingLight += uSunCol * (gls_ * .35 * pow(max(dot(wn_, hv_), 0.), 26.) + lens_ * 1.3 * pow(max(dot(wn_, hv_), 0.), 60.)); outgoingLight += lens_ * uMid * .3 * (1. - abs(dot(wn_, view_))); } float rim_ = pow(1. - abs(dot(normalize(vWN), view_)), 3.2) * .6;
          outgoingLight += (hemi_ * .55 + uSunCol * .35 * max(dot(-view_, uSunDir), 0.)) * rim_ + diffuseColor.rgb * uNight * vec3(.085, .1, .14);
          outgoingLight += diffuseColor.rgb * uFlood * (vec3(1., .78, .5) * .75 * pool(-vW.z, 0.) + vec3(.34, .38, .5));`,
        fColor: `vec3 hemi_ = hemisphereLights[0].skyColor * .3;
          { float q_ = step(1.212, vR.y) * step(vR.y, 1.5) * step(vR.z, .16) + step(.185, abs(vR.x)) * step(.95, vR.y) * step(vR.y, 1.212); diffuseColor.rgb *= 1. - .22 * min(q_, 1.) * smoothstep(.55, 1., -sin(vR.y * 74.)); diffuseColor.rgb *= .88 + .24 * texture2D(uNoise, vec2(vR.x + vR.z, vR.y) * 3.7).r; float zip_ = (1. - smoothstep(.004, .008, abs(vR.x))) * step(vR.z, -.1) * step(.86, vR.y) * step(vR.y, 1.52); diffuseColor.rgb *= 1. - .7 * zip_; }
          // a rival right in front of the camera dissolves instead of blocking the view
          float cam_ = distance(vW, cameraPosition); if (cam_ < 2.6 && fract(sin(dot(floor(gl_FragCoord.xy * .5), vec2(12.9898, 78.233))) * 43758.5453) > mix(1., smoothstep(1.2, 2.6, cam_), uVeil)) discard;`,
        fHead: 'uniform float uVeil, uNight; varying vec3 vR; uniform vec3 uMid;', uniforms: { uVeil: veil },
      });
      if (!MAT) { MAT = clothes(Skier.veil); MINE = clothes(Skier.own); }
      if (ghost && !GHOST) { GHOST = new THREE.MeshLambertMaterial({ color: '#2a62ff', transparent: true, opacity: 0.62, depthWrite: true }); G.dress(GHOST, { key: 'ghost', fLight: 'float gr = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.); outgoingLight = mix(diffuseColor.rgb, vec3(.62, .8, 1.), gr * .9); diffuseColor.a *= .5 + .5 * gr;' }); }
      this.scene = scene;
      this.bones = [];
      this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.root.add(this.tilt); // root: where and which way. tilt: flips and spins about the middle
      this.setKit(kitId, hat);
      this.J = Array.from({ length: NB }, () => V(0, 0, 0)); this.Q = Array.from({ length: NB }, () => new THREE.Quaternion());
      this.hello = 0; this.a = { crouch: 0.3, lean: 0, tuck: 0, brake: 0, air: 0, land: 0, turn: 0, grab: 0, cheer: 0, flare: 0, fall: 0, gap: 0, pole: 0, wave: 0, look: 0 };
      this.t = Math.random() * 10; this.switchA = 0;
      scene.add(this.root);
    }
    setKit(id, hat, board = this.board) {
      this.id = KITS[id] ? id : 'pepper'; this.luge = !!(KITS[this.id] || {}).sit; this.board = board && !this.luge ? 1 : 0; const best = !!G.stitch && !hat, g = best && !this.away ? fine(id, this.board, this.less || 0) : body(id, hat, this.board); this.best = best;
      if (this.mesh) { this.mesh.geometry = g; this.wear(); return; }
      const bones = REST.map((p) => { const b = new THREE.Bone(); b.position.copy(p); this.tilt.add(b); return b; });
      this.tilt.updateMatrixWorld(true);
      const sk = new THREE.Skeleton(bones, REST.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
      this.mesh = new THREE.SkinnedMesh(g, this.ghost ? GHOST : MAT); this.wear();
      this.mesh.bind(sk, new THREE.Matrix4()); this.mesh.bindMode = 'detached'; { const S = new THREE.Sphere(), me = this; Object.defineProperty(this.mesh, 'boundingSphere', { configurable: true, get() { S.center.setFromMatrixPosition(me.bones[0].matrixWorld); S.radius = me.flopped ? 60 : 3.4; return S; }, set() {} }); } this.mesh.frustumCulled = true; this.mesh.castShadow = !this.ghost; this.mesh.receiveShadow = !this.ghost; this.mesh.renderOrder = 1;
      this.bones = bones; this.scene.add(this.mesh);
    }
    remove() { this.scene.remove(this.root, this.mesh); this.mesh.skeleton.dispose(); }
    wear() { if (this.ghost) return; this.mesh.material = this.best && !this.away ? cloth(this.id, this.own) : this.own ? MINE : MAT; }
    // a long way off, the simple body does
    distance(d) { this.far = d; const a = false, L = this.less || 0, n = this.own ? 0 : d > (L > 2 ? 54 : 60) ? 3 : d > (L > 1 ? 23 : 26) ? 2 : d > (L ? 9 : 10.5) ? 1 : 0; if (a !== !!this.away || n !== (this.less || 0)) { this.away = a; this.less = n; this.setKit(this.id, '', this.board); } if (!this.ghost && !this.own) this.mesh.castShadow = d < 42; }
    mine() { this.own = true; this.wear(); } // never blocks your own view, even when you look back over your shoulder
    show(v) { this.mesh.visible = v; }

    /* s: {x,y,z, yaw, lean, slip, speed, pitch, air, airT, vy, spin, flip, down, land, done, steer, switchT}, nrm: slope under the skis */
    pose(s, nrm, dt) {
      const a = this.a, J = this.J, Q = this.Q; this.t += dt; this.dt = dt;
      if (s.glide) { /* arms out: a flyer, whatever is on their feet */ } else if (s.sit && this.luge) s = { ...s, lap: true }; else if (this.luge && !s.done) s = { ...s, sit: true, luge: true };
      if (s.doll) { s.doll.apply(this, s.dk === undefined ? 1 : s.dk); this.flopped = s.doll; return; } if (this.flopped) { this.getUp(this.flopped); this.flopped = null; }
      // riding backwards: the body turns round and the head looks over a shoulder at where it is going
      const sw = s.sw ? 1 : 0; this.f = sw ? -1 : 1; this.switchA = sw ? Math.PI : s.turnT > 0 ? Math.PI * smooth(0, 0.45, s.turnT) : 0; a.sw = damp(a.sw || 0, sw, 7, dt); if (Math.abs(s.steer || 0) > 0.3) this.over = -Math.sign(s.steer); a.side = damp(a.side || 0, this.over || 1, 5, dt);
      const sp = clamp(s.speed / 25, 0, 1), busy = s.down > 0, up = !s.air && !busy;
      // both poles together (dp) for speed; one pole (pl) at the start of each turn; foot, stride and flap for boarders
      const push = up && !this.board && (s.poling || s.po > 0) ? 1 : 0; a.dp = damp(a.dp || 0, push, 12, dt); if (s.po !== undefined && push) { const q = (((s.po - (this.po || 0)) % 1) + 1) % 1; this.po = q > 0.8 ? this.po || 0 : ((this.po || 0) + Math.min(q, dt * 4.2)) % 1; } a.tow = damp(a.tow || 0, s.tow ? 1 : 0, 9, dt); a.flap = damp(a.flap || 0, up && s.flapping ? 1 : 0, 7, dt); if (s.flap !== undefined) this.fl = s.flap; a.out = damp(a.out || 0, up && s.foot === 2 ? 1 : 0, 9, dt); a.bend = damp(a.bend || 0, up && (s.foot === 1 || s.foot === 3) ? 1 : 0, 7, dt); this.st = s.stride || 0; a.step = damp(a.step || 0, s.stride > 0 ? 1 : 0, 8, dt);
      const L0 = s.steer || 0; if (Math.abs(L0) < 0.1) this.ts = 0; else if (Math.abs(L0) > 0.3 && Math.sign(L0) !== this.ts) { this.ts = Math.sign(L0); if (up && !this.board && !s.sw && !push && !s.tow && !s.done && s.speed > 1.8 && s.speed < 24) this.pl = { t: 0, d: this.ts }; } if (this.pl && ((this.pl.t += dt) > 0.46 || !up)) this.pl = null;
      a.tuck = damp(a.tuck, busy ? 0 : Math.max(0, s.pitch) * (s.air ? 0.4 : 1) * (push || s.flapping || s.foot ? 0 : 1), 7, dt);
      a.brake = damp(a.brake, busy ? 0 : Math.max(0, -s.pitch) * (s.air ? 0 : 1), 9, dt); if (a.brake < 0.06) this.stop = Math.abs(s.lean) > 0.12 ? Math.sign(s.lean) : this.stop || 1; a.skid = this.board || s.learner ? 0 : a.brake * (this.stop || 1); this.skew = a.skid * 1.3; // both skis swing round together, whichever way you were turning; only the ski school still makes a wedge
      a.air = damp(a.air, s.air ? 1 : 0, s.air ? 9 : 16, dt);
      a.lean = damp(a.lean, s.lean * clamp(s.speed / 9, 0.12, 1), 13, dt);
      a.turn = damp(a.turn, s.steer || 0, 8, dt);
      a.land = damp(a.land, s.land > 0 ? Math.min(1, s.land * 2.4) : 0, 14, dt);
      a.fall = damp(a.fall, busy ? 1 : 0, busy ? 14 : 5, dt);
      a.grab = damp(a.grab, s.air && !busy && (s.grab !== undefined ? s.grab : s.airT > 0.35 && (Math.abs(s.flip) > 0.6 || s.airT > 0.95)) ? 1 : 0, 7, dt); if (s.grab && a.grab < 0.25 || a.gk === undefined) a.gk = s.grabK || 0; // which grab stays put until they let go
      a.duck = damp(a.duck || 0, s.duck && !s.air && !busy ? 1 : 0, s.duck ? 15 : 7, dt); // under a rope
      a.wave = damp(a.wave, s.air && s.flail && !busy ? 1 : 0, 9, dt); // arms going round: this one is not going to be landed
      // stood still: they straighten up, lean on their poles, shift their weight and have a look round
      { const easy = up && !s.eyes && !s.sit && !s.tow && !push && !s.flapping && !s.duck && !(s.done && s.happy) && s.speed < 0.5 && Math.abs(s.steer || 0) < 0.2 && s.foot !== 2 && !this.luge && a.brake < 0.3; a.ease = damp(a.ease || 0, easy ? 1 : 0, easy ? 2 : 9, dt); if (easy) { if (!(this.gzT > (this.gzN || 0))) { this.gzT = (this.gzT || 0) + dt; } else { this.gzT = 0; this.gzN = 1.6 + Math.random() * 4.5; this.gz = Math.random() < 0.35 ? 0 : (Math.random() - 0.5) * 1.7; } } else this.gz = 0; a.gaze = damp(a.gaze || 0, this.gz || 0, 3.2, dt); }
      a.look = s.look || 0; a.sit = damp(a.sit || 0, s.sit ? 1 : 0, 8, dt);
      if (s.flare) this.hello = s.flare > 1 ? 1 : 0; a.flare = damp(a.flare, s.flare && !(s.down > 0) ? 1 : 0, 5, dt); /* a torch held up in one hand */
      a.cheer = damp(a.cheer, s.done && s.speed < 9 && s.happy ? 1 : 0, 4, dt);
      const skate = 0;
      a.pole = damp(a.pole, skate, 5, dt);

      // place the whole person
      this.root.position.set(s.x, s.y, s.z);
      const k = 1 - a.air * 0.65;
      ta.set(lerp(0, nrm.x, k), lerp(1, nrm.y, k), lerp(0, nrm.z, k)).normalize();
      tq.setFromUnitVectors(tb.set(0, 1, 0), ta);
      tq2.setFromAxisAngle(tb.set(0, 1, 0), -(s.yaw + s.spin) + this.switchA + (this.board ? a.brake * 1.05 * this.f : 0) - this.skew);
      this.root.quaternion.copy(tq).multiply(tq2);
      const roll = s.flip;
      /* you go over in the direction you are travelling, however far round you have spun */ const about = s.spin - this.switchA - (this.board ? a.brake * 1.05 * this.f : 0) + this.skew; (this.rolls = this.rolls || V(1, 0, 0)).set(Math.cos(about), 0, -Math.sin(about)); this.tilt.position.set(0, 0.85, 0); this.tilt.quaternion.setFromAxisAngle(this.rolls, -roll);
      ta.set(0, -0.85, 0).applyQuaternion(this.tilt.quaternion); this.tilt.position.add(ta);

      if (this.board) this.standSideways(s, sp); else this.standForward(s, sp); if (a.sit > 0.01) this.seat(s, a.sit); a.gl = damp(a.gl || 0, s.glide ? 1 : 0, 9, dt); if (a.gl > 0.01) this.spread(s, a.gl); if (this.web) this.web.visible = a.gl > 0.35 && this.mesh.visible;
      for (const d of [0, 1]) { J[16 + d].copy(J[7 + d]); Q[16 + d].copy(Q[7 + d]); J[18 + d].copy(J[13 + d]); Q[18 + d].copy(Q[13 + d]); this.elbow(d, !this.board && !this.luge); }
      for (let i = 0; i < NB; i++) { this.bones[i].position.copy(J[i]); this.bones[i].quaternion.copy(Q[i]); } if (!this.up) for (const [b, k] of BULK) this.bones[b].scale.setScalar(k); if (s.glide || this.noPole) { this.noPole = !!s.glide; for (const i of [B.poleL, B.poleR]) this.bones[i].scale.setScalar(s.glide ? 1e-4 : 1); } // the poles are strapped to the pack
      this.root.updateMatrixWorld(true); if (this.up) this.rising(dt);
    }
    // an elbow is a hinge: both halves of the arm turn about one line. the hand carries on from the forearm, and bends at the wrist only as far as a wrist will
    elbow(d, holding) {
      const J = this.J, Q = this.Q, S = J[9 + d], E = J[11 + d], H = J[13 + d], u = (this.w1 || (this.w1 = V(0, 0, 0))).subVectors(E, S).normalize(), f = (this.w2 || (this.w2 = V(0, 0, 0))).subVectors(H, E).normalize(), h = (this.w3 || (this.w3 = V(0, 0, 0))).crossVectors(u, f), l = h.length();
      tq.setFromUnitVectors(down, u); ta.set(1, 0, 0).applyQuaternion(tq); h.addScaledVector(ta, 0.16 * (1 - smooth(0.05, 0.3, l))).normalize();
      for (const [i, v] of [[9 + d, u], [11 + d, f]]) { tb.copy(v).negate(); tc.copy(h).addScaledVector(tb, -h.dot(tb)).normalize(); ta.crossVectors(tc, tb); tm.makeBasis(tc, tb, ta); Q[i].setFromRotationMatrix(tm); }
      const F = Q[11 + d], W = Q[13 + d]; if (!holding) { W.copy(F); return; } this.clear(d); tq.copy(Q[18 + d]).multiply(GRIP[d]); const a = F.angleTo(tq); W.copy(F).slerp(tq, Math.min(1, 0.62 / Math.max(a, 0.001)));
    }
    // a pole never goes through the person holding it. their clothed shape is a few dozen balls fixed to their bones (G.balls); if the pole would touch one, the nearest free way round is found, and it swings across to it
    clear(d) {
      const Q = this.Q, J = this.J, H = J[13 + d], C = this.aside || (this.aside = [new THREE.Quaternion(), new THREE.Quaternion()]), p0 = this.w5 || (this.w5 = V(0, 0, 0)), p = this.w4 || (this.w4 = V(0, 0, 0)), best = this.w9 || (this.w9 = V(0, 0, 0)), n = this.w6 || (this.w6 = V(0, 0, 0)), A = this.w7 || (this.w7 = V(0, 0, 0)), D = this.w8 || (this.w8 = V(0, 0, 0)), me = KITS[this.id] || KITS.pepper, L = G.balls && G.balls[me.fem ? 1 : 0]; p0.set(0, -1, 0).applyQuaternion(Q[18 + d]);
      const q0_ = this.qz || (this.qz = new THREE.Quaternion()), rate = 1 - Math.exp(-(this.dt || 0.016) * 15); if (!L || (this.less > 1 && !this.own)) return;
      let hung = this.mesh && this.mesh.skeleton && this.mesh.skeleton.hang, turn_ = this.qh || (this.qh = new THREE.Quaternion()); if (hung && !hung.ok) hung = null; if (hung) { this.tilt.matrixWorld.decompose(D, turn_, A); turn_.invert(); } /* where the loose cloth is hanging just now */ const O = this.near_ || (this.near_ = new Float32Array(L.length * 5)), bag = !!me.bag, tk = this.board ? 0 : this.a.tuck || 0, squash = 0.04 * tk; /* tucked down, the poles are clamped under the arms, and press the padding in */ let m = 0; for (const [b, x, y, z, r, pack, b2, w, sl] of L) { if (pack && !bag) continue; n.set(x - REST[b].x, y - REST[b].y, z - REST[b].z).applyQuaternion(Q[b]).add(J[b]); if (w > 0.02) n.multiplyScalar(1 - w).addScaledVector(p.set(x - REST[b2].x, y - REST[b2].y, z - REST[b2].z).applyQuaternion(Q[b2]).add(J[b2]), w); if (sl) { const h = hung, k = b * 3; if (h) n.addScaledVector(p.set(h.p[k], h.p[k + 1], h.p[k + 2]).applyQuaternion(turn_), sl * 1.1); else n.y -= sl; } n.sub(H); const l = n.length(); if (l - r > 1.06) continue; O[m] = n.x; O[m + 1] = n.y; O[m + 2] = n.z; O[m + 3] = l * l; O[m + 4] = r + 0.017 - (b < 3 || b > 8 ? squash : 0); m += 5; }
      const deep = (q) => { let w = 0; for (let i = 0; i < m; i += 5) { let s = q.x * O[i] + q.y * O[i + 1] + q.z * O[i + 2]; const g = s; s = s < 0.085 ? 0.085 : s > 1.02 ? 1.02 : s; const R = O[i + 4] + (s > 0.9 ? 0.024 : 0), k = O[i + 3] - 2 * s * g + s * s; if (k < R * R) { const e = R - Math.sqrt(k); if (e > w) w = e; } } return w; };
      const R_ = this.wr || (this.wr = V(0, 0, 0)); R_.set(d ? 1 : -1, 0, 0).applyQuaternion(Q[1]); R_.y = 0; R_.normalize(); /* its own side */
      const cost = (q) => { const w = deep(q); return (w > 0.002 ? 2 + w * 40 : 0) + Math.max(0, -0.1 - q.dot(R_)) * 7 * (1 - tk) + Math.max(0, q.dot(R_) - 0.6) * 5 + Math.acos(clamp(q.dot(p0), -1, 1)) + Math.max(0, q.y + 0.12) * (1.5 + 9 * tk) + Math.max(0, -q.z - 0.1) * 0.6; };
      const T = this.seek || (this.seek = [d * 2, d * 2]), look = !(T[d]++ % (this.own ? 4 : 8)); best.copy(p0); if (deep(p0) > 0.002) {
        let low = cost(p0); n.copy(p0).applyQuaternion(C[d]); const was = cost(n) - 0.05; if (was < low) { low = was; best.copy(n); }
        const round = () => { A.set(p0.y, p0.z, p0.x).cross(p0).normalize(); D.crossVectors(p0, A); for (let i = 0; i < 8; i++) { const a = [0.13, 0.26, 0.4, 0.57, 0.78, 1.05, 1.4, 1.8][i], c = Math.cos(a), e = Math.sin(a); if (a > low) break; for (let k = 0; k < 14; k++) { const t = (k + (i & 1) * 0.5) * 0.4488; p.copy(p0).multiplyScalar(c).addScaledVector(A, e * Math.cos(t)).addScaledVector(D, e * Math.sin(t)); const w = cost(p); if (w < low) { low = w; best.copy(p); } } } }, near = () => {
        for (let h = 0.07; h > 0.012; h *= 0.5) { n.copy(best); A.set(n.y, n.z, n.x).cross(n).normalize(); D.crossVectors(n, A); for (let k = 0; k < 6; k++) { p.copy(n).addScaledVector(A, h * Math.cos(k * 1.047)).addScaledVector(D, h * Math.sin(k * 1.047)).normalize(); const w = cost(p); if (w < low) { low = w; best.copy(p); } } } };
        if (look) round(); near(); if (low > 2 && !look) { round(); near(); }
      }
      tq.setFromUnitVectors(p0, best); let was = 1e9; tq2.copy(C[d]); const most = Math.min(1, (19 * (this.dt || 0.016)) / Math.max(1e-4, tq2.angleTo(tq))); for (const f0_ of [rate, 0.45, 0.7, 1]) { if (f0_ < rate) continue; const f = Math.min(f0_, most); /* no faster than an arm could do it */ q0_.copy(tq2).slerp(tq, f); p.copy(p0).applyQuaternion(q0_); const w = deep(p); if (w < was) { was = w; C[d].copy(q0_); } if (w < 0.002) break; } Q[18 + d].premultiply(C[d]); // it swings across, it does not jump
    }
    // from lying in the snow to standing: every bone travels from where it fell to where it belongs
    getUp(doll) { const M = this.bones.map((b) => b.matrixWorld.clone()), z = this.root.scale.x; this.up = { t: 0, lost: doll.lost > 0, p: M.map((m) => V(0, 0, 0).setFromMatrixPosition(m)), q: M.map((m) => new THREE.Quaternion().setFromRotationMatrix(tm.copy(m).scale(tv.setScalar(1 / z)))) }; }
    rising(dt) {
      const U = this.up, z = this.root.scale.x, O = U.o || (U.o = V(0, 0, 0)); U.t += dt / 0.75; if (U.t >= 1) { this.up = null; for (const b of this.bones) b.scale.setScalar(1); for (const [b, k] of BULK) this.bones[b].scale.setScalar(k); return; } O.copy(this.root.position);
      this.bones.forEach((b, i) => { // hips and legs lead, head and hands follow
        const gear = i > 15, k = smooth(0, 1, clamp(U.t * 1.25 - (i === 2 ? 0.2 : i > 8 && i < 15 ? 0.12 : 0), 0, 1)); tv.setFromMatrixPosition(b.matrixWorld); tq.setFromRotationMatrix(tm.copy(b.matrixWorld).scale(ta.setScalar(1 / z)));
        if (gear && U.lost) { b.position.copy(tv).sub(O).divideScalar(z); b.quaternion.copy(tq); b.scale.setScalar(Math.max(0.001, smooth(0.5, 0.95, U.t))); return; } // skis that were lost are back on by the time you are up
        const up = Math.sin(k * Math.PI) * 0.07 * (i < 3 ? 1 : 0); tv.lerpVectors(U.p[i], tv, k); tv.y += up; b.position.copy(tv).sub(O).divideScalar(z); b.quaternion.copy(U.q[i]).slerp(tq, k); });
      this.root.quaternion.identity(); this.tilt.position.set(0, 0, 0); this.tilt.quaternion.identity(); this.root.updateMatrixWorld(true);
    }
    // how tall this person is standing right now, feet to the top of the hat
    tall() { return this.bones[B.head].matrixWorld.elements[13] + 0.29 * this.root.scale.x - this.root.position.y; }
    // lay a ski or the board on the snow as it is drawn: tip and tail follow the ground under them, and the lowest edge just touches
    rest(s, b, w, z0, z1, pitch, sole = 0) { /* sole: how far the running base is below the joint that carries it */
      const a = this.a, snow = G.snowAt, k = 1 - a.air; if (!snow || a.sit > 0.01 || this.far > 70 || (s.air && Math.cos(s.flip || 0) < 0.8)) return; const J = this.J[b], Q = this.Q[b], r = this.root, t = this.tilt, C = this.cl || (this.cl = new Float64Array(5)), Z = 5, z = r.scale.x || 1; let sz = 0, sc = 0, szz = 0, szc = 0;
      for (let i = 0; i < Z; i++) { const l = lerp(z0, z1, i / (Z - 1)); let c = 9; for (const e of [-w, w]) { tv.set(e, sole, l).applyQuaternion(Q).add(J).applyQuaternion(t.quaternion).add(t.position).multiplyScalar(z).applyQuaternion(r.quaternion).add(r.position); c = Math.min(c, tv.y - snow(tv.x, -tv.z, tv.y)); } C[i] = c; sz += l; sc += c; szz += l * l; szc += l * c; }
      const L = this.lie || (this.lie = {}), raw = clamp((Z * szc - sz * sc) / (Z * szz - sz * sz), -0.95, 0.95), m = clamp(raw, -0.4, 0.4) * (s.air ? 0 : pitch), lowest = (g) => { let l = 9; for (let i = 0; i < Z; i++) l = Math.min(l, C[i] - g * lerp(z0, z1, i / (Z - 1))); return 0.007 - l; };
      L[b] = L[b] === undefined || Math.abs(L[b] - m) > 0.3 ? m : L[b] + (m - L[b]) * 0.6; let g = L[b] * k, up = lowest(g); if (up > 0.08 && !s.air) { /* landing on the tails: the snow brings the rest of the ski down */ g = lerp(g, raw, smooth(0.08, 0.24, up)); up = lowest(g); }
      if (g) Q.multiply(tq.setFromAxisAngle(tb.set(1, 0, 0), Math.asin(g))); if (up > 0) J.y += Math.min(up, 0.32); else if (!s.air) J.y += Math.max(up, -0.09) * k;
    }
    // hands thrown about: falling over, off balance in the air, or celebrating
    wild(hand, d, shoulder) {
      const a = this.a;
      if (a.wave > 0.01) hand.lerp(tv.set(d * 0.52, shoulder.y + 0.42 * Math.sin(this.t * 15 + d), shoulder.z + 0.42 * Math.cos(this.t * 15 + d) * d), a.wave * 0.9);
      if (a.flare > 0.01 && d > 0) hand.lerp(tv.set(0.4 + this.hello * Math.sin(this.t * 11) * 0.17, shoulder.y + 0.3 + this.hello * 0.1, shoulder.z - 0.22), a.flare);
      if (a.cheer > 0.01) hand.lerp(tv.set(d * (0.42 + 0.06 * Math.sin(this.t * 9 + d)), shoulder.y + 0.46 + 0.05 * Math.sin(this.t * 9), -0.06), a.cheer);
      if (a.fall > 0.01) hand.lerp(tv.set(d * (0.5 + 0.2 * Math.sin(this.t * 14 + d * 2)), shoulder.y + 0.3 * Math.cos(this.t * 12 + d), -0.1 + 0.3 * Math.sin(this.t * 11)), a.fall);
    }
    crouching(s, sp) {
      const a = this.a, jig = Math.sin(this.t * 17) * 0.012 * sp * (1 - a.air) + Math.sin(this.t * 1.9) * 0.008 * (1 - sp);
      return (1 - 0.86 * (a.ease || 0)) * lerp(lerp(0.15 + 0.06 * sp + a.tuck * 0.42 + a.brake * 0.05 + a.land * 0.34 + a.air * 0.12 + a.grab * 0.16 + jig, 0.74, a.duck || 0), 0.02, a.cheer);
    }

    // on a board: left foot in front, facing right, so a right turn is on the toes and a left turn on the heels
    standSideways(s, sp) {
      const a = this.a, E = a.ease || 0, gaze = a.gaze || 0, J = this.J, Q = this.Q, f0 = this.f, side = a.lean * f0 * (1 - a.air), H = Math.PI / 2, swing = Math.sin((this.fl || 0) * Math.PI * 2) * a.flap, bob = Math.cos((this.fl || 0) * Math.PI * 4) * a.flap, crouch = this.crouching(s, sp) + 0.045 * (1 - E * 0.6) + 0.1 * bob + 0.5 * a.bend, shuffle = swing * 1.6;
      Q[B.deck].setFromEuler(new THREE.Euler(a.air * (0.1 - clamp(s.vy || 0, -8, 5) * 0.026) + a.grab * [0.1, 0.12, 0.05, 0.5, -0.5][a.gk] + Math.cos((this.fl || 0) * Math.PI * 2) * a.flap * 0.1, swing * 0.46 + a.fall * 0.4 + a.grab * [0, 0.5, -0.25, 0, 0][a.gk], -side * 0.66 + a.grab * [0.12, -0.55, -0.3, 0, 0][a.gk], 'YXZ'));
      J[B.deck].set(0, 0.012 + Math.abs(side) * 0.05 + a.air * 0.1 + a.grab * [0.12, 0.2, 0.14, 0.12, 0.12][a.gk] - clamp(s.gap || 0, 0, 0.16) * (1 - a.air), 0); this.rest(s, B.deck, 0.126, -0.62, 0.62, 1 - a.flap);
      for (const d of [-1, 1]) {
        const f = d < 0 ? B.footL : B.footR;
        J[f].copy(ta.set(0, 0.036, d * 0.27).applyQuaternion(Q[B.deck]).add(J[B.deck]));
        Q[f].copy(Q[B.deck]).multiply(tq.setFromAxisAngle(tb.set(0, 1, 0), -H - d * 0.2));
      }
      // the back foot, out of its binding: planted beside the board, swept back, lifted forward again. it rests there between pushes
      let load = 0; if (a.out > 0.01) { const p = this.st, on = p > 0.16 && p < 0.58, q = clamp((p - 0.16) / 0.42, 0, 1), z = p <= 0.16 ? lerp(0.12, -0.12, smooth(0, 0.16, p)) : on ? lerp(-0.12, 0.6, q) : lerp(0.6, 0.12, smooth(0.58, 1, p)), y = p <= 0 || on ? 0 : p < 0.16 ? 0.05 * Math.sin((p / 0.16) * Math.PI) : 0.16 * Math.sin(smooth(0.58, 1, p) * Math.PI); load = on ? Math.sin(q * Math.PI) : 0; J[B.footR].lerp(ta.set(lerp(0.27, 0.02, a.tow), lerp(0.042 + y, 0.076, a.tow), lerp(0.14, z, a.step) * (1 - a.tow) + 0.02 * a.tow), a.out); Q[B.footR].slerp(tq.setFromEuler(new THREE.Euler(on ? -q * 0.5 : p > 0.58 ? -0.5 * (1 - smooth(0.58, 0.9, p)) : 0, -0.25, 0, 'YXZ')), a.out); }
      const fold = 0.24 + crouch * 0.8 + load * 0.22 + a.bend * 0.55 + a.tuck * 0.5 * (1 - a.duck) + a.duck * 0.62 + a.grab * [0.6, 0.0, 0.2, 0.5, 0.5][a.gk] - a.cheer * 0.3 - side * 0.42 - E * 0.17, open = 0.5 + E * 0.25 + a.tuck * 0.2 + a.cheer * 0.8 + a.out * 0.62 - swing * 0.35 - 0.08, wind = -a.turn * f0 * 0.3 * (1 - a.air) + a.air * clamp(s.spinV || 0, -7, 7) * -0.06;
      const A = Math.abs(side), bank = side * 0.68, into = smooth(0, 0.3, A), leg0 = 0.83 - crouch * 0.74, legO = side > 0 ? lerp(leg0, Math.max(leg0, 0.78), clamp(A * 1.4, 0, 1)) : lerp(leg0, Math.min(leg0, 0.67), clamp(A * 1.4, 0, 1)); // over the toes the body is long; on the heels it sits
      J[B.hips].set(lerp(0.02 - crouch * 0.3 * (1 - a.out * 0.6) + a.out * 0.03, legO * Math.sin(bank) + Math.min(0, side) * 0.1, into), lerp(1.0 - crouch * 0.74, 0.19 + legO * Math.cos(bank), into), 0.03 - sp * 0.02 - a.tuck * 0.04 - a.out * (0.13 + load * 0.05) + a.bend * 0.1);
      Q[B.hips].setFromEuler(new THREE.Euler(-fold * 0.6, -H + open * (0.5 - a.sw) + wind * 0.4, 0, 'YXZ'));
      Q[B.chest].setFromEuler(new THREE.Euler(-fold, -H + open * (1 - 2 * a.sw) + wind - a.look * 0.5, 0, 'YXZ'));
      J[B.chest].copy(ta.set(0, 0.14, 0).applyQuaternion(Q[B.hips]).add(J[B.hips]));
      J[B.head].copy(ta.set(0, NAPE, 0).applyQuaternion(Q[B.chest]).add(J[B.chest]));
      Q[B.head].setFromEuler(new THREE.Euler(-0.08 + a.tuck * 0.08, lerp(-0.16, -Math.PI + 0.16, a.sw) - a.turn * f0 * 0.3 + a.air * clamp(s.spinV || 0, -7, 7) * -0.1 - a.look * 1.9 - a.out * 0.1 - gaze * 0.8, side * -0.1, 'YXZ'));
      for (const d of [-1, 1]) {
        const th = d < 0 ? B.thighL : B.thighR, sh = d < 0 ? B.shinL : B.shinR, f = d < 0 ? B.footL : B.footR;
        J[th].copy(ta.set(d * 0.1, -0.03, 0).applyQuaternion(Q[B.hips]).add(J[B.hips]));
        const ank = V(0, 0.09, 0.015).applyQuaternion(Q[f]).add(J[f]), hint = V(1, 0.15 + side * 0.3, d * 0.34);
        bend(J[th], ank, THIGH, SHIN - 0.05, hint, J[sh]); Q[th].copy(aim(J[th], J[sh], hint, tq)); Q[sh].copy(aim(J[sh], ank, hint, tq));
      }
      for (const d of [-1, 1]) {
        const ar = d < 0 ? B.armL : B.armR, fo = d < 0 ? B.foreL : B.foreR, h = d < 0 ? B.handL : B.handR;
        J[ar].copy(ta.set(d * 0.188, 0.305, 0).applyQuaternion(Q[B.chest]).add(J[B.chest]));
        // the front hand points where you are going, the back hand trails for balance; both drop in for speed and lift in the air
        const up = a.air * 0.26 * (1 - a.grab) + Math.sin(this.t * 2.3 + d) * 0.03 + Math.abs(side) * 0.05, hand = J[h].copy(J[ar]).add(V(lerp(0.2, 0.26, a.tuck) + side * 0.1, lerp(-0.37, -0.36, a.tuck) + up, d * lerp(d < 0 ? 0.25 : 0.2, 0.1, a.tuck) + shuffle * 0.1)); if (E > 0.01) hand.lerp(ta.copy(J[ar]).add(tb.set(0.12, -0.5, d * 0.13)), E);
        if (a.grab > 0.01 && d === [1, -1, 1, -1, 1][a.gk]) { const [x, z] = [[0.15, 0.03], [-0.15, -0.02], [-0.15, 0.06], [0.03, -0.62], [0.03, 0.62]][a.gk]; hand.lerp(ta.set(x, 0.035, z).applyQuaternion(Q[B.deck]).add(J[B.deck]), a.grab); } else if (a.grab > 0.01) hand.lerp(ta.copy(J[ar]).add(tb.set(-0.1, 0.28, d * 0.45)), a.grab * 0.8); /* the other arm goes up and out for balance */ if (a.bend > 0.01) hand.lerp(ta.set(0.12 + (d > 0 ? 0.03 : 0.08), 0.17 + Math.sin(this.t * 13) * 0.02, d > 0 ? 0.3 : 0.2), a.bend * (d > 0 ? 0.95 : 0.6)); if (a.tow > 0.01 && d < 0) hand.lerp(ta.set(0.12, 1.2, -0.36), a.tow);
        this.wild(hand, d, J[ar]);
        bend(J[ar], hand, ARM, FORE, V(-0.45, -0.7, d * 0.55), J[fo]);
        Q[ar].copy(aim(J[ar], J[fo], fwd, tq)); Q[fo].copy(aim(J[fo], hand, fwd, tq)); Q[h].copy(Q[fo]);
      }
    }

    standForward(s, sp) {
      const a = this.a, E = a.ease || 0, gaze = a.gaze || 0, sway = Math.sin(this.t * 0.7) * 0.022 * E, J = this.J, Q = this.Q, look = s.eyes ? a.look : a.look * (1 - (a.sw || 0)); J[B.deck].set(0, 0, 0); Q[B.deck].identity();
      // numbers that shape the pose
      const p = this.po || 0, dp = a.dp, back2 = p < 0.2 ? lerp(0.4, 0, smooth(0, 0.2, p)) : p < 0.58 ? smooth(0.2, 0.58, p) : lerp(1, 0.4, smooth(0.58, 1, p)), crunch = dp * Math.sin(clamp((p - 0.12) / 0.56, 0, 1) * Math.PI), PL = this.pl, wp = PL ? smooth(0, 0.09, PL.t) * (1 - smooth(0.3, 0.46, PL.t)) * (1 - a.tuck * 0.75) : 0;
      const crouch = this.crouching(s, sp) * (1 - 0.35 * dp) + 0.16 * crunch * (1 - 0.6 * Math.min(1, Math.abs(a.lean))) + 0.05 * wp - 0.12 * a.tow;
      const f0 = this.f, eyes = s.eyes ? 1 : 0, back = eyes ? 0 : a.sw * (1 - Math.abs(a.look)) * a.side, skid = a.skid, bite = 0.3 + 0.55 * clamp((s.speed || 0) / 11, 0, 1), L = lerp(a.lean, skid * bite, Math.abs(skid)) * f0, side = L * (1 - a.air) * 1.0; // hips drop to the inside of the turn
      const school = s.learner ? a.brake : 0, stance = 0.128 + 0.03 * a.air + 0.07 * school;
      const A = Math.abs(side), sg = side < 0 ? -1 : 1, bank = side * 0.72, into = smooth(0, 0.3, A), leg0 = 0.84 - crouch * 0.72, legO = lerp(leg0, Math.max(leg0, 0.79), clamp(A * 1.3, 0, 1) * (1 - 0.6 * a.land)); // in a turn the outside leg is long, the inside one folds, and the hips drop in
      const hipY = lerp(1.0 - crouch * 0.72, 0.16 + legO * Math.cos(bank) - 0.03 * A, into);
      const hipX = lerp(0, sg * (0.1 - stance + 0.09 * Math.sin(A * 0.78) + legO * Math.sin(Math.abs(bank))), into) + sway, hipZ = 0.085 + Math.min(crouch, 0.24) * 0.56 + Math.max(0, crouch - 0.2) * 0.12 + 0.07 * crunch + 0.13 * a.tow;

      // skis: edged over in a turn, tips together when braking
      for (const d of [-1, 1]) {
        const f = d < 0 ? B.footL : B.footR, wedge = school * 0.34 * f0, edge = -side * 0.78 + d * school * -0.25;
        const inside = d * side > 0 ? Math.abs(side) : 0;
        J[f].set(d * stance, 0.04 + inside * 0.05 + a.air * 0.1 + a.grab * [0.1, 0.12, 0.13, 0.16, 0.12][a.gk], -inside * 0.09 + d * 0.02 * a.turn + a.grab * [0, 0, 0.12, -0.2, 0.16][a.gk]);
        // with the legs reaching for the ground when the snow drops away
        J[f].y -= clamp(s.gap || 0, 0, 0.16) * (1 - a.air);
        Q[f].setFromEuler(new THREE.Euler(a.air * (0.1 - clamp(s.vy || 0, -8, 5) * 0.022), d * wedge + a.fall * d * 0.5, edge, 'YXZ'));
        if (a.grab > 0.01) { const K = a.gk; Q[f].multiply(tq.setFromEuler(new THREE.Euler(a.grab * [0.05, 0.12, -0.35, 0.55, -0.5][K], a.grab * [d * 0.1, d < 0 ? -0.3 : 0.26, d * -0.12, d * 0.05, d * 0.1][K], 0, 'YXZ'))); } // skis crossed for a mute, tips up for a truck driver, tails up for a japan
        this.rest(s, f, 0.045, -0.72, 0.66, 1, -0.04);
      }
      J[B.hips].set(hipX, hipY, hipZ);
      const fold = (0.53 + 0.55 * crunch - 0.3 * a.tow + crouch * 0.72 + a.tuck * 0.36 * (1 - a.duck) + a.duck * 0.42 + A * 0.1 + a.grab * [0.42, 0.5, 0.2, 0.5, 0.15][a.gk] - a.cheer * 0.5 + sp * 0.04) - E * (s.bare ? 0.44 : 0.34); // bend at the waist
      const twist = this.skew, faceDown = side * 0.34 * (1 - a.air) * (1 - Math.abs(skid)) + a.air * clamp(s.spinV || 0, -6, 6) * -0.05 + twist * 0.52; // shoulders stay facing down the hill while the legs turn underneath
      Q[B.hips].setFromEuler(new THREE.Euler(-fold * 0.62, faceDown * 0.5 - back * 0.3, -side * 0.4, 'YXZ'));
      Q[B.chest].setFromEuler(new THREE.Euler(-fold * (1 - Math.abs(look) * 0.3), faceDown - look * 0.62 - back * 0.75 - gaze * 0.2, -side * 0.24, 'YXZ'));
      J[B.chest].copy(ta.set(0, 0.14, 0).applyQuaternion(Q[B.hips]).add(J[B.hips]));
      J[B.head].copy(ta.set(0, NAPE, 0).applyQuaternion(Q[B.chest]).add(J[B.chest]));
      Q[B.head].setFromEuler(new THREE.Euler(-fold * 0.12 + a.tuck * 0.08 + a.air * 0.12, twist * 0.94 + (faceDown - twist * 0.52) * 0.3 - a.turn * f0 * 0.3 * (1 - Math.abs(skid)) - look * 1.75 - back * 1.85 - gaze * 0.8, side * -0.08, 'YXZ'));

      // legs
      for (const d of [-1, 1]) {
        const th = d < 0 ? B.thighL : B.thighR, sh = d < 0 ? B.shinL : B.shinR, f = d < 0 ? B.footL : B.footR;
        J[th].copy(ta.set(d * 0.1, -0.03, 0).applyQuaternion(Q[B.hips]).add(J[B.hips]));
        const ank = V(0, 0.09, 0.015).applyQuaternion(Q[f]).add(J[f]);
        const hint = V(d * 0.06 + side * 0.5 - d * school * 0.35, 0.1, -1);
        bend(J[th], ank, THIGH, SHIN - 0.05, hint, J[sh]);
        Q[th].copy(aim(J[th], J[sh], hint, tq)); Q[sh].copy(aim(J[sh], ank, hint, tq));
      }

      // arms: the hands keep their place in front of the chest, whichever way it is turned
      const HQ = (this.hq || (this.hq = new THREE.Quaternion())).setFromEuler(new THREE.Euler(0, faceDown - look * 0.4 - back * 0.4, -side * 0.3, 'YXZ')), SM = (this.sm || (this.sm = V(0, 0, 0))).set(0, 0.305, 0).applyQuaternion(Q[B.chest]).add(J[B.chest]);
      for (const d of [-1, 1]) {
        const ar = d < 0 ? B.armL : B.armR, fo = d < 0 ? B.foreL : B.foreR, h = d < 0 ? B.handL : B.handR;
        J[ar].copy(ta.set(d * 0.188, 0.305, 0).applyQuaternion(Q[B.chest]).add(J[B.chest]));
        const inside = clamp(d * side, 0, 1), outside = clamp(-d * side, 0, 1);
        const beat = Math.sin(this.t * 5.2) * a.pole;
        // hands in front and apart; together in the tuck; wide in the air; up at the finish
        const hx = d * lerp(lerp(0.4, 0.13, a.tuck), 0.62, a.air * (1 - a.grab)) + side * 0.22, hy = lerp(-0.2, 0.0, a.tuck) + a.air * 0.22 * (1 - a.grab) + inside * -0.08 + outside * 0.12 + beat * 0.12;
        const hz = -0.34 - a.tuck * 0.16 + a.air * 0.2 - beat * 0.28 - (s.eyes ? 0.42 : 0);
        const airy = a.air * (1 - a.grab), hand = J[h]; if (s.eyes) hand.copy(J[ar]).add(V(hx - d * (0.12 - 0.1 * a.tuck), hy + 0.12 - 0.27 * a.tuck, hz - 0.02 * a.tuck)); else hand.set(d * (lerp(0.405, 0.14, a.tuck) + airy * 0.06), lerp(-0.30 + inside * 0.05, -0.02, a.tuck) + airy * 0.1 + beat * 0.12 + 0.012 * Math.sin(this.t * 7 + d) * sp, lerp(-0.37, -0.4, a.tuck) + airy * 0.04 - outside * 0.04 - beat * 0.28).applyQuaternion(HQ).add(SM);
        if (a.grab > 0.01) { /* where the glove goes, on which ski */ const K = a.gk, on = K === 3 || d === [1, -1, 1, 0, 1][K]; if (on) { const T = [[0.06, 0.05, 0.05], [0.07, 0.05, -0.24], [-0.05, 0.05, 0.2], [d * 0.03, 0.09, -0.62], [0.04, 0.05, 0.42]][K]; hand.lerp(ta.set(...T).applyQuaternion(Q[K === 3 && d < 0 ? B.footL : B.footR]).add(J[K === 3 && d < 0 ? B.footL : B.footR]), a.grab); } else hand.lerp(ta.copy(J[ar]).add(tb.set(d * 0.42, 0.24, 0.02)), a.grab * 0.8); }
        if (E > 0.01) { if (s.bare) hand.lerp(ta.copy(J[ar]).add(tb.set(d * 0.09, -0.54, -0.07)), E); else { const w = this.lean1 === undefined ? (this.lean1 = Math.random()) : this.lean1, x = d * (0.3 + w * 0.1), z = -0.3 - ((w * 7) % 1) * 0.12; ta.set(x + sway, 0.985, z); hand.lerp(ta, E); } }
        // a pole reaching for the snow: where its tip should be, where the hand should be, and the two exactly a pole's length apart
        let tipW = 0; if (E > 0.01 && !s.bare) { tipW = E; tipQ.set(d * (0.36 + this.lean1 * 0.12), 0, -0.36 - this.lean1 * 0.14); } if (dp > 0.01) { /* both poles at once: the hands go where a skier's hands go (up in front, down past the hips, out behind), and the pole reaches the snow from there */
          const k = p < 0.2 ? 0 : p < 0.58 ? smooth(0.2, 0.58, p) : 1 - smooth(0.58, 0.98, p), back3 = p >= 0.58, hy2 = back3 ? lerp(0.95, 0.64, Math.sqrt(k)) : lerp(0.97, 0.64, Math.sin(k * Math.PI * 0.5)), hz2 = lerp(-0.46, 0.3, k), lift = p < 0.16 ? 0.08 * (1 - p / 0.16) : back3 ? 0.16 * Math.sin(smooth(0.58, 0.9, p) * Math.PI) + 0.08 * smooth(0.8, 1, p) : 0;
          grip.set(d * lerp(0.27, 0.35, k), hy2, hz2); tip.set(d * 0.34, lift, hz2 + Math.sqrt(Math.max(0.01, 1 - (hy2 - lift) ** 2))); if (A > 0.06) { /* leaning into a turn: the hands stay beside a body that has gone over with the skis, the outside arm does the work, and each pole goes down on its own side */
            const m = smooth(0.06, 0.34, A), o = d * side < 0 ? 1 : 0, w = o ? k : k * 0.45; ta.set(d * 0.41, lerp(-0.27, o ? -0.47 : -0.36, w) - (o ? 0 : 0.03), lerp(-0.43, o ? 0.1 : -0.12, w)).applyQuaternion(HQ).add(SM); const x = o ? Math.max(d * ta.x + 0.06, 0.32) * d : ta.x + d * 0.12, y = Math.max(0.04, ta.y - lift), dx = x - ta.x;
            tb.set(x, lift, ta.z + Math.sqrt(Math.max(0.02, 1 - y * y - dx * dx))); grip.lerp(ta, m); tip.lerp(tb, m); }
          hand.lerp(grip, dp); tipW = dp; tipQ.copy(tip); }
        if (wp > 0.01 && PL.d === d) { const t = PL.t, on = t > 0.11 && t < 0.3, hz2 = lerp(-0.52, -0.2, smooth(0.11, 0.34, t)), hx2 = hipX * 0.8 + d * 0.36; tip.set(hipX * 0.5 + d * 0.52, on ? 0 : t <= 0.11 ? 0.16 * (1 - t / 0.11) : 0.3 * smooth(0.3, 0.46, t), on ? lerp(-0.62, 0.3, (t - 0.11) / 0.19) : t <= 0.11 ? lerp(-0.2, -0.62, t / 0.11) : 0.3 + smooth(0.3, 0.46, t) * 0.4); grip.set(hx2, 0, hz2); grip.y = tip.y + Math.sqrt(Math.max(0.2, 1 - (hz2 - tip.z) ** 2 - (hx2 - tip.x) ** 2)); hand.lerp(grip, wp); tipQ.copy(tip); tipW = Math.max(tipW, wp); }
        if (a.tow > 0.01) hand.lerp(d > 0 ? ta.set(0.05, 1.2, -0.4) : ta.set(-0.3, 0.98, -0.12), a.tow);
        this.wild(hand, d, J[ar]);
        const hint = V(d * lerp(0.16 + a.tuck * 1.1 + airy * 0.5, 0.5, dp), lerp(-1, -0.3, dp), lerp(0.42 - a.tuck * 0.3, 0.85, dp)).applyQuaternion(HQ); /* poling, the elbows stay behind the hands */
        bend(J[ar], hand, ARM, FORE, hint, J[fo]);
        Q[ar].copy(aim(J[ar], J[fo], fwd, tq)); Q[fo].copy(aim(J[fo], hand, fwd, tq));
        // poles trail behind; tucked under the arms at speed
        const trail = lerp(0.82 + sp * 0.3, 1.5, a.tuck) - beat * 0.7 - a.cheer * 1.0 + a.air * 0.12;
        Q[h].setFromEuler(new THREE.Euler(-trail, 0, d * ((0.13 + 0.12 * airy) * (1 - a.tuck * 0.9) + 0.15 * a.tuck), 'YXZ')); if (!s.eyes) Q[h].premultiply(HQ); if (tipW > 0.01) { ta.subVectors(tipQ, hand).normalize(); Q[h].slerp(tq.setFromUnitVectors(down, ta), tipW); } if (a.tow > 0.01) Q[h].slerp(tq.setFromEuler(new THREE.Euler(d > 0 ? -1.15 : -0.95, 0, d * (d > 0 ? 0.5 : 0.12), 'YXZ')), a.tow);
      }
    }
    // on a chairlift: back against the seat, thighs along it, legs hanging, hands on the bar
    // in a wingsuit: flat out, arms and legs apart, chin up, with cloth between them
    spread(s, k) {
      const J = this.J, Q = this.Q, SJ = this.sj || (this.sj = J.map(() => V(0, 0, 0))), SQ = this.sq || (this.sq = Q.map(() => new THREE.Quaternion())), t = this.t, E = this.eu || (this.eu = new THREE.Euler()), e = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ')), L = clamp(this.a.lean, -1, 1), fl = Math.sin(t * 21) * 0.008; SJ[B.hips].set(0, 0.9, 0.02); e(SQ[B.hips], 0.02, 0, 0); e(SQ[B.chest], 0.12, 0, -L * 0.12); SJ[B.chest].copy(ta.set(0, 0.14, 0).applyQuaternion(SQ[B.hips]).add(SJ[B.hips])); SJ[B.head].copy(ta.set(0, NAPE, 0).applyQuaternion(SQ[B.chest]).add(SJ[B.chest])); e(SQ[B.head], 0.85, -this.a.look * 0.8 - L * 0.2, 0); SJ[B.deck].set(0, 0.0, 0.08); e(SQ[B.deck], -1.25, this.board ? 1.57 : 0, 0);
      for (const d of [-1, 1]) {
        const th = d < 0 ? B.thighL : B.thighR, sh = d < 0 ? B.shinL : B.shinR, f = d < 0 ? B.footL : B.footR; SJ[f].set(d * (this.board ? 0.2 : 0.27), 0.05 + fl, 0.07); e(SQ[f], -1.25, -d * 0.12, 0); SJ[th].copy(ta.set(d * 0.1, -0.03, 0).applyQuaternion(SQ[B.hips]).add(SJ[B.hips])); const ank = V(0, 0.09, 0.015).applyQuaternion(SQ[f]).add(SJ[f]), hint = V(d * 0.2, 0.1, -1); bend(SJ[th], ank, THIGH, SHIN - 0.05, hint, SJ[sh]); SQ[th].copy(aim(SJ[th], SJ[sh], hint, tq)); SQ[sh].copy(aim(SJ[sh], ank, hint, tq));
        const ar = d < 0 ? B.armL : B.armR, fo = d < 0 ? B.foreL : B.foreR, h = d < 0 ? B.handL : B.handR; SJ[ar].copy(ta.set(d * 0.188, 0.305, 0).applyQuaternion(SQ[B.chest]).add(SJ[B.chest])); SJ[h].set(d * 0.67, 1.14 + fl * d - d * L * 0.09, 0.05); const el = V(d * 0.2, 0.2, 1); bend(SJ[ar], SJ[h], ARM, FORE, el, SJ[fo]); SQ[ar].copy(aim(SJ[ar], SJ[fo], fwd, tq)); SQ[fo].copy(aim(SJ[fo], SJ[h], fwd, tq)); e(SQ[h], -1.3, 0, d * 0.6);
      }
      for (let i = 0; i < 16; i++) { J[i].lerp(SJ[i], k); Q[i].slerp(SQ[i], k); }
      if (!this.web) { const K = KITS[this.id] || {}, a = new THREE.Color('#e2243b'), b = new THREE.Color('#17181c'), p = [], n = [], c = [], tri = (x, y, z, q) => { for (const v of [x, y, z]) { p.push(...v); n.push(0, 0, 1); c.push(q.r, q.g, q.b); } }; for (const d of [-1, 1]) { const S = [d * 0.16, 1.44, 0.05], H = [d * 0.7, 1.15, 0.06], M = [d * 0.42, 1.12, 0.15], A = [d * 0.17, 0.62, 0.05], F = [d * 0.36, 0.78, 0.08], C = [d * 0.12, 1.02, 0.08]; tri(S, H, M, a); tri(H, F, M, b); tri(F, A, M, a); tri(A, C, M, a); tri(C, S, M, a); } const T = [0, 0.86, 0.06], O = [0, 0.4, 0.15], l = [-0.26, 0.13, 0.07], r = [0.26, 0.13, 0.07], hl = [-0.14, 0.6, 0.05], hr = [0.14, 0.6, 0.05]; tri(T, hl, O, a); tri(hl, l, O, a); tri(l, r, O, b); tri(r, hr, O, a); tri(hr, T, O, a); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); this.web = new THREE.Mesh(g, this.webMat || (Skier.cloth = Skier.cloth || G.dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }), { key: 'web', fLight: '' }))); this.web.castShadow = true; this.tilt.add(this.web); void K; }
    }
    // on a sledge: sitting back, feet up on the front of the runners, hands on the side rails. a foot goes out into every turn, and both go down to stop
    luged(s, k) {
      const a = this.a, J = this.J, Q = this.Q, SJ = this.sj || (this.sj = J.map(() => V(0, 0, 0))), SQ = this.sq || (this.sq = Q.map(() => new THREE.Quaternion())), t = this.t, E = this.eu || (this.eu = new THREE.Euler()), e = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ')), eyes = s.eyes ? 1 : 0, L = clamp(a.lean, -1, 1), br = a.brake, tk = a.tuck, up = a.air, bump = Math.sin(t * 23) * 0.006 * clamp(s.speed / 14, 0, 1) * (1 - up), row = a.dp * Math.sin((this.po || 0) * Math.PI * 2);
      SJ[B.hips].set(L * 0.05, 0.36 + bump + up * 0.03, 0.17 - tk * 0.05); e(SQ[B.hips], 0.42 + tk * 0.42 - br * 0.3, 0, -L * 0.2); e(SQ[B.chest], 0.14 + tk * 0.4 - br * 0.12 - row * 0.3, -a.look * 0.35, -L * 0.36); SJ[B.chest].copy(ta.set(0, 0.14, 0).applyQuaternion(SQ[B.hips]).add(SJ[B.hips])); SJ[B.head].copy(ta.set(0, NAPE, 0).applyQuaternion(SQ[B.chest]).add(SJ[B.chest])); e(SQ[B.head], -0.1 - tk * 0.34, -a.look * 1.7 + (1 - eyes) * L * -0.12, -L * 0.1);
      SJ[B.deck].set(0, bump * 0.4, 0); e(SQ[B.deck], 0, 0, 0);
      for (const d of [-1, 1]) {
        const th = d < 0 ? B.thighL : B.thighR, sh = d < 0 ? B.shinL : B.shinR, f = d < 0 ? B.footL : B.footR, out = Math.max(br, clamp((d * L - 0.22) * 2, 0, 1) * (1 - up)); /* how far this foot is down in the snow */ SJ[f].set(d * (0.17 + out * 0.17 + up * 0.09), lerp(0.27, 0.015, out) + up * 0.07 + bump, -0.6 + out * 0.04 - tk * 0.05); e(SQ[f], lerp(0.95, 0.62, out), -d * (0.08 + out * 0.2), 0);
        SJ[th].copy(ta.set(d * 0.1, -0.03, 0).applyQuaternion(SQ[B.hips]).add(SJ[B.hips])); const ank = V(0, 0.09, 0.015).applyQuaternion(SQ[f]).add(SJ[f]), hint = V(d * 0.28, 1, -0.2); bend(SJ[th], ank, THIGH, SHIN - 0.05, hint, SJ[sh]); SQ[th].copy(aim(SJ[th], SJ[sh], hint, tq)); SQ[sh].copy(aim(SJ[sh], ank, V(0, 0.6, -1), tq));
        const ar = d < 0 ? B.armL : B.armR, fo = d < 0 ? B.foreL : B.foreR, h = d < 0 ? B.handL : B.handR, w = up * (0.5 + 0.5 * Math.sin(t * 5 + d)); SJ[ar].copy(ta.set(d * 0.188, 0.305, 0).applyQuaternion(SQ[B.chest]).add(SJ[B.chest])); SJ[h].set(d * (0.27 + w * 0.32 + a.dp * 0.1), lerp(0.3, 0.16, a.dp) + w * 0.5 + bump, 0.02 + row * 0.26 - w * 0.1); if (a.flare > 0.01 && d > 0) SJ[h].lerp(V(0.36, 1.32, -0.2), a.flare); const el = V(d * 0.8, 0.1, 0.8); bend(SJ[ar], SJ[h], ARM, FORE, el, SJ[fo]); SQ[ar].copy(aim(SJ[ar], SJ[fo], fwd, tq)); SQ[fo].copy(aim(SJ[fo], SJ[h], fwd, tq)); e(SQ[h], 0.2, 0, d * 0.25);
      }
      for (let i = 0; i < 16; i++) { J[i].lerp(SJ[i], k); Q[i].slerp(SQ[i], k); }
    }
    seat(s, k) {
      if (s.luge) return this.luged(s, k);
      const a = this.a; a.bar = s.bar === undefined ? 1 : s.bar; const J = this.J, Q = this.Q, SJ = this.sj || (this.sj = J.map(() => V(0, 0, 0))), SQ = this.sq || (this.sq = Q.map(() => new THREE.Quaternion())), t = this.t, E = this.eu || (this.eu = new THREE.Euler()), e = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ')), sway = Math.sin(t * 1.3) * 0.05, idle = (Math.sin(t * 0.37) + Math.sin(t * 0.23 + 2)) * 0.32, look = a.look, eyes = s.eyes ? 1 : 0;
      SJ[B.hips].set(0, 0.655, 0.03); e(SQ[B.hips], 0.2, 0, 0); e(SQ[B.chest], 0.1 - 0.06 * eyes, -look * 0.35 - idle * 0.12, 0); SJ[B.chest].copy(ta.set(0, 0.14, 0).applyQuaternion(SQ[B.hips]).add(SJ[B.hips])); SJ[B.head].copy(ta.set(0, NAPE, 0).applyQuaternion(SQ[B.chest]).add(SJ[B.chest])); e(SQ[B.head], -0.02, -look * 1.9 - idle * (1 - eyes) * (1 - Math.min(1, Math.abs(look))), 0);
      SJ[B.deck].set(0, 0, 0); SQ[B.deck].identity(); if (s.lap) { /* the sledge stands on its tail against your shins */ SJ[B.deck].set(0, 0.62, -0.58); e(SQ[B.deck], -1.42, 0, 0); } if (this.board) { // hanging from the front foot, with the back foot resting on it
        e(SQ[B.deck], 0.05, 1.12 + sway, 0.1 + sway * 0.5); SJ[B.deck].copy(ta.set(0, 0.076, -0.27).applyQuaternion(SQ[B.deck])).multiplyScalar(-1).add(tb.set(-0.13, 0.155, -0.44)); }
      for (const d of [-1, 1]) {
        const th = d < 0 ? B.thighL : B.thighR, sh = d < 0 ? B.shinL : B.shinR, f = d < 0 ? B.footL : B.footR;
        if (this.board) { SJ[f].copy(ta.set(d < 0 ? 0 : 0.02, 0.076, d < 0 ? -0.27 : 0.0).applyQuaternion(SQ[B.deck]).add(SJ[B.deck])); SQ[f].copy(SQ[B.deck]).multiply(tq.setFromAxisAngle(tb.set(0, 1, 0), -Math.PI / 2 - d * 0.15)); }
        else { SJ[f].set(d * 0.135, 0.11 + 0.012 * Math.sin(t * 1.1 + d), -0.47 + 0.02 * Math.sin(t * 1.3 + d * 0.8)); e(SQ[f], 0.1 + 0.05 * Math.sin(t * 1.3 + d * 0.8), -d * 0.05, 0); }
        SJ[th].copy(ta.set(d * 0.1, -0.03, 0).applyQuaternion(SQ[B.hips]).add(SJ[B.hips])); const ank = V(0, 0.09, 0.015).applyQuaternion(SQ[f]).add(SJ[f]), hint = V(d * 0.1, 0.9, -0.6); bend(SJ[th], ank, THIGH, SHIN - 0.05, hint, SJ[sh]); SQ[th].copy(aim(SJ[th], SJ[sh], hint, tq)); SQ[sh].copy(aim(SJ[sh], ank, V(0, 0.2, -1), tq));
        const ar = d < 0 ? B.armL : B.armR, fo = d < 0 ? B.foreL : B.foreR, h = d < 0 ? B.handL : B.handR; SJ[ar].copy(ta.set(d * 0.188, 0.305, 0).applyQuaternion(SQ[B.chest]).add(SJ[B.chest])); SJ[h].set(d * lerp(0.17, 0.25, a.bar), lerp(0.8, 0.945, a.bar), lerp(-0.2, -0.33, a.bar)); const el = V(d * 0.4, -1, 0.35); bend(SJ[ar], SJ[h], ARM, FORE, el, SJ[fo]); SQ[ar].copy(aim(SJ[ar], SJ[fo], fwd, tq)); SQ[fo].copy(aim(SJ[fo], SJ[h], fwd, tq)); e(SQ[h], 0.06 + sway, 0, d * 0.05); // poles hang straight down from the wrists
      }
      for (let i = 0; i < 16; i++) { J[i].lerp(SJ[i], k); Q[i].slerp(SQ[i], k); }
    }
    // where a ski sits on the snow, in page coordinates (for tracks and spray)
    ski(d, z, out) { if (this.luge) return out.set(d * 0.2, 0, z * 0.6).applyMatrix4(this.bones[B.deck].matrixWorld); return this.board ? out.set(d * 0.07, 0, z).applyMatrix4(this.bones[B.deck].matrixWorld) : out.set(0, -0.04, z).applyMatrix4(this.bones[d < 0 ? B.footL : B.footR].matrixWorld); }
    headPos(out) { return out.setFromMatrixPosition(this.bones[B.head].matrixWorld); }
  }

  G.KITS = KITS; G.Skier = Skier; G.aim = aim;
})(window);
