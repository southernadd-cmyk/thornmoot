// The picture: five goblins round the far side of the table, or one of them close up while they answer.
import * as THREE from 'three';
import { startGoblin } from './goblin.mjs';
import { FOLK } from './folk.mjs';
import { makeHall } from './hall.mjs';

// The hall is there at once; each goblin takes their seat as their file arrives.
export function openStage(canvas, { rig = true } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, .1, 30);
  scene.add(new THREE.HemisphereLight('#ffe2b8', '#4b3a30', 1.35)); const key = new THREE.DirectionalLight('#ffe8c4', 2.9), rim = new THREE.DirectionalLight('#9fc56a', 1.6); key.position.set(1.4, 2.6, 3); rim.position.set(-3, 2, -2); scene.add(key, rim);
  scene.background = new THREE.Color('#15100c'); scene.fog = new THREE.Fog('#15100c', 50, 90); const hall = makeHall(scene), tables = hall.tables;
  const folk = {}; let focus = null, stale = true, last = 0, still = false, wide = 1, tall = null, want = [0, 0, 0, 0], room = null, wantTall = null, asp = 1, world = null, lean = 0, speaks = 0, gone = false;
  for (let i = 1; i < 6; i++) { const g = folk[i] = startGoblin(FOLK[i].id, { rig }), k = i - 3; g.home = new THREE.Vector3(); g.group.rotation.y = -k * .08; scene.add(g.group); g.sunk = 0; g.loaded.then(() => { g.sunk = still ? 0 : .5; stale = true; }, () => {}); }
  const loaded = Promise.all(Object.values(folk).map(g => g.loaded));
  // Wide pictures seat everyone in one row; tall ones use two, so that faces stay big.
  function seat() { const t = wantTall ?? asp < 1.15; if (t === tall) return; tall = t; for (let i = 1; i < 6; i++) { const g = folk[i], k = i - 3, back = t && i < 4; g.home.set(t ? (back ? (i - 2) * .76 : (i - 4.5) * .86) : k * .7, 1.2 - g.headY + (back ? .62 : 0), t ? (back ? -.9 : 0) : -.04 * k * k); g.group.position.copy(g.home); } const spot = [null]; for (let i = 1; i < 6; i++) { const back = t && i < 4; spot[i] = new THREE.Vector3(folk[i].home.x, back ? 1.54 : .92, back ? -.48 : .42); } hall.layout(t, spot); if (world) hall.set(world); }
  const eye = new THREE.Vector3(0, 1.3, 6), at = new THREE.Vector3(0, 1.08, 0), toEye = eye.clone(), toAt = at.clone();
  // The hall fills the window. `want` is how much of each edge (top, right, bottom, left) is under words or
  // plaques; the camera composes the shot for what is left, and the table simply runs on beneath them.
  function view(c, [t, r, b, l]) { const w = canvas.clientWidth, h = canvas.clientHeight, fw = Math.max(80, w - l - r), fh = Math.max(80, h - t - b); c.aspect = fw / fh; c.setViewOffset(fw, fh, -l, -t, w, h); return fw / fh; }
  function size() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = Math.min(devicePixelRatio || 1, 1.5); if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { r.setPixelRatio(d); r.setSize(w, h, false); stale = true; } asp = view(cam, want); seat(); tables[1].visible = tall && (focus === null || focus < 4); }
  function aim() {
    const t = Math.tan(cam.fov * Math.PI / 360);
    if (focus) { const p = folk[focus].home, big = folk[focus].big, d = Math.max(.31 / t, (tall ? .3 : big > 1 ? .33 : .42) / (t * asp)) * (tall ? big : Math.min(big, 1.16)), y = big > 1 ? p.y + folk[focus].headY - (tall ? .12 : .08) : Math.max(p.y + folk[focus].headY - .03, .78 + d * t); // never below the waist, where the models end
      toAt.set(p.x, y, p.z); toEye.set(p.x, y + .03, p.z + d + .1); }
    else if (tall) { wide = Math.max(1.2 / (t * asp), .8 / t); toAt.set(0, 1.68, 0); toEye.set(0, 2.1, wide + .1); }
    else { const bare = world?.bare; wide = Math.max((bare ? 1.8 : 1.93) / (t * asp), (bare ? .5 : .72) / t); toAt.set(0, bare ? 1.2 : 1.34, 0); toEye.set(0, bare ? 1.5 : 1.68, wide + .1); }
  }
  function frame(now) {
    if (gone) return; requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); if (document.hidden || (still ? !stale : now - last < 30)) return; last = now; size(); aim();
    const k = still ? 1 : 1 - Math.exp(-dt * 5); eye.lerp(toEye, k); at.lerp(toAt, k); cam.position.copy(eye); cam.lookAt(at); room = room && !still ? room.map((v, i) => v + (want[i] - v) * k) : [...want]; view(cam, room);
    const near = focus !== null; scene.fog.near = near ? eye.z - .1 : 50; scene.fog.far = near ? eye.z + 4.2 : 90; hall.update(dt, { still, close: near });
    for (const i in folk) { const g = folk[i], z = g.home.z + (+i === lean ? .13 : 0); g.group.position.z += (z - g.group.position.z) * k; g.sunk *= 1 - k; g.group.position.y = g.home.y - g.sunk; g.update(dt, { still, jump: still }); } r.render(scene, cam); stale = false;
  }
  requestAnimationFrame(frame); new ResizeObserver(() => { stale = true; }).observe(canvas);
  return {
    loaded,
    // shot: {focus, mood, look, talk, pair, alive}
    set({ focus: f = null, mood = 'calm', look = 0, talk = false, pair = null, alive = null, world: w = null, aside = null }) {
      focus = f; for (const i in folk) { const n = +i, g = folk[i]; g.group.visible = (!alive || alive[n]) && (f === null || f === n); g.talking = talk && n === f; g.feel(n === f ? mood : 'calm'); g.look(n === f ? look : pair && pair[0] !== n ? Math.sign((pair[0] || 3) - n) * .7 : 0); g.point = f === n && mood === 'cross' && look ? Math.sign(look) : 0; g.table = true; g.raise = f === null && w?.votes?.[n] === true; } if (w) { world = { ...w, lift: null, mine: undefined }; hall.set(world); } if (f !== null) hall.close(true); lean = speaks = aside?.seat || 0; if (aside && f === null) { folk[speaks].feel(aside.mood); folk[speaks].look(aside.look); } stale = true;
    },
    // The highlighted choice shows itself: a goblin leans in, a card lifts, or your own vote comes up.
    preview({ seat = 0, lift = null, mine }) { lean = seat || speaks; if (world) { world.lift = lift; world.mine = mine; } stale = true; },
    hush() { for (const i in folk) folk[i].talking = false; stale = true; },
    frame(edges, isTall) { if (isTall === wantTall && edges.every((v, i) => Math.abs(v - want[i]) < 1)) return; want = edges; wantTall = isTall; stale = true; },
    still(v) { still = v; stale = true; },
    at(i) { size(); const back = tall && i < 4, p = i ? new THREE.Vector3(folk[i].home.x, back ? 1.47 : .85, back ? -.2 : .7) : new THREE.Vector3(tall ? .21 : .35, tall ? .88 : .93, tall ? 2.87 : .97); const c = cam.clone(); aim(); c.position.copy(toEye); c.lookAt(toAt); c.updateMatrixWorld(); view(c, want); p.project(c); return [(p.x + 1) / 2, (1 - p.y) / 2]; },
    ready() { size(); },
    speed(n = 40) { const px = new Uint8Array(4), gl = r.getContext(), t = performance.now(); for (let i = 0; i < n; i++) { hall.update(.03, { still: false, close: false }); r.render(scene, cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return `${((performance.now() - t) / n).toFixed(1)} ms a picture, ${r.info.render.triangles} triangles, ${r.info.render.calls} calls`; },
    picture() { r.render(scene, cam); return canvas.toDataURL(); }, close() { gone = true; r.dispose(); r.forceContextLoss(); }, // for tools/hall.html
  };
}

export async function makeStage(canvas, options) { const s = openStage(canvas, options); await s.loaded; return s; } // for the tools
