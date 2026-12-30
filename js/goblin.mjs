// The goblins and their faces. Bodies move by the bones in rig.mjs; faces have none, so expressions are made here: the brows, mouth
// corners and jaw are pushed about in the vertex shader, and the eyes are redrawn in the fragment shader so
// that they can look, narrow and blink. All face positions are in centimetres on the untouched model.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { makeRig, JOINTS } from './rig.mjs';

// eye: [inner/outer corners x0, x1, y at x0, y at x1, rise above, fall below, iris x, iris y, iris radius]
export const FACES = {
  pip: { eyes: [[-6.75, -2.6, 101.75, 100.45, 1.3, 1.0, -4.6, 101.7, 1.3], [2.6, 7, 100.4, 102, 1.45, 1.05, 4.3, 101.7, 1.3]], brows: [[-5, 105.2], [4.7, 105.4]], mouth: [-5, 5.2, 93.7, 93.05], chin: 91.5, iris: '#e8871e', skin: '#8f8420', head: 101 },
  skarn: { eyes: [[-7.4, -2.1, 116.3, 114.3, 1.05, 1.0, -4.7, 115.5, 1], [3.9, 9.5, 114.4, 116.7, 1.15, .95, 6.6, 115.8, 1]], brows: [[-5.5, 118.6], [7.6, 118.8]], mouth: [-5.4, 7.3, 105.5, 105.35], chin: 101.5, iris: '#e6b01c', skin: '#5c5a22', head: 114, hair: 119.6 },
  hexa: { eyes: [[-7.6, -1.8, 116.1, 114.75, 1.75, .95, -4.1, 115.7, 1.15], [4, 9.8, 114.85, 116.1, 1.75, .95, 6.4, 115.7, 1.15]], brows: [[-5.6, 118.9], [7.9, 118.9]], mouth: [-5.4, 7.6, 105.9, 106.5], chin: 101.5, iris: '#b8931f', skin: '#6a6433', head: 115 },
  gorx: { eyes: [[-6.5, -3, 154.8, 153.4, .75, .75, -4.4, 154.15, .95], [1.9, 5.3, 153.3, 154.8, .8, .8, 3.2, 154.2, .95]], brows: [[-5.4, 157], [4.2, 157]], mouth: [-5.7, 4.7, 146, 147.25], chin: 142, iris: '#e8a01f', skin: '#4d4c1f', head: 153 },
  snag: { eyes: [[-8, -2.2, 116.2, 116, 1.75, 1.0, -5.4, 116.65, 1.35], [2.2, 8, 116, 116.4, 1.75, 1.0, 5.1, 116.75, 1.35]], brows: [[-7.6, 120.8], [7.6, 120.9]], mouth: [-6, 5.9, 106.5, 106.7], chin: 101.5, iris: '#e3bd14', skin: '#a2982f', head: 115 },
};
// What each feeling does to a face. brow: up or down. tilt: inner ends down (cross) or up (worried).
// lid: 0 open, 1 shut. low: lower lid raised. mouth: corners up or down. All small numbers; the models do the rest.
export const MOODS = {
  calm: { brow: 0, tilt: 0, lid: .1, low: 0, mouth: 0, nod: 0, roll: 0 },
  warm: { brow: .35, tilt: .25, lid: .12, low: .3, mouth: 1.1, nod: 0, roll: .05 },
  smug: { brow: .2, tilt: -.2, lid: .38, low: .22, mouth: .65, nod: -.06, roll: .1 },
  cross: { brow: -.75, tilt: -.8, lid: .3, low: .2, mouth: -.7, nod: .1, roll: 0 },
  wary: { brow: -.35, tilt: -.25, lid: .42, low: .35, mouth: -.25, nod: .04, roll: -.08 },
  worried: { brow: .6, tilt: 1.7, lid: 0, low: 0, mouth: -.9, nod: .05, roll: -.04 },
  shocked: { brow: 1.2, tilt: .4, lid: -.25, low: -.15, mouth: -.3, nod: -.09, roll: 0 },
  sad: { brow: .2, tilt: 1.7, lid: .45, low: 0, mouth: -.85, nod: .16, roll: .05 },
};
// The council. dye: [hair colour, cloth hue turn, skin tint], size: [width, height].
export const LOOKS = {
  you: { model: 'pip', dye: ['#d9782c', 2.2, '#d3ecd0'], size: [1.08, .93], quiff: 1.1 },
  quill: { model: 'snag', dye: ['#ffffff', 3.6, '#ffffff'], size: [.96, 1.04] },
  bram: { model: 'gorx', dye: ['#ffffff', .55, '#f6ffe8'], size: [1, 1], big: 1.4 },
  vesper: { model: 'skarn', dye: ['#8a3f9e', 4.4, '#e2f4ec'], size: [.94, 1.07] },
  finch: { model: 'pip', dye: ['#ffffff', 0, '#ffffff'], size: [1, 1] },
  nettie: { model: 'hexa', dye: ['#ffffff', 5.4, '#ffffff'], size: [1, .97] },
};

