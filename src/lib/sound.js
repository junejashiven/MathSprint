let enabled = true;
try {
  enabled = localStorage.getItem("ms_sound") !== "off";
} catch {}

export function isSoundOn() {
  return enabled;
}

export function setSoundOn(on) {
  enabled = !!on;
  try { localStorage.setItem("ms_sound", on ? "on" : "off"); } catch {}
}

function beep(freq, duration, type = "sine", gain = 0.04) {
  if (!enabled) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.value = gain;
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.stop(ctx.currentTime + duration);
    setTimeout(() => ctx.close(), (duration + 0.05) * 1000);
  } catch {}
}

export function sfxCorrect() {
  beep(660, 0.08, "sine", 0.05);
  setTimeout(() => beep(880, 0.1, "sine", 0.04), 70);
}

export function sfxWrong() {
  beep(200, 0.15, "square", 0.03);
}

export function sfxClick() {
  beep(420, 0.04, "triangle", 0.03);
}

export function sfxReward() {
  beep(523, 0.08);
  setTimeout(() => beep(659, 0.08), 80);
  setTimeout(() => beep(784, 0.12), 160);
}
