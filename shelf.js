// What's on the shelf, left to right. Sizes are the real objects' in millimetres.
// Books use assets/shelf/<id>.webp (front cover) and <id>-spine.webp.
// Albums use <id>.webp, with the spine typed in `ink` on `color`.
const books = [
  { id: 'b1', title: 'Fathers and Children', by: 'Ivan Turgenev', width: 127, height: 203, thick: 13, color: '#fcab1b' },
  { id: 'b2', title: 'A Portrait of Shunkin', by: 'Jun’ichiro Tanizaki', width: 139, height: 190, thick: 12, color: '#b5705a' },
  { id: 'b10', title: 'The Question of Bruno', by: 'Aleksandar Hemon', width: 132, height: 203, thick: 18, color: '#c4061c' },
  { id: 'b4', title: 'Rejection', by: 'Tony Tulathimutte', width: 140, height: 210, thick: 23, color: '#3a2c33' },
  { id: 'b6', title: 'Approaching Eye Level', by: 'Vivian Gornick', width: 135, height: 208, thick: 13, color: '#ff8a1f' },
  { id: 'b7', title: 'A Woman’s Story', by: 'Annie Ernaux', width: 136, height: 208, thick: 8, color: '#4a3d37' },
  { id: 'b5', title: 'Letters to a Young Poet', by: 'Rainer Maria Rilke', width: 126, height: 193, thick: 15, color: '#000e1b' },
  { id: 'b9', title: 'Rodham', by: 'Curtis Sittenfeld', width: 132, height: 203, thick: 27, color: '#c41d1b' },
];
const albums = [
  { id: 'a1', title: 'Bright Flight', by: 'Silver Jews', color: '#68314d', ink: '#fff' },
  { id: 'a10', title: 'Comedown Machine', by: 'The Strokes', color: '#d0302f', ink: '#efe2c6' },
  { id: 'a9', title: 'Heaven or Las Vegas', by: 'Cocteau Twins', color: '#2e3478', ink: '#a8e05a' },
  { id: 'a8', title: 'Norman Fucking Rockwell', by: 'Lana del Rey', color: '#c3dd6a', ink: '#000' },
].map((album) => ({ ...album, width: 125, height: 125, thick: 10.4, album: true }));

const settings = {
  size: 1.15,      // screen pixels per real millimetre
  spacing: 18,     // millimetres between neighbours
  divide: 0,       // millimetres between the last book's cover and the first album
  isometric: true, // everything turned to the same angle, with no perspective
  angle: 33,       // that angle, in degrees
  perspective: 6,  // only used when isometric is false: higher is more dramatic
  hover: true,     // open things on hover instead of on click (touch screens always tap)
};
const TILT = 20; // isometric only: how far we look down on the shelf, in degrees
const TIGHTEST = { spacing: 9, divide: 20 }; // on narrow screens gaps close up to these before anything shrinks
const CLEAR = 16; // millimetres kept free on each side of the open object

const shelf = document.querySelector('.shelf');
const stage = shelf.querySelector('.stage');
const row = shelf.querySelector('.row');
const caption = shelf.querySelector('.caption');
const items = [...books, ...albums];

const div = (className, parent) => {
  const el = document.createElement('div');
  el.className = className;
  parent.append(el);
  return el;
};

for (const item of items) {
  const li = document.createElement('li');
  li.className = item.album ? 'item album' : 'item';
  const vars = {
    width: item.width, height: item.height, thick: item.thick, color: item.color,
    pages: item.album ? item.color : '#ece5d6',
    spine: item.album ? `linear-gradient(${item.color}, ${item.color})` : `url("${new URL(`assets/shelf/${item.id}-spine.webp`, document.baseURI)}")`,
  };
  for (const key in vars) li.style.setProperty(`--${key}`, vars[key]);

  const box = div('box', li);
  div('shadow', box);
  box.setAttribute('role', 'button');
  box.setAttribute('aria-label', `${item.title} by ${item.by}`);
  for (const face of ['back', 'edge', 'top', 'cover', 'spine']) item[face] = div(`face ${face}`, box);
  if (item.album) {
    const label = div('label', item.spine);
    label.style.setProperty('--ink', item.ink);
    const title = document.createElement('b');
    title.textContent = item.title;
    label.append(title, ` ${item.by}`);
  }
  item.li = li;
  item.box = box;
  row.append(li);
}