const HEAD = /* glsl */`
uniform vec2 uBrow[2]; uniform vec4 uMouth; uniform vec4 uPose; uniform vec3 uTurn; uniform float uJaw, uChin, uHead, uQuiff; varying vec3 vRest; varying float vHeadness;
float blob(vec2 d, vec2 r) { d /= r; return exp(-dot(d, d)); }
mat3 headTurn() { float a = uTurn.x, b = uTurn.y, c = uTurn.z; return mat3(cos(b),0.,-sin(b), 0.,1.,0., sin(b),0.,cos(b)) * mat3(1.,0.,0., 0.,cos(a),sin(a), 0.,-sin(a),cos(a)) * mat3(cos(c),sin(c),0., -sin(c),cos(c),0., 0.,0.,1.); }
float headness(vec3 p) { float side = abs(p.x); return smoothstep(uChin - 4., uChin + 5., p.y - max(0., side - 11.) * .35); }
vec3 face(vec3 p) {
  float front = smoothstep(0., 5., p.z), mid = (uMouth.x + uMouth.y) * .5; vec3 q = p; q.y += max(0., p.y - uHead - 7.) * uQuiff; q.xz *= 1. - .22 * uQuiff * smoothstep(uHead + 7., uHead + 14., p.y);
  for (int i = 0; i < 2; i++) { vec2 d = p.xy - uBrow[i]; float s = i == 0 ? 1. : -1., w = blob(d, vec2(4.4, 2.1)) * front; q.y += w * (uPose.x * .9 + uPose.y * .42 * clamp(d.x * s * .5, -1.4, 1.4)); }
  for (int i = 0; i < 2; i++) { vec2 at = vec2(i == 0 ? uMouth.x : uMouth.y, uMouth.z), d = p.xy - at; float w = blob(d, vec2(3., 2.6)) * front; q.y += w * uPose.z * 1.1; q.x += w * uPose.z * (i == 0 ? -.35 : .35); }
  float t = clamp((p.x - mid) / (uMouth.y - uMouth.x) * 2., -1.3, 1.3), line = mix(uMouth.w, uMouth.z, t * t), below = 1. - smoothstep(line - .25, line + .05, p.y);
  q.y -= below * uJaw * 1.5 * max(0., 1. - t * t * .6) * front * smoothstep(uChin - 6., uChin, p.y);
  return q;
}`;
const EYES = /* glsl */`
uniform vec4 uEyeA[2]; uniform vec4 uEyeB[2]; uniform float uIrisR[2]; uniform vec3 uIris, uSkin, uHair, uTint; uniform vec4 uLids; uniform vec2 uGaze; uniform float uCloth, uJaw, uHairY; uniform vec4 uMouth; varying vec3 vRest; varying float vHeadness;
vec3 turnHue(vec3 c, float a) { const vec3 k = vec3(.57735); return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1. - cos(a)); }
vec3 paint(vec3 c) {
  vec3 p = vRest; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, .001);
  float red = smoothstep(.08, .2, (c.r - max(c.g, c.b) * 1.9) / max(hi, .02)) * (1. - vHeadness) * step(.02, hi);
  if (uCloth != 0.) { vec3 t = max(turnHue(c, uCloth), 0.); c = mix(c, t, red); }
  float blue = smoothstep(.0, .1, c.b - c.r) * (1. - vHeadness); if (uCloth != 0.) c = mix(c, max(turnHue(c, uCloth), 0.), blue * (1. - red));
  float hair = vHeadness * smoothstep(uHairY, uHairY + 1.5, p.y) * max(1. - smoothstep(.45, .62, sat), 1. - smoothstep(.1, .17, hi)); c = mix(c, uHair.r > .99 && uHair.g > .99 ? c : uHair * (hi * 5. + .04), hair);
  c *= mix(vec3(1.), uTint, vHeadness * (1. - hair));
  if (p.z < 2.) return c;
  for (int i = 0; i < 2; i++) { // eyes
    vec4 A = uEyeA[i], B = uEyeB[i]; float t = (p.x - A.x) / (A.y - A.x); if (t < -.06 || t > 1.06) continue;
    float u = clamp(t, 0., 1.), arch = pow(max(4. * u * (1. - u), 0.), .62), base = mix(A.z, A.w, u), top = base + B.x * arch, bot = base - B.y * arch, open = top - bot;
    float lidTop = top - open * clamp(i == 0 ? uLids.x : uLids.y, -.2, 1.) , lidBot = bot + open * uLids.z * .5; lidTop = max(lidTop, lidBot - .02);
    float e = .07; if (p.y > max(top, lidTop) + .16 || p.y < bot - .1) continue;
    vec2 d = p.xy - B.zw - uGaze * vec2(1.05, .6); float r = length(d) / uIrisR[i];
    vec3 white = vec3(.82, .78, .66) * (.62 + .38 * smoothstep(0., .5, (lidTop - p.y) / max(open, .1))) * (.7 + .3 * arch);
    vec3 iris = uIris * (.45 + .75 * smoothstep(.35, .85, r)) * (1. - .75 * smoothstep(.84, 1., r)) * (1.1 - .35 * d.y / uIrisR[i]);
    vec3 eye = mix(iris, white, smoothstep(.97, 1.05, r)); eye = mix(vec3(.012), eye, smoothstep(.42, .5, r));
    eye += vec3(.95) * (1. - smoothstep(.13, .2, length(d / uIrisR[i] - vec2(.3, .36))));
    float inside = smoothstep(lidTop + e, lidTop - e, p.y) * smoothstep(lidBot - e, lidBot + e, p.y), lash = smoothstep(.2, .04, abs(p.y - lidTop)) * step(.02, arch);
    vec3 lid = uSkin * uTint * (.62 + .5 * smoothstep(top, lidTop, p.y)); vec3 o = mix(lid, eye, inside); o = mix(o, vec3(.03, .022, .012), lash * .85);
    c = mix(c, o, smoothstep(-.03, .05, t) * smoothstep(1.03, .95, t));
  }
  float m = (uMouth.x + uMouth.y) * .5, t = (p.x - m) / (uMouth.y - uMouth.x) * 2., line = mix(uMouth.w, uMouth.z, t * t);
  c = mix(c, vec3(.05, .012, .01), smoothstep(.2, .1, abs(p.y - line + .1)) * smoothstep(.82, .6, abs(t)) * smoothstep(.05, .3, uJaw));
  return c;
}`;

