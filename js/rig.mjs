// A skeleton for a goblin that came without one. Joints are placed by hand below; each point of the surface is
// then shared between nearby bones when the model loads. Arms are posed by saying where the hand goes: the elbow
// follows. Everything is in centimetres on the untouched model, for the +x arm; the other side is a mirror image.
import * as THREE from 'three';
const V = (...a) => new THREE.Vector3(...a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// fingers: thumb first; base, middle joint, tip. arm: how thick the upper arm and forearm are. clear: beyond this, all is arm.
// neck: [chin height, how far forward the chin is, how steeply the line between head and body climbs towards the nape].
// low, top: [height, slope] of the ears' lower and upper edges, from the ear joint outwards; hair above `top` stays with the head.
export const JOINTS = {
  snag: { waist: [0, 76, -2], neck: [100, 28, .28], ear: [13, 119, 11], earTip: [28, 126, 10], low: [109, .1], top: [124, .45], shoulder: [15.5, 97, 0], elbow: [30, 84, -8], wrist: [51, 72, -7], arm: [6.5, 9], clear: 25,
    fingers: [[[57, 76, -4], [59.3, 78.6, -.5], [61.6, 80.6, 3.6]], [[62, 70.6, -5], [66.4, 70.8, -2.8], [71, 70, 1]], [[61, 66.8, -5.6], [65.6, 64.2, -4], [70.4, 61, -.5]], [[58.6, 64, -6], [61.6, 60.2, -5], [64.9, 54.2, -1.5]], [[55, 62.6, -6], [55.2, 58.6, -5], [55.4, 52.7, -1.5]]] },
  pip: { waist: [0, 60, -2], neck: [88.5, 13, .3], ear: [11, 99, -2], earTip: [22, 106, -7], low: [92.5, .2], top: [105, .4], shoulder: [17, 79, -4], elbow: [26, 71, -3.5], wrist: [39, 60.5, 1], arm: [8, 6.5], clear: 22,
    fingers: [[[42.5, 62.5, 5], [45, 62.7, 8], [46.8, 65, 10.5]], [[47, 58.3, 5], [50.5, 57.3, 8.5], [53.8, 56.2, 12]], [[46.5, 55, 5.5], [49.3, 53, 9], [52.5, 51, 12.5]], [[44.5, 52.8, 6], [46.7, 50.5, 10], [48.8, 47.7, 14]], [[41.5, 52.2, 6], [42.4, 49.5, 9], [43.3, 46.3, 12.3]]] },
  skarn: { waist: [0, 74, -2], neck: [99, 25, .4], ear: [12.5, 117, 8], earTip: [28, 125, 3], low: [109, .2], top: [125, .35], shoulder: [17, 98, -7], elbow: [32, 81, -12], wrist: [47.5, 68, -9.5], arm: [6.5, 8], clear: 26,
    fingers: [[[54, 69, -4], [56.8, 68.8, .8], [59.5, 68.3, 6]], [[58, 61, -7.5], [62, 58.3, -5], [65.9, 53, 1]], [[55.8, 57.5, -8], [59.5, 53.3, -5.5], [61.1, 46.3, 0]], [[52.6, 55.5, -8.5], [54, 51.5, -6.5], [54, 44.2, -.5]], [[48.7, 55.5, -9.5], [48.2, 51.5, -7], [46.3, 45.5, -1]]] },
  hexa: { waist: [0, 74, -2], neck: [98, 22, .35], ear: [17, 117, 4], earTip: [32, 123, -3], low: [108.5, .12], top: [122, .4], shoulder: [19, 93, -3], elbow: [33, 76.5, -5], wrist: [46.5, 66, 2.5], arm: [5, 7], clear: 31,
    fingers: [[[53.5, 67, 8], [55.6, 67.3, 11], [58.2, 68.6, 15]], [[56.5, 60, 5], [61.5, 58.8, 8.5], [66.7, 55.8, 12.5]], [[55.5, 56.5, 5.5], [60, 53, 9], [63.7, 48.3, 13.3]], [[53, 55, 6], [54.8, 51.5, 9.5], [57, 44.5, 14]], [[48.5, 55, 6], [48, 51, 9], [48.3, 45, 13]]] },
  gorx: { waist: [0, 92, -4], neck: [140.5, 17, .55], ear: [11, 154, 1], earTip: [25, 158, -9], low: [146.5, .3], top: [170, 0], shoulder: [37, 126, -10], elbow: [56, 104, -10], wrist: [65, 82, 11], arm: [15, 17], clear: 42,
    fingers: [[[72.5, 81.5, 23], [76.5, 80.8, 30], [80.5, 80, 40]], [[76, 69.5, 22], [79.3, 66.5, 30], [81.6, 61.5, 41]], [[71.5, 66, 20], [73.3, 61.5, 26], [73, 54.3, 32.3]], [[65.5, 66, 20], [64.5, 61.5, 26], [63.3, 54.3, 31.3]], [[60.5, 67.5, 18], [58, 65, 24], [55.3, 61.5, 30]]] },
};
// hand: where the wrist goes. out: which way the elbow points. point: where the fingers aim. palm: which way the palm faces.
// curl: each finger from the thumb, 0 straight to 1 closed. Written for Quill's arms and resized for everybody else's.
const A = (hand, out, point, palm, curl) => [...hand, ...out, ...point, ...palm, ...curl];
const FOLD = A([13, 90, 27], [1, -.5, -.3], [-.85, -.12, .5], [0, -1, -.1], [.2, .3, .3, .35, .4]), FLAT = A([19, 90, 26], [1, -.4, -.4], [-.3, -.1, 1], [0, -1, 0], [0, .12, .12, .15, .2]);
export const ARMS = {
  rest: [FOLD, FLAT], open: [A([27, 95, 25], [.8, -1, -.4], [.65, .5, .6], [-.2, .75, .65], [0, .15, .2, .25, .3])],
  steeple: [A([11, 85, 25], [1, -.4, 0], [-.42, .8, .42], [-1, -.3, 0], [.1, .12, .12, .14, .16])], fists: [A([20, 92, 27], [1, -.3, -.3], [-.35, -.15, 1], [-.5, -.85, 0], [.9, 1, 1, 1, 1])],
  wring: [A([9, 90, 26], [1, -.6, 0], [-.85, .35, .25], [-.35, -.35, -.9], [.4, .55, .6, .6, .6]), A([11, 87, 22], [1, -.6, 0], [-.85, .3, .35], [-.2, -.2, -1], [.3, .5, .55, .6, .6])],
  fright: [A([22, 100, 23], [.8, -1, 0], [.12, 1, .12], [-.15, -.1, 1], [0, .05, .1, .12, .16])], point: [A([25, 102, 25], [.7, -1, -.2], [.86, .14, .5], [-.3, -.75, .6], [.75, 0, .95, 1, 1])],
  raise: [A([28, 121, 12], [1, -.5, 0], [.12, 1, .06], [-.1, 0, 1], [.05, .06, .06, .1, .14])], droop: [A([16, 88, 24], [1, -.5, -.4], [-.5, -.3, .8], [0, -1, 0], [.3, .45, .5, .5, .55])],
};
// What each feeling does below the face. ears: [up or down, forward or back, tip up or down] in radians; lean: forward; lift: shoulders, in cm.
export const BODY = {
  calm: { ears: [0, 0, 0], lean: 0, lift: 0, arms: 'rest' }, warm: { ears: [.1, .08, .06], lean: .04, lift: 0, arms: 'open' }, smug: { ears: [.06, -.12, .1], lean: -.05, lift: .3, arms: 'steeple' },
  cross: { ears: [-.32, -.5, -.12], lean: .12, lift: 1.6, arms: 'fists' }, wary: { ears: [.1, .3, .05], lean: .02, lift: 1, arms: 'steeple' }, worried: { ears: [-.62, -.12, -.5], lean: .02, lift: 2.2, arms: 'wring' },
  shocked: { ears: [.34, .16, .22], lean: -.1, lift: 2.4, arms: 'fright' }, sad: { ears: [-.85, -.05, -.6], lean: .1, lift: -1.2, arms: 'droop' },
};
// Habits: what each goblin does instead. Each: [arms, what moves]; the first arm is the one on the right of the picture.
const AT = A([10, 88, 25], [1, -.4, -.2], [-.8, .1, .5], [-.3, -.9, 0], [.3, .4, .4, .45, .5]), WAG = A([25, 103, 25], [.7, -1, -.2], [.05, 1, .3], [-.5, -.1, .9], [.7, .05, 1, 1, 1]), CLAW = A([22, 97, 24], [1, -.8, -.2], [-.1, .75, .6], [-.1, -.6, .8], [.35, .45, .45, .45, .45]);
const FOLDED = [A([-7, 90, 23], [1, -.3, .3], [-.9, .3, -.5], [-.4, -.1, -.9], [.25, .35, .35, .4, .4]), A([-5, 86, 16], [1, -.3, .1], [-1, -.1, -.3], [0, 0, -1], [.4, .5, .5, .5, .5])];
const LAP = [A([13, 74, 16], [1, -.3, -.4], [-.6, -.3, .6], [0, -1, 0], [.3, .4, .4, .4, .4])], up = (l, y, x = 0) => l.map(a => a.map((v, i) => i === 1 ? v + y : i ? v : v + x)); // LAP: under the table
export const HABITS = { // droop: how far the ears may fall, for shoulders that get in the way
  quill: {},
  bram: { droop: .45, calm: [up(ARMS.rest, 5)], cross: [up(ARMS.fists, 9, -3), 'thump'], sad: [up(ARMS.droop, 7)], worried: [[A([11, 86, 25], [1, -.6, 0], [-.3, 1, -.25], [-.5, 0, -1], [.3, .4, .45, .5, .5]), FLAT], 'scratch'], raise: [[A([23, 106, 17], [1, -.7, 0], [.1, 1, .1], [-.1, 0, 1], [.05, .06, .06, .1, .14]), FLAT]], smug: [up(FOLDED, 7)], wary: [up(FOLDED, 7)], shocked: [[A([24, 98, 24], [1, -.8, 0], [.1, 1, .2], [-.15, -.2, 1], [0, .05, .1, .12, .16])]] },
  vesper: { table: [FOLDED], calm: [FOLDED], wary: [FOLDED], smug: [[A([13, 84, 27], [1, -.8, 0], [-.3, .95, .05], [-.8, 0, -.6], [.2, .75, .8, .85, .85]), AT]], warm: [[up([ARMS.open[0]], 0, -7)[0], AT]] },
  finch: { calm: [[A([26, 96, 27], [.9, -1, -.3], [.35, .55, .75], [-.4, .7, .5], [.1, .15, .2, .25, .3]), FLAT]], warm: [[ARMS.open[0], A([6, 89, 25], [1, -.6, -.1], [-.85, .5, -.05], [-.1, 0, -1], [.1, .1, .1, .12, .15])]], smug: [ARMS.open], worried: [[A([9, 92, 22], [1, -.8, 0], [-.6, .8, -.1], [-.3, 0, -1], [.4, .6, .65, .7, .7]), FLAT], 'tug'], wary: [[A([23, 98, 26], [.9, -1, -.2], [-.05, 1, .15], [-.15, -.1, 1], [.05, .08, .08, .1, .15]), FLAT]] },
  nettie: { calm: [[AT, CLAW], 'drum'], smug: [ARMS.steeple, 'drum'], cross: [[CLAW]], wary: [[WAG, AT], 'wag'], worried: [[A([8, 88, 25], [1, -.6, 0], [-.75, .6, .05], [-.3, 0, -1], [.4, .5, .55, .55, .6]), A([9, 85, 24], [1, -.6, 0], [-.8, .5, .05], [-.3, 0, -1], [.4, .5, .55, .55, .6])], 'tug'] },
};
const BONES = ['root', 'chest', 'head', ...['L', 'R'].flatMap(s => ['ear', 'earTip', 'upper', 'fore', 'hand', ...[0, 1, 2, 3, 4].flatMap(f => ['f' + f, 'g' + f])].map(b => b + s))], ID = Object.fromEntries(BONES.map((b, i) => [b, i]));

function toSegment(p, a, b) { const d = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(d) / d.lengthSq()); return a.clone().addScaledVector(d, t).distanceTo(p); }