let open = -1;
const canHover = matchMedia('(hover: hover)');
const hovering = () => settings.hover && canHover.matches;
let mm;  // pixels per millimetre actually in use
let gap; // millimetres between objects actually in use
let lean = 0; // isometric only: sine of the angle, so width * lean is how far a cover shows to the right
let stepPx = 80; // touch only: pixels of swipe per object

// Work out each object's resting centre, with the whole row centred on zero
function layout() {
  const limit = document.documentElement.clientWidth - 48;
  const turn = settings.isometric ? (settings.angle * Math.PI) / 180 : 0;
  lean = Math.sin(turn);
  for (const item of items) item.slot = item.thick / Math.cos(turn); // turned objects need a wider slot
  // The last cover of each group sticks out past its slot
  const overhang = books.at(-1).width * lean;
  const thickness = items.reduce((sum, item) => sum + item.slot, 0) + overhang + albums.at(-1).width * lean;
  const gaps = items.length - 2; // every gap but the divide
  const room = (limit / settings.size - thickness) / (settings.spacing * gaps + settings.divide || 1);
  const fit = (key) => Math.min(settings[key], Math.max(settings[key] * room, TIGHTEST[key]));
  gap = fit('spacing');
  const divide = fit('divide');
  const total = thickness + gap * gaps + divide;
  mm = Math.min(settings.size, limit / total);
  shelf.style.setProperty('--mm', `${mm}px`);
  shelf.style.setProperty('--distance', 11000 / settings.perspective);
  shelf.classList.toggle('isometric', settings.isometric);
  shelf.style.setProperty('--angle', settings.isometric ? settings.angle : 0);
  shelf.style.setProperty('--tilt', settings.isometric ? TILT : 0);
  let edge = -total / 2;
  items.forEach((item, i) => {
    item.rest = edge + item.slot / 2;
    edge += item.slot + (i === books.length - 1 ? overhang + divide : gap);
  });
  // How far the shelf slides between one object opening and the next: a swipe of this many pixels
  // moves along by one, so the books follow the finger
  let travel = 0;
  for (let k = 0; k < items.length - 1; k++) travel += Math.abs(positions(k)[k + 1].x - positions(k + 1)[k + 1].x);
  stepPx = Math.max(48, (travel / (items.length - 1)) * mm);
  if (motion) settle(true);
  else show(open);
}

// Where everything stands, in millimetres, while item k is open (-1: nothing open)
function positions(k) {
  const chosen = items[k];
  // A click brings the item to the middle. On hover it opens where it stands, so it stays under the cursor.
  let centre = 0;
  if (chosen && hovering()) {
    const reach = Math.max(0, document.documentElement.clientWidth / mm / 2 - chosen.width / 2 - 10);
    centre = Math.max(-reach, Math.min(reach, chosen.rest));
  }
  return items.map((item, i) => {
    // Spines flush with the front of the shelf, whatever the angle
    let x = item.rest + (item.width / 2) * lean;
    let z = (-item.width / 2) * Math.sqrt(1 - lean * lean);
    if (item === chosen) {
      x = centre;
      z = 10;
    } else if (chosen) {
      const side = Math.sign(i - k);
      x += side * (chosen.width / 2 + CLEAR + gap / 2 - chosen.thick / 2) + centre - chosen.rest;
      if (side < 0) x -= items[k - 1].width * lean; // keep leaning covers clear of the open one
    }
    return { x, z };
  });
}