const cache = new Map(), loader = new GLTFLoader();
const load = model => { if (!cache.has(model)) cache.set(model, loader.loadAsync(new URL(`../assets/goblins/${model}.glb`, import.meta.url).href).then(g => { let m; g.scene.traverse(o => { if (o.isMesh) m = o; }); return m; })); return cache.get(model); };

// rig: give it a skeleton, if its joints have been placed.
// Ready to use at once; the body appears when its file has arrived (`loaded`).
export function startGoblin(id, { rig: wantRig = false } = {}) {
  const look = LOOKS[id], F = FACES[look.model], col = x => new THREE.Color(x), V = (...a) => new THREE.Vector4(...a);
  const U = { uBrow: { value: F.brows.map(b => new THREE.Vector2(...b)) }, uMouth: { value: V(...F.mouth) }, uPose: { value: V(0, 0, 0, 0) }, uTurn: { value: new THREE.Vector3() }, uJaw: { value: 0 }, uChin: { value: F.chin }, uHead: { value: F.head }, uQuiff: { value: look.quiff || 0 }, uEyeA: { value: F.eyes.map(e => V(e[0], e[1], e[2], e[3])) }, uEyeB: { value: F.eyes.map(e => V(e[4], e[5], e[6], e[7])) }, uIrisR: { value: F.eyes.map(e => e[8]) }, uIris: { value: col(F.iris) }, uSkin: { value: col(F.skin) }, uHair: { value: col(look.dye[0]) }, uTint: { value: col(look.dye[2]) }, uCloth: { value: look.dye[1] }, uLids: { value: V(0, 0, 0, 0) }, uGaze: { value: new THREE.Vector2() }, uHairY: { value: F.hair || F.eyes[0][2] - 3 } };
  const dress = mat => { mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <beginnormal_vertex>', 'vRest = position * 100.; vHeadness = headness(vRest); vec3 objectNormal = normalize(mix(normal, headTurn() * normal, vHeadness));')
      .replace('#include <begin_vertex>', 'vec3 pf = face(vRest); vec3 piv = vec3(0., uChin, 0.); pf = mix(pf, headTurn() * (pf - piv) + piv, vHeadness); vec3 transformed = pf * .01;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + EYES).replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = paint(diffuseColor.rgb);');
  }; return mat; };
  const rig = wantRig && JOINTS[look.model] ? makeRig(look.model, F.chin, id) : null, group = new THREE.Group();
  const loaded = load(look.model).then(src => { const mat = dress(src.material.clone()), mesh = rig ? new THREE.SkinnedMesh(src.geometry, mat) : new THREE.Mesh(src.geometry, mat); mesh.frustumCulled = false; mesh.scale.set(look.size[0], look.size[1], look.size[0]); group.add(mesh); if (rig) { mesh.add(...rig.bones); mesh.bind(rig.skeleton, new THREE.Matrix4()); } });
  let mind = 'calm', force = 1;
  const now = { ...MOODS.calm, gx: 0, gy: 0, yaw: 0, jaw: 0 }, want = { ...now }; let blink = 0, nextBlink = 1 + Math.random() * 3, clock = Math.random() * 9;
  return {
    id, group, loaded, big: look.big || 1, headY: F.head * .01 * look.size[1], uniforms: U, want,
    rig, point: 0, raise: false, table: false,
    feel(mood, strength = 1) { mind = mood; force = strength; const m = MOODS[mood] || MOODS.calm; for (const k in m) want[k] = MOODS.calm[k] + (m[k] - MOODS.calm[k]) * strength; },
    look(x, y = 0) { want.gx = x; want.gy = y; want.yaw = x * .28; },
    talking: false,
    // still: no idle movement (reduced motion). jump: go straight to the new face.
    update(dt, { still = false, jump = false } = {}) {
      clock += dt; const k = jump ? 1 : 1 - Math.exp(-dt * 9);
      want.jaw = this.talking && !still ? Math.max(0, Math.sin(clock * 13) * .5 + Math.sin(clock * 8.3) * .4) * .8 : 0;
      for (const n in now) now[n] += (want[n] - now[n]) * (n === 'jaw' ? Math.min(1, k * 2) : k);
      if (!still && (nextBlink -= dt) < 0) { blink = 1; nextBlink = 2 + Math.random() * 4; } blink = Math.max(0, blink - dt * 6); const b = Math.sin(Math.min(1, blink) * Math.PI), idle = still ? 0 : 1;
      U.uPose.value.set(now.brow, now.tilt, now.mouth, 0); const lid = now.lid + (1 - now.lid) * b; U.uLids.value.set(lid, lid, now.low, 0); U.uGaze.value.set(now.gx, now.gy); U.uJaw.value = now.jaw;
      const turn = [now.nod + idle * Math.sin(clock * .9) * .012, now.yaw + idle * Math.sin(clock * .53) * .02, now.roll + idle * Math.sin(clock * .41) * .012];
      if (rig) rig.update(dt, { mood: mind, strength: force, point: this.point, raise: this.raise, table: this.table, turn, still, jump }); else U.uTurn.value.set(...turn);
    },
  };
}

export async function makeGoblin(id, options) { const g = startGoblin(id, options); await g.loaded; return g; }