// Shares every point of the surface between bones, then evens the shares out along the surface.
// Done once, by tools/pack-goblins.cjs, and kept in the model files.
export function skin(source, model) {
  const J = JOINTS[model];
  const src = source.attributes.position, n = src.count, p = V(), at = {}, spots = [], spot = new Int32Array(n);
  for (let i = 0; i < n; i++) { p.fromBufferAttribute(src, i).multiplyScalar(100); const k = `${Math.round(p.x * 50)},${Math.round(p.y * 50)},${Math.round(p.z * 50)}`; if (at[k] === undefined) { at[k] = spots.length; spots.push(p.clone()); } spot[i] = at[k]; }
  const near = spots.map(() => new Set()), index = source.index; for (let i = 0; i < index.count; i += 3) { const t = [0, 1, 2].map(k => spot[index.getX(i + k)]); for (let k = 0; k < 3; k++) if (t[k] !== t[(k + 1) % 3]) { near[t[k]].add(t[(k + 1) % 3]); near[t[(k + 1) % 3]].add(t[k]); } }
  const S = V(...J.shoulder), E = V(...J.elbow), W = V(...J.wrist), ua = E.clone().sub(S).normalize(), fa = W.clone().sub(E).normalize(), bend = ua.clone().add(fa).normalize(), F = J.fingers.map(f => f.map(q => V(...q))), palm = F.slice(1).reduce((a, f) => a.add(f[0]), V()).add(W).divideScalar(5), size = u0len(J) / 45.6;
  let share = spots.map(o => {
    const s = o.x > 0 ? 'L' : 'R', q = V(Math.abs(o.x), o.y, o.z), w = {}, add = (b, x) => { if (x > .001) w[b] = (w[b] || 0) + x; };
    const out = q.x - J.ear[0], wing = step(-1, 5, out) * step(-1.5, 2.5, q.y - J.low[0] - out * J.low[1]), head = Math.max(wing, step(-3, 4, q.y - J.neck[0] - (J.neck[1] - q.z) * J.neck[2]) * (q.x < J.ear[0] + 9 ? 1 : 0)); let arm = 0;
    if (head < 1) { const d = q.clone().sub(S).dot(ua), r = Math.min(toSegment(q, S, E) - J.arm[0], toSegment(q, E, W) - J.arm[1]); arm = q.x > J.clear && q.y < S.y - 4 ? 1 : step(-4.5 * size, 5 * size, d) * (1 - step(1, 4, r)); }
    if (head) { const tuft = out < 10 ? step(0, 3, q.y - J.top[0] - out * J.top[1]) : 0, ear = wing * (1 - tuft), mid = J.earTip[0], tip = step(mid - 7, mid + 6, q.x); add('head', head * (1 - ear)); add('ear' + s, head * ear * (1 - tip)); add('earTip' + s, head * ear * tip); }
    const rest = 1 - head; if (rest > 0) {
      const chest = step(J.waist[1] - 6, J.waist[1] + 14, q.y); add('root', rest * (1 - arm) * (1 - chest)); add('chest', rest * (1 - arm) * chest);
      const fore = step(-4.5, 4.5, q.clone().sub(E).dot(bend)), hand = step(-1.5, 2.5, q.clone().sub(W).dot(fa)); add('upper' + s, rest * arm * (1 - fore)); add('fore' + s, rest * arm * fore * (1 - hand));
      if (hand) { let best = 0, d = 1e9; F.forEach((f, k) => { const x = Math.min(toSegment(q, f[0], f[1]), toSegment(q, f[1], f[2])); if (x < d) { d = x; best = k; } }); const f = F[best], along = f[1].clone().sub(f[0]).normalize(), a = step(-1.6, 1.4, q.clone().sub(f[0]).dot(along)) * (toSegment(q, W, palm) < d - 2.5 * size ? 0 : 1), b = step(-1.2, 1.2, q.clone().sub(f[1]).dot(f[2].clone().sub(f[0]).normalize())); const h = rest * arm * fore * hand; add('hand' + s, h * (1 - a)); add('f' + best + s, h * a * (1 - b)); add('g' + best + s, h * a * b); }
    }
    return w;
  });
  for (let k = 0; k < 3; k++) share = share.map((w, i) => { const o = {}; for (const b in w) o[b] = w[b] * .5; const m = near[i].size; for (const j of near[i]) for (const b in share[j]) o[b] = (o[b] || 0) + share[j][b] * .5 / m; return o; });
  const bone = new Uint8Array(n * 4), much = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { const top = Object.entries(share[spot[i]]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = top.reduce((a, x) => a + x[1], 0); let left = 255; top.forEach(([b, x], k) => { bone[i * 4 + k] = ID[b]; left -= much[i * 4 + k] = Math.round(x / sum * 255); }); much[i * 4] += left; }
  return { bone, much };
}
const u0len = J => V(...J.elbow).distanceTo(V(...J.shoulder)) + V(...J.wrist).distanceTo(V(...J.elbow));

const M4 = new THREE.Matrix4(), basis = (d, n) => { const x = d.clone().normalize(), z = n.clone().addScaledVector(x, -n.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(M4.makeBasis(x, V().crossVectors(z, x), z)); };

// Small repeated movements, in bursts with rests between so that nothing nags. t: seconds since the mood began.
const burst = (t, on, off) => t % (on + off) < on ? Math.sin(t % (on + off) / on * Math.PI) : 0;
const MOVES = {
  thump(a, t, k) { const n = t % 7; if (n < 1.5) a[0][1] += Math.max(0, Math.sin(n * Math.PI * 4 / 3 * 2)) * 11 * k; },
  scratch(a, t, k) { const b = burst(t, 1.6, 3); a[0][1] += Math.sin(t * 11) * b * 1.6 * k; },
  tug(a, t, k) { a[0][1] += Math.sin(t * 5) * burst(t, 2, 3) * 2 * k; },
  wag(a, t) { a[0][6] += Math.sin(t * 9) * burst(t, 1.8, 3) * .38; },
  drum(a, t) { const b = burst(t, 2.2, 2.6); for (const x of a) for (let f = 1; f < 5; f++) x[12 + f] += Math.max(0, Math.sin(t * 9 - f * .9)) * b * .35; },
};

export function makeRig(geometry, model, chin, id) {
  const J = JOINTS[model], bones = BONES.map(name => Object.assign(new THREE.Bone(), { name })), by = Object.fromEntries(bones.map(b => [b.name, b]));
  const S0 = V(...J.shoulder), E0 = V(...J.elbow), W0 = V(...J.wrist), u0 = E0.clone().sub(S0), f0 = W0.clone().sub(E0), n0 = u0.clone().cross(f0), uB = basis(u0, n0).invert(), fB = basis(f0, n0).invert(), F = J.fingers.map(f => f.map(q => V(...q)));
  const aim0 = F[1][2].clone().add(F[2][2]).multiplyScalar(.5).sub(W0).normalize(), palm0 = F[4][0].clone().sub(W0).cross(F[1][0].clone().sub(W0)).normalize(), hB = basis(aim0, palm0).invert(), palmN = palm0.clone().addScaledVector(aim0, -palm0.dot(aim0)).normalize();
  const axes = F.map((f, k) => (k ? f[2].clone().sub(f[0]).normalize().cross(palmN) : f[2].clone().sub(f[0]).normalize().cross(palmN.clone().multiplyScalar(.35).add(F[3][0].clone().sub(F[1][0]).normalize()))).normalize());
  const rest = { root: V(), chest: V(...J.waist), head: V(0, chin, 0), ear: V(...J.ear), earTip: V(...J.earTip), upper: S0, fore: E0, hand: W0 }; F.forEach((f, k) => { rest['f' + k] = f[0]; rest['g' + k] = f[1]; });
  const pivot = name => { const b = rest[name] || rest[name.slice(0, -1)], v = b.clone(); if (name.endsWith('R') && !rest[name]) v.x *= -1; return v; };
  const skeleton = new THREE.Skeleton(bones, bones.map(b => { const p = pivot(b.name).multiplyScalar(-.01); return new THREE.Matrix4().makeTranslation(p.x, p.y, p.z); }));
  // Quill's poses, resized: hands keep their height against the shoulder and their reach for the arm's length.
  const k0 = u0len(J) / 45.6, fit = a => { const b = [...a]; b[0] = a[0] * k0; b[1] = S0.y + (a[1] - 97) * k0; b[2] = a[2] * k0; return b; }, sized = new Map(), sizeOf = a => { if (!sized.has(a)) sized.set(a, fit(a)); return sized.get(a); }, habit = HABITS[id] || {};
  const pose = { ears: [0, 0, 0, 0, 0, 0], lean: 0, lift: 0, arms: [fit(ARMS.rest[0]), fit(ARMS.rest[1])] }, chestQ = new THREE.Quaternion(), headQ = new THREE.Quaternion(), e = new THREE.Euler();
  // Sets a bone from its place and turn in the chest's own space, mirrored for the far arm, then moved with the chest.
  const waist = V(...J.waist); function put(name, p, q, mirror, carry = chestQ) { const b = by[name], P = p.clone(), Q = q.clone(); if (mirror) { P.x *= -1; Q.y *= -1; Q.z *= -1; } P.sub(waist).applyQuaternion(carry).add(waist); b.position.copy(P.multiplyScalar(.01)); b.quaternion.copy(carry).multiply(Q); }
  // Hands turn as a whole, by the shortest way round, so they never flick over between two poses.
  const facing = a => basis(V(a[6], a[7], a[8]), V(a[9], a[10], a[11])), hands = pose.arms.map(a => [facing(a), facing(a)]);
  const wrist = ([lead, hand], want, dt, jump, w) => { const to = facing(want), k = jump ? 1 : 1 - Math.exp(-w * dt); lead.slerp(to, k); hand.slerp(lead, k); };
  function arm(a, mirror) {
    const s = mirror ? 'R' : 'L', S = S0.clone(); S.y += pose.lift * k0 + Math.max(0, a[1] - S0.y - 3 * k0) * .09; const W = V(a[0], a[1], a[2]), to = W.clone().sub(S), l1 = u0.length(), l2 = f0.length(), d = clamp(to.length(), 9 * k0, l1 + l2 - .4); to.normalize(); W.copy(S).addScaledVector(to, d);
    const out = V(a[3], a[4], a[5]); out.addScaledVector(to, -out.dot(to)).normalize(); const c = (l1 * l1 + d * d - l2 * l2) / (2 * d), E = S.clone().addScaledVector(to, c).addScaledVector(out, Math.sqrt(Math.max(0, l1 * l1 - c * c))), u = E.clone().sub(S), f = W.clone().sub(E), n = u.clone().cross(f);
    put('upper' + s, S, basis(u, n).multiply(uB), mirror); put('fore' + s, E, basis(f, n).multiply(fB), mirror); const H = hands[mirror ? 1 : 0][1].clone().multiply(hB); put('hand' + s, W, H, mirror);
    F.forEach((fi, k) => { const q1 = new THREE.Quaternion().setFromAxisAngle(axes[k], a[12 + k] * (k ? 1.25 : .7)), p1 = fi[0].clone().sub(W0).applyQuaternion(H).add(W), Q1 = H.clone().multiply(q1); put('f' + k + s, p1, Q1, mirror); const p2 = fi[1].clone().sub(fi[0]).applyQuaternion(Q1).add(p1), q2 = new THREE.Quaternion().setFromAxisAngle(axes[k], a[12 + k] * (k ? 1.7 : .8)); put('g' + k + s, p2, Q1.clone().multiply(q2), mirror); });
  }
  // Moves towards a pose the way a limb does: gathering speed, then settling without a wobble.
  const speed = new Map(), body = [0, 0]; function ease(a, to, dt, jump, w) { let v = speed.get(a); if (!v) speed.set(a, v = a.map(() => 0)); for (let j = 0; j < a.length; j++) if (jump) { a[j] = to[j]; v[j] = 0; } else { v[j] += (w * w * (to[j] - a[j]) - 2 * w * v[j]) * Math.min(dt, .05); a[j] += v[j] * Math.min(dt, .05); } }
  let was, since = 0, flick = 0, side = 0, next = 2, clock = Math.random() * 9;
  return {
    skeleton, bones, pose,
    // mood: a key of BODY. table: sitting with the rest. point: -1 or 1 to point that way, raise: a vote. turn: [nod, yaw, roll] of the head.
    update(dt, { mood = 'calm', strength = 1, point = 0, raise = false, table = false, turn = [0, 0, 0], still = false, jump = false }) {
      const B = BODY[mood] || BODY.calm, idle = still ? 0 : 1; clock += dt;
      const [set, how] = table && mood === 'calm' ? habit.table || [LAP] : point || raise ? [ARMS[B.arms]] : habit[mood] || [ARMS[B.arms]], want = [set[0], set[1] || set[0]].map(sizeOf); if (point) want[point > 0 ? 0 : 1] = sizeOf(ARMS.point[0]); if (raise) want[0] = sizeOf((habit.raise?.[0] || ARMS.raise)[0]);
      if (how !== was) { was = how; since = 0; } since += dt; if (how && !still) want[0] = [...want[0]], want[1] = [...want[1]], MOVES[how](want, since, k0);
      ease(pose.arms[0], want[0], dt, jump, how === 'thump' ? 11 : 5.6); ease(pose.arms[1], want[1], dt, jump, 5); ease(pose.ears, B.ears.concat(B.ears).map(x => x * strength * (x < 0 && habit.droop || 1)), dt, jump, 8);
      wrist(hands[0], want[0], dt, jump, 5.6); wrist(hands[1], want[1], dt, jump, 5);
      ease(body, [B.lean * strength, B.lift * strength], dt, jump, 5.5); [pose.lean, pose.lift] = body;
      if (!still && (next -= dt) < 0) { flick = 1; side = Math.random() < .5 ? 0 : 1; next = 3 + Math.random() * 6; } flick = Math.max(0, flick - dt * 3.2);
      const breath = idle * Math.sin(clock * 1.5); chestQ.setFromEuler(e.set(pose.lean + breath * .012, idle * Math.sin(clock * .37) * .015, 0)); by.root.position.set(0, 0, 0); put('chest', waist, new THREE.Quaternion(), false); by.chest.scale.setScalar(1 + breath * .004);
      headQ.setFromEuler(e.set(turn[0] - pose.lean * .75, turn[1], turn[2], 'YXZ')); put('head', rest.head, headQ, false);
      for (const m of [0, 1]) { const s = m ? 'R' : 'L', [up, fwd, tip] = pose.ears.slice(m * 3), f = (m === side ? Math.sin(flick * Math.PI * 3) * flick * .22 : 0) + breath * .012, mir = v => m ? V(-v.x, v.y, v.z) : v.clone(), q1 = new THREE.Quaternion().setFromEuler(e.set(0, m ? fwd : -fwd, m ? -(up + f) : up + f, 'YXZ')), Q1 = headQ.clone().multiply(q1), P1 = mir(rest.ear).sub(rest.head).applyQuaternion(headQ).add(rest.head);
        put('ear' + s, P1, Q1, false); const q2 = new THREE.Quaternion().setFromEuler(e.set(0, m ? fwd * .4 : -fwd * .4, m ? -(tip + f) : tip + f)); put('earTip' + s, mir(rest.earTip).sub(mir(rest.ear)).applyQuaternion(Q1).add(P1), Q1.clone().multiply(q2), false); }
      arm(pose.arms[0], false); arm(pose.arms[1], true);
    },
  };
}