function show(next) {
  open = next;
  const chosen = items[open];
  const at = positions(open);
  items.forEach((item, i) => {
    item.li.style.setProperty('--x', at[i].x);
    item.li.style.setProperty('--z', at[i].z);
    item.li.style.removeProperty('--p');
    item.li.classList.toggle('open', item === chosen);
    item.box.setAttribute('aria-pressed', item === chosen);
    item.box.tabIndex = i === Math.max(open, 0) ? 0 : -1; // one tab stop, arrows do the rest
  });
  setCaption(chosen);
}

// Books' titles take the place of "What I'm reading" on the left, albums' of "What I'm listening to"
// on the right. The last title stays in place while it fades out.
function setCaption(item) {
  shelf.classList.toggle('has-open', !!item);
  if (!item) return;
  shelf.dataset.side = item.album ? 'right' : 'left';
  const title = document.createElement('em');
  title.textContent = item.title;
  const by = document.createElement('span');
  by.className = 'by';
  by.textContent = ` by ${item.by}`;
  caption.replaceChildren(title, by);
}

const step = (by) => show(open < 0 ? (by > 0 ? 0 : items.length - 1) : Math.min(items.length - 1, Math.max(0, open + by)));
// Spines are thin on a phone, so a tap that lands in a gap picks the closest one
function nearest(e) {
  const box = stage.getBoundingClientRect();
  const x = (e.clientX - box.left - box.width / 2) / mm;
  const i = items.reduce((best, item, n) => (Math.abs(item.rest - x) < Math.abs(items[best].rest - x) ? n : best), 0);
  if (lean) {
    // Turned covers fill the space to the right of their spine, so pick the last spine passed
    const last = items.findLastIndex((item) => item.rest - item.slot / 2 <= x);
    const over = last >= 0 && x - items[last].rest < items[last].width * lean + items[last].thick;
    const up = (row.getBoundingClientRect().bottom - e.clientY) / mm;
    return over && up > 0 && up < items[last].height ? last : -1;
  }
  const near = Math.abs(items[i].rest - x) < (i === open ? items[i].width / 2 : items[i].thick / 2 + gap);
  const height = (row.getBoundingClientRect().bottom - e.clientY) / mm;
  return near && height > 0 && height < items[i].height ? i : -1;
}
const indexAt = (target) => items.findIndex((item) => item.li.contains(target));

// Drag or swipe to move along the shelf; a click or tap opens and closes
let drag = null;
let dragged = false;
let pointer = ''; // the kind last pressed; Safari doesn't report it on clicks

stage.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  pointer = e.pointerType;
  if (row.contains(document.activeElement)) document.activeElement.blur();
  dragged = false;
  if ((hovering() && e.pointerType === 'mouse') || e.pointerType === 'touch') return;
  drag = { id: e.pointerId, x: e.clientX, from: indexAt(e.target) };
});
stage.addEventListener('pointermove', (e) => {
  if (drag?.id !== e.pointerId) return;
  const distance = drag.x - e.clientX;
  if (Math.abs(distance) < (dragged ? 44 : 14)) return;
  if (!dragged) {
    dragged = true;
    stage.setPointerCapture(e.pointerId);
    if (open < 0 && drag.from >= 0) show(drag.from);
    else step(Math.sign(distance));
  } else {
    step(Math.sign(distance));
  }
  drag.x = e.clientX;
});
for (const type of ['pointerup', 'pointercancel']) {
  stage.addEventListener(type, () => {
    drag = null;
    setTimeout(() => { dragged = false; }); // after the click this may still trigger
  });
}

// On hover, pick by where things stand on the closed shelf, so nothing flickers as they move apart
stage.addEventListener('pointermove', (e) => {
  if (!hovering() || e.pointerType !== 'mouse') return;
  const i = nearest(e);
  if (i !== open) show(i);
});
stage.addEventListener('pointerleave', (e) => {
  if (hovering() && e.pointerType === 'mouse') show(-1);
});

