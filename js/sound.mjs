// All the sound, made here as it plays; there are no recordings. Goblins mumble in made-up syllables, each in
// their own voice. Music is two tunes long out of copyright, in simple arrangements made for this game, and one
// written for it. `build` works on any audio context, so a test can measure everything without a speaker.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = s => 12 * (+s.at(-1) + 1) + N[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0), hz = m => 440 * 2 ** ((m - 69) / 12), P = s => hz(midi(s));
const CH = { Am: 'A2 E3 C4', G: 'G2 D3 B3', E: 'E2 B2 G#3', C: 'C3 G3 E4', Dm: 'D3 A3 F4', A: 'A2 E3 C#4', F: 'F2 C3 A3' };
// Each line of a tune is one bar: note/length. A dash is a rest.
export const TUNES = {
  // Greensleeves, anonymous, about 1580
  title: { beats: 6, tempo: 126, chords: 'Am G Am E Am G E Am C G Am E C G E Am', bars: ['C5/2 D5/1 E5/1.5 F5/.5 E5/1', 'D5/2 B4/1 G4/1.5 A4/.5 B4/1', 'C5/2 A4/1 A4/1.5 G#4/.5 A4/1', 'B4/2 G#4/1 E4/2 A4/1', 'C5/2 D5/1 E5/1.5 F5/.5 E5/1', 'D5/2 B4/1 G4/1.5 A4/.5 B4/1', 'C5/1.5 B4/.5 A4/1 G#4/1.5 F#4/.5 G#4/1', 'A4/6', 'G5/3 G5/1.5 F#5/.5 E5/1', 'D5/2 B4/1 G4/1.5 A4/.5 B4/1', 'C5/2 A4/1 A4/1.5 G#4/.5 A4/1', 'B4/2 G#4/1 E4/3', 'G5/3 G5/1.5 F#5/.5 E5/1', 'D5/2 B4/1 G4/1.5 A4/.5 B4/1', 'C5/1.5 B4/.5 A4/1 G#4/1.5 F#4/.5 G#4/1', 'A4/6'] },
  // The Moot Sits, written for this game
  moot: { beats: 4, tempo: 66, chords: 'Dm C Dm Am F C Am Dm F G Dm Am F C Am Dm', bars: ['D4/1 F4/.5 G4/.5 A4/2', 'G4/1 E4/.5 F4/.5 G4/2', 'A4/1 D5/1 C5/.5 B4/.5 A4/1', 'A4/1 G4/1 E4/2', 'F4/1 A4/.5 B4/.5 C5/2', 'G4/1.5 F4/.5 E4/2', 'D4/.5 E4/.5 F4/1 E4/1 C4/1', 'D4/3 -/1', 'A4/1 A4/.5 B4/.5 C5/1 D5/1', 'B4/1 G4/1 G4/2', 'A4/1 F4/.5 G4/.5 A4/1 C5/1', 'E4/3 -/1', 'F4/1 G4/.5 A4/.5 C5/2', 'G4/1 E4/1 C4/2', 'F4/.5 E4/.5 D4/1 C4/1 E4/1', 'D4/4'] },
  // La Folia, as it was played in the 1670s
  danger: { beats: 3, tempo: 72, chords: 'Dm A Dm C F C Dm A Dm A Dm C F C A Dm', bars: ['D4/1 D4/1.5 E4/.5', 'C#4/1 C#4/2', 'D4/1 D4/1.5 E4/.5', 'E4/1 E4/2', 'F4/1 F4/1.5 G4/.5', 'E4/1 E4/2', 'D4/1 D4/1.5 E4/.5', 'C#4/3', 'D4/1 D4/1.5 E4/.5', 'C#4/1 C#4/2', 'D4/1 D4/1.5 E4/.5', 'E4/1 E4/2', 'F4/1 F4/1.5 G4/.5', 'E4/1 E4/2', 'D4/1.5 C#4/.5 C#4/1', 'D4/3'] },
};
for (const t of Object.values(TUNES)) { t.chordList = t.chords.split(' '); t.notes = t.bars.map(b => { let at = 0; return b.split(' ').map(x => { const [n, l] = x.split('/'), o = { at, len: +l, m: n === '-' ? null : midi(n) }; at += +l; return o; }); }); }

