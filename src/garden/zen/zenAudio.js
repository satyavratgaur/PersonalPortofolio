// Music for the zen lawn, generated in the browser with the Web Audio API:
// nothing to download, so it costs the garden's load time nothing, and
// nothing to license. Each chant has its own slow, hypnotic soundscape:
//
//   gita      tanpura drone cycling under soft temple bells
//   psalm     a choir-and-organ pad moving through four chords in a long hall
//   buddhist  singing bowls struck over a breathing low drone
//   guqin     plucked strings wandering a five-note scale over a quiet pad
//
// A recorded track can replace any of them later: give play() an id that
// maps to an <audio> file instead.
//
// Usage: const zen = createZenAudio(); zen.play('gita') inside a click or key
// press (browsers only start audio from a gesture), zen.stop() to fade out.

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const cents = (f, c) => f * Math.pow(2, c / 1200);

// A long, soft room: stereo noise with an exponential tail.
const makeImpulse = (ctx, seconds = 4.2, decay = 3.2) => {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
  }
  return buffer;
};

// ---- building blocks --------------------------------------------------------

// A plucked string: a bright wave through a closing filter, dying away.
const pluck = (ctx, dest, t, freq, { dur = 2.4, gain = 0.08, type = 'sawtooth', cutoff = 2200, bend = 0, buzz = 0 } = {}) => {
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(200, cutoff * 0.25), t + dur * 0.7);
  filter.connect(out);
  out.connect(dest);
  const voices = buzz ? [0, buzz] : [0];
  voices.forEach((detune) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    // a guzheng-style slide up into the note
    osc.frequency.setValueAtTime(cents(freq, detune - bend), t);
    if (bend) osc.frequency.exponentialRampToValueAtTime(cents(freq, detune), t + 0.08);
    osc.connect(filter);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  });
};

// A struck metal bell or bowl: inharmonic partials, each a pair of slightly
// detuned sines so it beats and shimmers as it rings.
const strike = (ctx, dest, t, freq, { gain = 0.05, decay = 7, partials = [1, 2.76, 5.4, 8.93], beat = 1.6 } = {}) => {
  partials.forEach((ratio, i) => {
    const amp = gain / (1 + i * 1.6);
    const ring = decay / (1 + i * 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    g.connect(dest);
    [0, beat * (1 + i * 0.5)].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq * ratio + offset;
      osc.connect(g);
      osc.start(t);
      osc.stop(t + ring + 0.05);
    });
  });
};

// A held tone that keeps sounding until stopped, with a slow swell.
const hold = (ctx, dest, freqs, { gain = 0.05, type = 'sine', cutoff = 1200, breathe = 0.07, depth = 0.35 } = {}) => {
  const out = ctx.createGain();
  out.gain.value = gain;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  filter.connect(out);
  out.connect(dest);
  // breathing: an LFO gently swelling the level
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = breathe;
  lfoGain.gain.value = gain * depth;
  lfo.connect(lfoGain).connect(out.gain);
  lfo.start();
  const oscs = freqs.map((f) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = f;
    osc.connect(filter);
    osc.start();
    return osc;
  });
  return (t) => [...oscs, lfo].forEach((o) => o.stop(t));
};

// A soft low heartbeat, for the slow trance-like pulse under some scapes.
const thump = (ctx, dest, t, gain = 0.06) => {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.frequency.setValueAtTime(70, t);
  osc.frequency.exponentialRampToValueAtTime(42, t + 0.25);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  osc.connect(g).connect(dest);
  osc.start(t);
  osc.stop(t + 0.55);
};

// ---- the four soundscapes ----------------------------------------------------
// Each returns { schedule(until), stop(at) }: schedule() is called a few times a
// second and queues any notes due before `until`.

const SA = midi(49); // C#3, a common tanpura tonic