stage.addEventListener('click', (e) => {
  if (dragged || (hovering() && pointer === 'mouse')) return;
  let i = indexAt(e.target);
  if (pointer === 'touch') {
    // Taps glide there through the same motion as swipes
    const current = motion ? (motion.c > 0.5 ? Math.round(motion.f) : -1) : open;
    if (i < 0 && current < 0) i = nearest(e);
    glide(i === current ? -1 : i);
    return;
  }
  if (i < 0 && open < 0) i = nearest(e);
  show(i === open ? -1 : i);
});

// ---------- Touch: the shelf follows the finger, then glides to rest ----------
// motion.f is how far along the shelf we are (2.4 = between the third and fourth objects, mostly the
// third); motion.c is how open the shelf is (0 closed, 1 open). Both ease towards their targets
// on a spring, so a flick carries on and slows down naturally.
let motion = null;
let frame = 0;
const STIFF = 120; // spring stiffness; lower is lazier
const DAMP = 2 * Math.sqrt(STIFF); // critically damped: no wobble at the end
const last = items.length - 1;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function render() {
  const { f, c } = motion;
  const fc = clamp(f, 0, last);
  const lo = Math.floor(fc);
  const hi = Math.min(lo + 1, last);
  const t = fc - lo;
  const a = positions(lo);
  const b = positions(hi);
  const shut = positions(-1);
  const stretch = (fc - f) * stepPx / mm * 0.5; // past either end the shelf gives a little, like rubber
  items.forEach((item, i) => {
    let x = a[i].x + (b[i].x - a[i].x) * t;
    let z = a[i].z + (b[i].z - a[i].z) * t;
    x = shut[i].x + (x - shut[i].x) * c + stretch;
    z = shut[i].z + (z - shut[i].z) * c;
    const o = ((i === lo ? 1 - t : 0) + (i === hi && hi !== lo ? t : 0)) * c;
    // Turning lags behind sliding: an object opens once its neighbours have made room, and closes
    // before they move back in, so covers never pass through each other
    item.li.style.setProperty('--x', x);
    item.li.style.setProperty('--z', z);
    item.li.style.setProperty('--p', o ** 1.8);
  });
  const near = Math.round(fc);
  setCaption(c > 0.5 ? items[near] : null);
}

function begin(f, c) {
  if (!motion) {
    motion = { f, c, vf: 0, vc: 0, tf: f, tc: c, held: false };
    shelf.classList.add('moving');
  }
}

function glide(i) {
  if (!motion) begin(open < 0 ? Math.max(i, 0) : open, open < 0 ? 0 : 1);
  if (i < 0) motion.tc = 0;
  else {
    if (motion.c < 0.02) { motion.f = i; motion.vf = 0; } // opening from closed: start where tapped
    motion.tf = i;
    motion.tc = 1;
  }
  run();
}

function run() {
  cancelAnimationFrame(frame);
  let then = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.032, (now - then) / 1000);
    then = now;
    const m = motion;
    if (!m) return;
    if (!m.held) {
      m.vf += (STIFF * (m.tf - m.f) - DAMP * m.vf) * dt;
      m.f += m.vf * dt;
    }
    m.vc += (STIFF * (m.tc - m.c) - DAMP * m.vc) * dt;
    m.c = clamp(m.c + m.vc * dt, 0, 1);
    render();
    const still = Math.abs(m.tf - m.f) < 0.002 && Math.abs(m.vf) < 0.01 && Math.abs(m.tc - m.c) < 0.002 && Math.abs(m.vc) < 0.01;
    if (still && !m.held) settle();
    else frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

// Hand back to the ordinary resting state, which is exactly where the motion ended up
function settle(now) {
  cancelAnimationFrame(frame);
  const m = motion;
  motion = null;
  show(m.tc < 0.5 ? -1 : clamp(Math.round(now ? m.f : m.tf), 0, last));
  requestAnimationFrame(() => shelf.classList.remove('moving'));
}