// pitch in hertz; size of the head (small is squeaky); syllables a second; rasp; and how far the voice wanders.
const THROATS = { quill: [148, 1.12, 6, .1, .1], bram: [80, .8, 4, .16, .12], vesper: [186, 1.02, 5, .34, .16], finch: [160, 1, 5.4, .03, .4], nettie: [262, 1.24, 7.2, .14, .5] };
const VOWELS = [[730, 1090], [530, 1840], [320, 2200], [570, 840], [330, 900], [640, 1190]];
// Each mood: pitch, speed, loudness, and where the voice ends up.
const TONES = { calm: [1, 1, 1, .92], warm: [1.08, .95, 1, 1.06], smug: [.94, .8, .95, .86], cross: [.9, 1.15, 1.25, .8], wary: [.92, .85, .85, 1.05], worried: [1.16, 1.2, .85, 1.18], shocked: [1.3, 1.1, 1.15, 1.45], sad: [.86, .7, .8, .68] };
export const mumbleTime = words => Math.min(3, .7 + words.length * .018);

export function build(ctx) {
  const out = ctx.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 6; out.connect(ctx.destination);
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, music = gain(1, out), fx = gain(1, out);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; d[i] = s / 2147483648; } }
  const room = (secs, wet, to) => { try { const c = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, len, ctx.sampleRate), src = noise.getChannelData(0); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); for (let i = 0; i < len; i++) d[i] = src[(i * (k + 1) + k * 991) % src.length] * (1 - i / len) ** 3; } c.buffer = b; c.connect(gain(wet, to)); return c; } catch { return gain(0, to); } /* short of memory: no echo */ }, hall = room(2, .3, music), hallFx = room(1.1, .22, fx);
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const osc = (type, f, t, end, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(end); return o; };
  const hiss = (t, len, type, f, q, peak, to, slide, a = .004) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gain(0, to); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (slide) b.frequency.exponentialRampToValueAtTime(slide, t + len); s.connect(b).connect(g); env(g, t, a, peak, Math.max(.01, len - a)); s.start(t, (t * 7.3) % 1.9); s.stop(t + len + .05); };
  const lute = (f, t, len, v, to) => { const g = gain(0, to), b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.setValueAtTime(f * 8, t); b.frequency.exponentialRampToValueAtTime(f * 1.5, t + .35); b.connect(g); env(g, t, .004, v, .6 + len * .5); osc('triangle', f, t, t + 1.3 + len * .6, b); osc('sawtooth', f * 1.002, t, t + .7, gain(.25, b)); };
  const viol = (f, t, len, v, to) => { const g = gain(0, to), b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = Math.min(2200, f * 3); b.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.16, len * .3)); g.gain.setValueAtTime(v * .85, t + len * .8); g.gain.linearRampToValueAtTime(0, t + len + .12); const o = osc('sawtooth', f, t, t + len + .15, b), w = ctx.createOscillator(); w.frequency.value = 5; w.connect(gain(f * .005, o.frequency)); w.start(t); w.stop(t + len + .15); };
  const knock = (t, f, v, to, len = .09) => { const g = gain(0, to), o = osc('sine', f, t, t + len + .1, g); o.frequency.exponentialRampToValueAtTime(f * .55, t + len); env(g, t, .002, v, len); hiss(t, .025, 'bandpass', f * 5, 2, v * .7, to); };

  // One bar. Every other time through, a viol takes the tune from the lute.
  function bar(name, i, pass, t, to = music) {
    const T = TUNES[name], beat = 60 / T.tempo, c = CH[T.chordList[i]].split(' ').map(midi), wet = gain(1, to), len = T.beats * beat, bowed = pass % 2 === 1; wet.connect(hall);
    for (const n of T.notes[i]) if (n.m !== null) bowed ? viol(hz(n.m), t + n.at * beat, n.len * beat * .95, .085, wet) : lute(hz(n.m), t + n.at * beat, n.len * beat, .2, wet);
    if (name === 'title') for (const [k, x] of [[0, 0], [2, 2], [3, 1], [5, 2]]) lute(hz(c[x]), t + k * beat, beat, k ? .07 : .14, wet);
    if (name === 'moot') for (const [k, x] of [[0, 0], [1, 1], [2, 2], [3, 1]]) lute(hz(c[x]), t + k * beat, beat, k ? .06 : .13, wet);
    if (name === 'danger') { viol(hz(c[0]), t, len * .98, .09, wet); lute(hz(c[1]), t + beat, beat, .08, wet); lute(hz(c[2]), t + 2 * beat, beat, .08, wet); if (pass % 3) knock(t, 70, .16, wet, .22); }
    return len;
  }

  // Made-up talk. One long note is cut into syllables, each shaped like a vowel, with a bit of breath between.
  function mumble(id, mood, secs, t, to = fx) {
    const [f0, head, rate, rasp, roam] = THROATS[id], [pitch, speed, loud, end] = TONES[mood] || TONES.calm, step = 1 / (rate * speed), n = Math.max(1, Math.round(secs / step)), mix = gain(loud, to), o = ctx.createOscillator(), shape = gain(0), stop = t + n * step + .15; if (to === fx) mix.connect(hallFx);
    o.type = 'sawtooth'; o.connect(shape); const one = ctx.createBiquadFilter(), two = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(); one.type = two.type = 'bandpass'; one.Q.value = 5; two.Q.value = 8; body.type = 'lowpass'; body.frequency.value = f0 * 2.4; shape.connect(one).connect(gain(1.5, mix)); shape.connect(two).connect(gain(.8, mix)); shape.connect(body).connect(gain(.35, mix));
    const breath = ctx.createBufferSource(); breath.buffer = noise; breath.loop = true; breath.connect(gain(rasp, shape)); breath.start(t, .1); breath.stop(stop);
    for (let i = 0; i < n; i++) { const at = t + i * step, u = n < 2 ? 1 : i / (n - 1), [a, b] = VOWELS[Math.floor(Math.random() * 6)], f = f0 * pitch * (1 + (end - 1) * u) * (1 + (Math.random() - .5) * roam), gap = i && i < n - 1 && Math.random() < .14;
      o.frequency.setTargetAtTime(f, at, .025); one.frequency.setTargetAtTime(a * head, at, .02); two.frequency.setTargetAtTime(b * head, at, .02); const v = gap ? .0001 : .3 + Math.random() * .12; shape.gain.setTargetAtTime(v, at, .018); shape.gain.setTargetAtTime(.012, at + step * .62, .022); if (!gap && Math.random() < .35) hiss(at, .035, 'bandpass', 2600 * head, 2, .09, mix); }
    shape.gain.setTargetAtTime(0, stop - .12, .025); o.frequency.setValueAtTime(f0 * pitch, t); o.start(t); o.stop(stop); return n * step;
  }

  const bus = (v, to = fx) => { const g = gain(v, to); g.connect(hallFx); return g; };
  const FX = {
    tap(t, to) { knock(t, 520, .16, to, .04); },
    gavel(t, to) { knock(t, 210, .5, to, .1); knock(t + .24, 200, .42, to, .1); },
    yes(t, to) { knock(t, 640, .3, to, .07); }, no(t, to) { knock(t, 250, .45, to, .1); },
    cards(t, to) { for (let i = 0; i < 3; i++) hiss(t + i * .12, .07, 'bandpass', 2400 + i * 300, 1.4, .3, to, 1200); },
    shuffle(t, to) { for (let i = 0; i < 14; i++) hiss(t + i * .045 + (i > 6 ? .18 : 0), .035, 'bandpass', 2000 + (i * 733) % 1500, 2, .24, to); },
    paper(t, to) { hiss(t, .4, 'highpass', 2800, 1, .13, to, 5200, .1); hiss(t + .3, .25, 'highpass', 3600, 1, .1, to, 2400, .04); },
    nail(t, to) { for (const [d, v] of [[0, .4], [.2, .48], [.4, .6]]) { knock(t + d, 330, v, to, .07); lute(1900, t + d, .02, v * .1, to); } },
    hearth(t, to) { hiss(t, 1.3, 'bandpass', 420, .8, .4, to, 1100, .35); ['A3', 'C#4', 'E4', 'A4'].forEach((n, i) => lute(P(n), t + .15 + i * .11, .8, .2, to)); },
    thorn(t, to) { for (let i = 0; i < 9; i++) hiss(t + i * .1 + (i % 3) * .03, .05, 'bandpass', 900 + (i * 397) % 900, 9, .5, to); viol(P('D3'), t + .1, 1.1, .16, to); viol(P('Eb3'), t + .25, .95, .12, to); },
    crowd(t, to) { for (let i = 0; i < 9; i++) hiss(t + i * .16, .42, 'bandpass', 260 + (i * 271) % 420, 3.5, .55, to, 220 + (i * 173) % 380, .12); },
    uproar(t, to) { FX.crowd(t, to); FX.crowd(t + .3, to); for (const d of [.25, .5, .75]) knock(t + d, 105, .75, to, .2); },
    door(t, to) { hiss(t, .7, 'bandpass', 330, 14, .7, to, 560, .3); knock(t + .85, 78, .95, to, .32); hiss(t + .85, .22, 'lowpass', 700, 1, .5, to, 120); },
    burn(t, to) { hiss(t, 1.4, 'lowpass', 500, 1, .5, to, 1900, .4); for (let i = 0; i < 12; i++) hiss(t + .15 + ((i * 617) % 1000) / 900, .02, 'highpass', 2600, 1, .3, to); },
    won(t, to) { ['D4', 'F#4', 'A4', 'D5'].forEach((n, i) => { lute(P(n), t + i * .15, 1, .26, to); viol(P(n), t + .6, 1.3, .06, to); }); },
    lost(t, to) { ['A4', 'F4', 'D4', 'C#4'].forEach((n, i) => lute(P(n), t + i * .34, .9, .22, to)); viol(P('D3'), t + 1.35, 1.5, .14, to); },
  };
  // The fire in the hall: a low breath and now and then a crack.
  function hearthside() { const g = gain(0, fx), b = ctx.createBiquadFilter(), s = ctx.createBufferSource(); b.type = 'lowpass'; b.frequency.value = 260; s.buffer = noise; s.loop = true; s.connect(b).connect(g); s.start(); return { set(v) { g.gain.setTargetAtTime(v, ctx.currentTime, .6); }, crack(t) { hiss(t, .018 + Math.random() * .03, 'bandpass', 1100 + Math.random() * 2400, 2, .05 + Math.random() * .12, fx); } }; }
  return { music, fx, bar, mumble, FX, bus, hearthside, gain };
}