function gita(ctx, out) {
  const stopDrone = hold(ctx, out, [SA / 2, cents(SA / 2, 4), SA], { gain: 0.05, cutoff: 600, breathe: 0.05 });
  // the tanpura's four strings, Pa Sa' Sa' Sa, round and round
  const strings = [SA * 0.75, SA * 2, SA * 2, SA];
  let next = ctx.currentTime + 0.2;
  let i = 0;
  let bellAt = ctx.currentTime + 4;
  let beatAt = ctx.currentTime + 1;
  return {
    schedule(until) {
      while (next < until) {
        pluck(ctx, out, next, strings[i % 4], { dur: 3.2, gain: 0.05, cutoff: 1900, buzz: 3 });
        next += i % 4 === 3 ? 1.1 : 0.75;
        i += 1;
      }
      while (bellAt < until) {
        strike(ctx, out, bellAt, Math.random() < 0.5 ? SA * 4 : SA * 3, { gain: 0.03, decay: 6 });
        bellAt += 9 + Math.random() * 6;
      }
      while (beatAt < until) {
        thump(ctx, out, beatAt, 0.035);
        beatAt += 1.5;
      }
    },
    stop: (t) => stopDrone(t),
  };
}

function psalm(ctx, out) {
  // bass, then three upper voices, in D minor: Dm, Bb, F, C
  const chords = [
    [38, 57, 62, 65],
    [34, 58, 62, 65],
    [41, 57, 60, 65],
    [36, 55, 60, 64],
  ];
  const CHORD = 8; // seconds each
  const vowel = ctx.createBiquadFilter(); // an "ah" formant for the choir
  vowel.type = 'peaking';
  vowel.frequency.value = 750;
  vowel.Q.value = 1.2;
  vowel.gain.value = 6;
  vowel.connect(out);
  let next = ctx.currentTime + 0.1;
  let i = 0;
  const voice = (t, note, bass) => {
    const g = ctx.createGain();
    const peak = bass ? 0.045 : 0.022;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 2.5);
    g.gain.setValueAtTime(peak, t + CHORD);
    g.gain.exponentialRampToValueAtTime(0.0001, t + CHORD + 3);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = bass ? 400 : 1300;
    filter.connect(g).connect(vowel);
    const detunes = bass ? [0] : [-7, 7];
    detunes.forEach((d) => {
      const osc = ctx.createOscillator();
      osc.type = bass ? 'triangle' : 'sawtooth';
      osc.frequency.value = cents(midi(note), d);
      osc.connect(filter);
      osc.start(t);
      osc.stop(t + CHORD + 3.1);
    });
    // an organ-like octave above, very quiet
    if (!bass) {
      const organ = ctx.createOscillator();
      organ.frequency.value = midi(note + 12);
      const og = ctx.createGain();
      og.gain.value = 0.25;
      organ.connect(og).connect(filter);
      organ.start(t);
      organ.stop(t + CHORD + 3.1);
    }
  };
  return {
    schedule(until) {
      while (next < until) {
        chords[i % chords.length].forEach((note, k) => voice(next, note, k === 0));
        next += CHORD;
        i += 1;
      }
    },
    stop: () => {},
  };
}

function buddhist(ctx, out) {
  // a low "om" that rises and falls about every twelve seconds
  const stopOm = hold(ctx, out, [midi(36), cents(midi(36), 5), midi(48)], {
    gain: 0.05,
    type: 'sawtooth',
    cutoff: 320,
    breathe: 0.083,
    depth: 0.8,
  });
  const bowls = [midi(55), midi(60), midi(62), midi(53)];
  let bowlAt = ctx.currentTime + 0.6;
  let beatAt = ctx.currentTime + 2;
  return {
    schedule(until) {
      while (bowlAt < until) {
        strike(ctx, out, bowlAt, bowls[Math.floor(Math.random() * bowls.length)], {
          gain: 0.06,
          decay: 10,
          partials: [1, 2.71, 5.15, 8.5],
          beat: 1.1,
        });
        bowlAt += 6 + Math.random() * 5;
      }
      while (beatAt < until) {
        thump(ctx, out, beatAt, 0.03);
        beatAt += 2;
      }
    },
    stop: (t) => stopOm(t),
  };
}