let touch = null;
stage.addEventListener('touchstart', (e) => {
  if (e.touches.length > 1) { touch = null; return; }
  const p = e.touches[0];
  touch = { x0: p.clientX, y0: p.clientY, x: p.clientX, way: '', samples: [], from: indexAt(e.target) };
}, { passive: true });

stage.addEventListener('touchmove', (e) => {
  if (!touch) return;
  const p = e.touches[0];
  if (!touch.way) {
    const dx = p.clientX - touch.x0;
    const dy = p.clientY - touch.y0;
    if (Math.hypot(dx, dy) < 3) return;
    // Anything closer to sideways than up-and-down belongs to the shelf, and the page stays still
    touch.way = Math.abs(dx) >= Math.abs(dy) * 0.7 ? 'side' : 'page';
    if (touch.way === 'side') {
      dragged = true;
      const startAt = open >= 0 ? open : touch.from >= 0 ? touch.from : clamp(nearest({ clientX: touch.x0, clientY: touch.y0 }), 0, last);
      begin(startAt, open >= 0 ? 1 : 0);
      motion.held = true;
      motion.tc = 1;
      motion.raw = motion.f;
      run();
    }
  }
  if (touch.way !== 'side') return;
  e.preventDefault();
  const m = motion;
  m.raw -= (p.clientX - touch.x) / stepPx;
  touch.x = p.clientX;
  // Past the ends the shelf resists
  m.f = m.raw < 0 ? m.raw * 0.35 : m.raw > last ? last + (m.raw - last) * 0.35 : m.raw;
  touch.samples.push([e.timeStamp, m.raw]);
  while (touch.samples.length > 2 && e.timeStamp - touch.samples[0][0] > 100) touch.samples.shift();
}, { passive: false });

const lift = (e) => {
  if (touch?.way === 'side' && motion) {
    const s = touch.samples;
    let v = 0; // objects per second
    if (s.length > 1 && e.timeStamp - s.at(-1)[0] < 80) v = (s.at(-1)[1] - s[0][1]) / Math.max(0.016, (s.at(-1)[0] - s[0][0]) / 1000);
    const m = motion;
    m.held = false;
    m.vf = clamp(v, -25, 25);
    // Where a flick of this speed would coast to, rounded to the nearest object
    m.tf = clamp(Math.round(m.f + m.vf * 0.16), 0, last);
    m.f = clamp(m.f, -0.5, last + 0.5);
    run();
    setTimeout(() => { dragged = false; }, 50);
  }
  touch = null;
};
stage.addEventListener('touchend', lift);
stage.addEventListener('touchcancel', lift);

// Sideways trackpad scrolling moves along the shelf; vertical scrolling is left alone
let wheel = 0;
let wheelAt = 0;
stage.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
  e.preventDefault();
  if (e.timeStamp - wheelAt > 200) wheel = 0;
  wheelAt = e.timeStamp;
  wheel += e.deltaX;
  if (Math.abs(wheel) < 60) return;
  step(Math.sign(wheel));
  wheel = 0;
}, { passive: false });

row.addEventListener('keydown', (e) => {
  const focused = indexAt(e.target);
  if (e.key === 'ArrowRight') step(1);
  else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key === 'Escape') show(-1);
  else if (e.key === 'Enter' || e.key === ' ') show(focused === open ? -1 : focused);
  else return;
  e.preventDefault();
  items[Math.max(open, 0)].box.focus({ preventScroll: true });
});

layout();
addEventListener('resize', layout);

// Covers are only fetched once the shelf is getting close
new IntersectionObserver((entries, observer) => {
  if (!entries.some((entry) => entry.isIntersecting)) return;
  observer.disconnect();
  for (const item of items) {
    item.cover.style.backgroundImage = `url("assets/shelf/${item.id}.webp")`;
  }
}, { rootMargin: '800px' }).observe(stage);
