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
  quoteButton.textContent = show ? 'Hide preview' : 'Show preview';
}
showQuote(true);
quoteButton.hidden = false;
quoteButton.addEventListener('click', () => showQuote(Boolean(quote.hidden)));

const filmPanel = /** @type {HTMLElement} */ (document.getElementById('studio-film'));
const film = /** @type {HTMLVideoElement} */ (filmPanel.querySelector('video'));
const filmOpen = /** @type {HTMLAnchorElement} */ (document.querySelector('.film-open'));
const filmClose = /** @type {HTMLButtonElement} */ (filmPanel.querySelector('.film-close'));

filmOpen.addEventListener('click', event => {
  event.preventDefault();
  filmPanel.hidden = false;
  filmOpen.hidden = true;
  filmClose.focus({ preventScroll: true });
  film.play().catch(() => {}); // Native controls remain available if autoplay is blocked.
});
function closeFilm() {
  film.pause();
  filmPanel.hidden = true;
  filmOpen.hidden = false;
  filmOpen.focus({ preventScroll: true });
}
filmClose.addEventListener('click', closeFilm);
filmPanel.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeFilm();
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) film.pause();
  }).observe(filmPanel);
}

// Keep the main-navigation section indicator in sync with the visible home section.
const sectionNavItems = /** @type {{ link: HTMLAnchorElement, target: HTMLElement }[]} */ ([]);
for (const item of document.querySelectorAll('.site-nav-links a[data-nav-section]')) {
  const link = /** @type {HTMLAnchorElement} */ (item);
  const id = new URL(link.href, location.href).hash.slice(1);
  const target = id ? document.getElementById(id) : null;
  if (target) sectionNavItems.push({ link, target });
}

function updateSectionNav() {
  if (sectionNavItems.length === 0) return;

  const headerHeight = document.querySelector('.site-header')?.getBoundingClientRect().height ?? 0;
  const activationLine = Math.min(window.innerHeight * 0.45, headerHeight + 72);
  let activeItem = sectionNavItems[0];

  for (const item of sectionNavItems) {
    if (item.target.getBoundingClientRect().top <= activationLine) activeItem = item;
  }

  for (const item of sectionNavItems) {
    if (item === activeItem) item.link.setAttribute('aria-current', 'location');
    else item.link.removeAttribute('aria-current');
  }
}

let sectionNavFrame = 0;
function scheduleSectionNav() {
  if (sectionNavFrame) return;
  sectionNavFrame = requestAnimationFrame(() => {
    sectionNavFrame = 0;
    updateSectionNav();
  });
}

addEventListener('scroll', scheduleSectionNav, { passive: true });
addEventListener('resize', scheduleSectionNav);
updateSectionNav();

// FAQ accordion: keep at most one answer open.
const faqItems = document.querySelectorAll('.question-list details');
for (const item of faqItems) {
  item.addEventListener('toggle', () => {
    const details = /** @type {HTMLDetailsElement} */ (item);
    if (!details.open) return;
    for (const other of faqItems) {
      if (other === item) continue;
      const otherDetails = /** @type {HTMLDetailsElement} */ (other);
      otherDetails.open = false;
    }
  });
}

// Copy the contact email to the clipboard.
const copyEmailButton = /** @type {HTMLButtonElement | null} */ (
  document.querySelector('[data-copy-email]')
);
if (copyEmailButton) {
  copyEmailButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText('boyd@lianalabs.org');
      copyEmailButton.textContent = 'Copied';
      setTimeout(() => {
        copyEmailButton.textContent = 'Copy email';
      }, 1600);
    } catch {
      copyEmailButton.textContent = 'Copy unavailable';
    }
  });
}

// Back-to-top button stacked above the chat button; appears past halfway.
const toTopButton = /** @type {HTMLButtonElement} */ (document.getElementById('toTop'));
/** @returns {boolean} */
function pastHalfway() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  return scrollable > 0 && window.scrollY > scrollable / 2;
}
function syncToTop() {
  toTopButton.classList.toggle('is-visible', pastHalfway());
}
addEventListener('scroll', syncToTop, { passive: true });
addEventListener('resize', syncToTop);
toTopButton.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
});
syncToTop();

// Quote demo: editing spreadsheet amounts recalculates the PDF preview.
const amountInputs = document.querySelectorAll('[data-amount]');
const quoteAmounts = document.querySelectorAll('[data-quote-amount]');
const quoteTotal = /** @type {HTMLElement | null} */ (document.querySelector('[data-quote-total]'));
function syncQuote() {
  let total = 0;
  amountInputs.forEach((input, index) => {
    const value = Math.max(0, Number(/** @type {HTMLInputElement} */ (input).value) || 0);
    total += value;
    const target = quoteAmounts[index];
    if (target) target.textContent = '₩' + Math.round(value).toLocaleString('en-US');
  });
  if (quoteTotal) quoteTotal.textContent = '₩' + Math.round(total).toLocaleString('en-US');
}
for (const input of amountInputs) {
  input.addEventListener('input', syncQuote);
}
syncQuote();

// Route replay: redraw the walk map from the start.
const replayButton = /** @type {HTMLButtonElement} */ (document.getElementById('routeReplay'));
let replayTimer = 0;
replayButton.addEventListener('click', () => {
  clearInterval(replayTimer);
  previous = -1;
  if (reduce.matches) {
    drawWalk(1);
    return;
  }
  const startedAt = performance.now();
  replayTimer = setInterval(() => {
    const progress = Math.min(1, (performance.now() - startedAt) / 1600);
    drawWalk(progress);
    if (progress >= 1) clearInterval(replayTimer);
  }, 30);
});