const LOUD = [0, .3, .6, 1]; export const WORDS = ['off', 'quiet', 'medium', 'loud'];
// prefs: { on, music: 0 to 3, fx: 0 to 3 }, read each time, so changes count at once.
export function createSound(prefs) {
  let ctx = null, K = null, fire = null, mood = null, group = null, next = 0, i = 0, pass = 0, ducked = false, logs = 0, crack = 0, scene = null, broken = false; const played = [];
  const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext), live = () => K && prefs.on && ctx.state === 'running' && !document.hidden;
  const level = () => { if (K) { const t = ctx.currentTime, m = prefs.on ? 1 : 0; K.music.gain.setTargetAtTime(m * LOUD[prefs.music] * (ducked ? .25 : 1) * .9, t, .15); K.fx.gain.setTargetAtTime(m * LOUD[prefs.fx] * (ducked ? .45 : 1), t, .06); } };
  function start() { if (group) { const old = group; old.gain.setTargetAtTime(0, ctx.currentTime, .6); setTimeout(() => old.disconnect(), 6000); } group = mood ? K.gain(1, K.music) : null; next = ctx.currentTime + 1; i = pass = 0; }
  function tick() { // write a little ahead, a bar at a time, and leave a quiet spell between times through
    if (!live()) return; const t = ctx.currentTime; if (group && prefs.music) { if (next < t) next = t + .1; while (next < t + 1.6) { next += K.bar(mood, i, pass, next, group); if (++i >= TUNES[mood].bars.length) { i = 0; if (++pass % 2 === 0) next += 9; } } }
    if (mood && prefs.fx && t > crack) { fire.crack(t + .02); crack = t + (Math.random() < .3 ? .08 : .5 + Math.random() * 2.2) / (1 + logs * .15); }
  }
  return {
    wake() { if (!Ctx || broken) return; try { if (!ctx) { ctx = new Ctx(); K = build(ctx); K.music.gain.value = K.fx.gain.value = 0; fire = K.hearthside(); fire.set(.05); level(); if (mood) start(); setInterval(tick, 250); } if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); } catch { broken = true; K = null; } }, // the game plays on in silence
    mood(m, hearths = 0) { logs = hearths; if (K) fire.set(.05 + hearths * .012); if (m === mood) return; mood = m; if (K) start(); },
    // A new page: whatever the last one was still sounding fades out.
    fresh() { if (!K) return; const old = scene; if (old) { old.gain.setTargetAtTime(0, ctx.currentTime, .05); setTimeout(() => old.disconnect(), 500); } scene = K.bus(1); },
    tap() { played.push('tap'); if (live() && prefs.fx) K.FX.tap(ctx.currentTime + .01, K.fx); },
    play(name, after = 0) { played.push(name); if (live() && prefs.fx) K.FX[name](ctx.currentTime + .02 + after, K.gain(1, scene || K.fx)); },
    mumble(id, how, secs, after = 0) { played.push('mumble ' + id); if (live() && prefs.fx) K.mumble(id, how, secs, ctx.currentTime + .03 + after, scene || K.fx); },
    duck(on) { if (on !== ducked) { ducked = on; level(); } }, change: level,
    hidden(h) { if (ctx) h ? ctx.suspend() : ctx.resume(); },
    get state() { return { music: K ? K.music.gain.value : 0, fx: K ? K.fx.gain.value : 0, on: ctx ? ctx.state : 'none', mood, bar: i, pass, ducked, played: played.slice(-40) }; },
  };
}
