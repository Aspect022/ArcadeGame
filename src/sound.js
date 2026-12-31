// Short beeps instead of sound files. Each note is [frequency, length in seconds].
const NOTES = {
  hit: [[220, 0.04]],
  move: [[330, 0.03]],
  point: [[660, 0.05], [880, 0.07]],
  miss: [[220, 0.12], [165, 0.18]],
  lose: [[330, 0.14], [262, 0.14], [196, 0.3]],
  win: [[523, 0.09], [659, 0.09], [784, 0.2]],
};

let audio;
let on = localStorage.getItem("arcadeSound") !== "off";

export const soundOn = () => on;

export function toggleSound() {
  on = !on;
  localStorage.setItem("arcadeSound", on ? "on" : "off");
}

export function play(name) {
  if (!on) return;
  audio ??= new AudioContext();
  let time = audio.currentTime;
  for (const [frequency, length] of NOTES[name]) {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = "square";
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.05, time);
    volume.gain.exponentialRampToValueAtTime(0.001, time + length);
    tone.connect(volume).connect(audio.destination);
    tone.start(time);
    tone.stop(time + length);
    time += length;
  }
}
