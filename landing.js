const aviator = document.querySelector('.aviator');
const track = document.querySelector('.rr-track');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let nextRun;

function run() {
  track.classList.add('crossing');
  // Measure the next start from this start. A crossing always ends within four seconds.
  nextRun = setTimeout(run, 10000 + Math.random() * 20000);
}

function applyMotionPreference() {
  clearTimeout(nextRun);
  track.classList.remove('crossing');
  if (motion.matches) {
    aviator.pause();
    aviator.classList.remove('playing');
    return;
  }
  nextRun = setTimeout(run, 1000);
  aviator.currentTime = 0;
  aviator.play().catch(() => aviator.classList.remove('playing'));
}

aviator.addEventListener('playing', () => aviator.classList.add('playing'));
aviator.addEventListener('ended', () => aviator.classList.remove('playing'));
aviator.addEventListener('error', () => aviator.classList.remove('playing'));
track.addEventListener('animationend', event => {
  if (event.animationName === 'rr-cross') track.classList.remove('crossing');
});
window.addEventListener('load', () => {
  applyMotionPreference();
  motion.addEventListener('change', applyMotionPreference);
}, { once: true });
