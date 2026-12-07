const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const map = /** @type {HTMLCanvasElement} */ (document.querySelector('.map canvas'));
const ctx = map.getContext('2d');
/** @type {[number, number][]} */
const route = [
  [58, 310],
  [91, 268],
  [136, 276],
  [187, 218],
  [222, 212],
  [251, 169],
  [306, 155],
  [347, 108],
  [401, 100],
  [452, 58],
];
let previous = -1;
/** @param {number} progress */
function drawWalk(progress) {
  if (!ctx || previous === progress) return;
  previous = progress;
  ctx.clearRect(0, 0, map.width, map.height);
  ctx.fillStyle = '#cfdfb8';
  ctx.fillRect(0, 0, map.width, map.height);
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = '#edf3df';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(i * 68 - 150, 0);
    ctx.lineTo(i * 68 + 85, 440);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(-65, 440);
  ctx.bezierCurveTo(199, 470, 279, 308, 345, 260);
  ctx.quadraticCurveTo(438, 203, 580, 234);
  ctx.lineTo(580, 440);
  ctx.closePath();
  ctx.fillStyle = '#a9c7bd';
  ctx.fill();
  ctx.fillStyle = '#b8cf9e';
  ctx.beginPath();
  ctx.ellipse(299, 192, 70, 27, -0.48, 0, 2 * Math.PI);
  ctx.fill();
  ctx.strokeStyle = '#faf7e9';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(16, 305);
  ctx.bezierCurveTo(146, 175, 237, 258, 330, 135);
  ctx.quadraticCurveTo(370, 84, 510, 70);
  ctx.stroke();
  ctx.fillStyle = '#3e594a';
  ctx.font = '19px sans-serif';
  ctx.fillText('Reed trail', 265, 238);
  ctx.fillText('Riverside entrance', 20, 350);
  const position = progress * (route.length - 1);
  const step = Math.floor(position);
  ctx.beginPath();
  ctx.moveTo(...route[0]);
  for (let i = 1; i <= step; i++) ctx.lineTo(...route[i]);
  if (step < route.length - 1) {
    const [x, y] = route[step],
      [nx, ny] = route[step + 1];
    ctx.lineTo(x + (nx - x) * (position - step), y + (ny - y) * (position - step));
  }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#295746';
  ctx.lineWidth = 10;
  ctx.stroke();
}

drawWalk(1);

const hero = /** @type {HTMLElement} */ (document.querySelector('.hero'));
let frame = 0;
function renderHero() {
  frame = 0;
  if (reduce.matches) {
    hero.style.removeProperty('--hero-p');
    return;
  }
  const bounds = hero.getBoundingClientRect();
  const progress = Math.min(1, Math.max(0, -bounds.top / bounds.height));
  hero.style.setProperty('--hero-p', progress.toFixed(3));
}
function scheduleHero() {
  if (!frame) frame = requestAnimationFrame(renderHero);
}
function syncMotion() {
  document.documentElement.classList.toggle('motion', !reduce.matches);
  scheduleHero();
}
addEventListener('scroll', scheduleHero, { passive: true });
addEventListener('resize', scheduleHero);
reduce.addEventListener('change', syncMotion);
syncMotion();

const photo = /** @type {HTMLDetailsElement} */ (document.getElementById('walk-photo'));
const pin = /** @type {HTMLButtonElement} */ (document.querySelector('.map-pin'));
pin.addEventListener('click', () => {
  photo.open = !photo.open;
});
photo.addEventListener('toggle', () => {
  pin.setAttribute('aria-expanded', String(photo.open));
  pin.setAttribute('aria-label', photo.open ? 'Hide riverside photo' : 'Show riverside photo');
});

const quoteButton = /** @type {HTMLButtonElement} */ (document.querySelector('.quote-toggle'));
const quote = /** @type {HTMLElement} */ (document.getElementById('quote-result'));
const quoteEmpty = /** @type {HTMLElement} */ (document.querySelector('.quote-empty'));
/** @param {boolean} show */
function showQuote(show) {
  quote.hidden = !show;
  quoteEmpty.hidden = show;
  quoteButton.setAttribute('aria-expanded', String(show));
  quoteButton.textContent = show ? 'Reset preview' : 'Build quote';
}
showQuote(true);
quoteButton.hidden = false;
quoteButton.addEventListener('click', () => showQuote(Boolean(quote.hidden)));

const film = /** @type {HTMLVideoElement} */ (document.querySelector('.kiln-film video'));
const filmToggle = /** @type {HTMLButtonElement} */ (document.querySelector('.film-toggle'));
let filmVisible = false;
/** @type {boolean | null} */
let playbackPreference = null;
function syncFilm() {
  if (filmVisible && (playbackPreference ?? !reduce.matches)) {
    film.play().catch(() => {});
  } else {
    film.pause();
  }
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      filmVisible = entry.isIntersecting && entry.intersectionRatio >= 0.35;
      syncFilm();
    },
    { threshold: 0.35 },
  );
  observer.observe(film);
}
filmToggle.hidden = false;
filmToggle.addEventListener('click', () => {
  playbackPreference = film.paused;
  if (playbackPreference) film.play().catch(() => {});
  else film.pause();
});
film.addEventListener('play', () => {
  filmToggle.textContent = 'Pause video';
});
film.addEventListener('pause', () => {
  filmToggle.textContent = 'Play video';
});
reduce.addEventListener('change', syncFilm);