function guqin(ctx, out) {
  const stopPad = hold(ctx, out, [midi(50), midi(57), cents(midi(57), 6)], { gain: 0.025, cutoff: 900, breathe: 0.06 });
  // D gong mode, a Chinese five-note scale: D E F# A B, over two octaves
  const scale = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83];
  let step = 4;
  let next = ctx.currentTime + 0.5;
  let beatAt = ctx.currentTime + 1;
  return {
    schedule(until) {
      while (next < until) {
        if (Math.random() > 0.15) {
          // wander by small steps, drifting back toward the middle
          step += Math.round((Math.random() - 0.5) * 4) + (step > 7 ? -1 : step < 2 ? 1 : 0);
          step = Math.max(0, Math.min(scale.length - 1, step));
          const f = midi(scale[step]);
          pluck(ctx, out, next, f, { dur: 2.6, gain: 0.07, type: 'triangle', cutoff: 2600, bend: Math.random() < 0.3 ? 40 : 0 });
          // now and then, the octave below rings with it
          if (Math.random() < 0.2) pluck(ctx, out, next + 0.02, f / 2, { dur: 3, gain: 0.04, type: 'triangle', cutoff: 1400 });
        }
        next += [0.6, 0.9, 0.9, 1.2, 1.8][Math.floor(Math.random() * 5)];
      }
      while (beatAt < until) {
        thump(ctx, out, beatAt, 0.025);
        beatAt += 1.8;
      }
    },
    stop: (t) => stopPad(t),
  };
}

const SCAPES = { gita, psalm, buddhist, guqin };
// how much of each goes to the long room
const WET = { gita: 0.35, psalm: 0.75, buddhist: 0.55, guqin: 0.45 };
const FADE = 3; // seconds to cross-fade between chants

export function createZenAudio() {
  let ctx = null;
  let master = null;
  let reverb = null;
  let current = null; // { id, scape, gain }
  let timer = null;
  let suspendTimer = null;
  let muted = false;
  const volume = 0.9;

  const ensure = () => {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : volume;
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.ratio.value = 4;
      master.connect(limiter).connect(ctx.destination);
      reverb = ctx.createConvolver();
      reverb.buffer = makeImpulse(ctx);
      reverb.connect(master);
    }
    clearTimeout(suspendTimer);
    if (ctx.state === 'suspended') ctx.resume();
    if (!timer) {
      timer = setInterval(() => {
        if (current) current.scape.schedule(ctx.currentTime + 0.6);
      }, 120);
    }
    return true;
  };

  const fadeOut = (layer) => {
    const t = ctx.currentTime;
    layer.gain.gain.cancelScheduledValues(t);
    layer.gain.gain.setValueAtTime(layer.gain.gain.value, t);
    layer.gain.gain.linearRampToValueAtTime(0, t + FADE);
    layer.scape.stop(t + FADE + 0.1);
    setTimeout(() => layer.gain.disconnect(), (FADE + 4) * 1000);
  };

  return {
    play(id) {
      if (!SCAPES[id] || !ensure()) return;
      if (current && current.id === id) return;
      if (current) fadeOut(current);
      const t = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(1, t + FADE);
      const dry = ctx.createGain();
      dry.gain.value = 1 - WET[id] * 0.5;
      const wet = ctx.createGain();
      wet.gain.value = WET[id];
      gain.connect(dry).connect(master);
      gain.connect(wet).connect(reverb);
      const scape = SCAPES[id](ctx, gain);
      scape.schedule(t + 0.6);
      current = { id, scape, gain };
    },
    stop() {
      if (!ctx || !current) return;
      fadeOut(current);
      current = null;
      clearInterval(timer);
      timer = null;
      // let the tail ring out, then rest the audio thread
      suspendTimer = setTimeout(() => ctx && ctx.suspend(), (FADE + 4.5) * 1000);
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.3);
    },
    playing: () => (current ? current.id : null),
    dispose() {
      clearInterval(timer);
      clearTimeout(suspendTimer);
      timer = null;
      current = null;
      if (ctx) ctx.close();
      ctx = null;
    },
  };
}
