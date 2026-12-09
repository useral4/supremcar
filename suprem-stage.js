'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const arrow = '<svg aria-hidden="true"><use href="#next-icon"/></svg>';
const entries = new Map(groups.flatMap(group => group.entries.map(([name, path]) => [path, {name, group}])));
const sceneOptions = [
  [
    ['/kuzovnoj-remont', 'Кузовной ремонт', 'scenes/paint-intro-start.webp'],
    ['/pokraska-avto', 'Покраска кузова', 'scenes/paint-intro-end.webp', 'Подготовка поверхности'],
    ['/polirovka-kuzova-avtomobilya', 'Полировка', 'studio/paint.webp', 'Лак крупным планом'],
    ['/detejling', 'Детейлинг', null, 'Уход за кузовом']
  ],
  [
    ['/pokraska-avto/pokraska-bampera-avtomobilya', 'Покраска бампера', null, 'Подготовка пластика'],
    ['/pokraska-avto/pokraska-dverej-avtomobilya', 'Покраска двери', null, 'Подготовка дверной панели'],
    ['/pokraska-avto/pokraska-kryshi-avtomobilya', 'Покраска крыши', null, 'Подготовка крыши']
  ],
  [
    ['/himchistka-salona-avtomobilya', 'Химчистка', null, null, 53],
    ['/detejling/detejling-salona-avtomobilya', 'Детейлинг', null, null, 62],
    ['/khimchistka-salona-avtomobilya/khimchistka-kozhanogo-salona', 'Чистка кожи', null, null, 58],
    ['/tyuning-atele/pereshivka-salona-avtomobilya', 'Перешивка', null, null, 54],
    ['/tyuning-atele/pereshivka-salona-avtomobilya/peretyazhka-salona-alkantaroj', 'Алькантара', null, null, 57]
  ]
].map(list => list.map(([path, label, file, sub, focus]) => {
  const entry = entries.get(path);
  return {path, label, file: file ?? wideServicePhotos.get(path),
    sub: focus ? servicePresentation(path, entry).zone : sub, focus, ...entry};
}));
const track = $('#track');
const world = $('#world');
const overlay = $('#interior');
const controls = [$('#ticker'), $('#wheelCards'), $('#matCards')];
const state = {step: 0, selected: [0, 0, 0], position: 0, zoom: 0};
const library = createStageLibrary((path, origin) => {
  serviceOrigin = origin;
  focusStep = true;
  navigateService(path);
});
const routes = ['home', 'details', 'interior', 'contacts'];
let activeRoute = 'home';
let serviceOrigin;
let selectionMotion;
const sceneFilms = new Map([[0, 'paint-intro'], [3, 'detailing-film']]);
const startedFilms = new Map();
const tones = ['#1a0809', '#151111', '#120b0b', '#110d0d'];
const layers = [], buttons = [[], [], []];
let geometry, pending, busy = false, focusStep = false, lastGesture = 0, touch;

const clamp = t => Math.max(0, Math.min(1, t));
const out = t => 1 - (1 - t) ** 3;
const quart = t => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
const cubic = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const paintCurve = [[0, 15], [.25 / .53, 64], [1, 316]];
const cabinCurve = [[0, 9], [.07, 14], [.15, 19], [.22, 25], [.28, 29], [.37, 38], [.43, 62], [.52, 110], [.58, 200], [.65, 330]].map(([t, r]) => [t / .65, r]);
const wipeCurve = [[0, 0], [.03, .03], [.086, .26], [.157, .53], [.229, .68], [.3, .77], [.371, .85], [.443, .895], [.57, .945], [.72, .975], [1, 1]];

function curve(samples, t, log = false) {
  let i = 1;
  while (i < samples.length - 1 && t > samples[i][0]) i++;
  const [[a, x], [b, y]] = [samples[i - 1], samples[i]];
  const p = clamp((t - a) / (b - a));
  return log ? x * (y / x) ** p : x + (y - x) * p;
}

function tween(ms, render, easing = t => t, delay = 0) {
  if (reduce.matches) { render(1); return Promise.resolve(); }
  return new Promise(resolve => {
    const start = performance.now() + delay;
    function tick(now) {
      if (now < start) { requestAnimationFrame(tick); return; }
      const t = clamp((now - start) / ms);
      render(easing(t));
      if (t < 1) requestAnimationFrame(tick); else resolve();
    }
    requestAnimationFrame(tick);
  });
}

function make(tag, className, parent) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (parent) parent.append(node);
  return node;
}

function picture(file, parent, lazy = true) {
  const image = make('img', '', parent);
  image.loading = lazy ? 'lazy' : 'eager';
  image.src = 'assets/' + file;
  image.alt = '';
  image.draggable = false;
  return image;
}

function showSceneFilm(index) {
  const file = sceneFilms.get(index);
  if (!file || startedFilms.has(index)) return;
  if (reduce.matches || navigator.connection?.saveData || document.hidden) return;
  const scene = make('div', 'hero-intro', layers[index]);
  scene.setAttribute('aria-hidden', 'true');
  const video = make('video', '', scene);
  video.muted = true;
  video.playsInline = true;
  video.preload = 'none';
  const stop = index === 0 ? null : make('button', 'intro-stop', $('#dark'));
  if (stop) {
    stop.type = 'button';
    stop.hidden = true;
    stop.title = 'Пропустить видео детейлинга';
    stop.setAttribute('aria-label', stop.title);
    stop.innerHTML = '<svg aria-hidden="true"><use href="#skip-icon"/></svg>';
    stop.onclick = () => void holdLastFrame(true);
  }
  let closed = false;
  let settling = false;

  function dismiss() {
    if (closed) return;
    closed = true;
    video.pause();
    video.removeAttribute('src');
    video.load();
    scene.remove();
    stop?.remove();
    reduce.removeEventListener('change', dismiss);
    document.removeEventListener('visibilitychange', hideInBackground);
  }
  function hideInBackground() {
    if (document.hidden && !video.ended) dismiss();
  }
  function pauseIntro(restoreFocus = false) {
    video.pause();
    if (stop) {
      if (restoreFocus && document.activeElement === stop) buttons[0][index].focus({preventScroll: true});
      stop.hidden = true;
    }
    document.removeEventListener('visibilitychange', hideInBackground);
  }
  async function holdLastFrame(advance = false) {
    if (closed || settling) return;
    pauseIntro(true);
    if (index === 0) {
      // The paint layer owns the final frame; never leave it on the body layer.
      const lastFrame = layers[1].querySelector('img');
      lastFrame.loading = 'eager';
      try { await lastFrame.decode(); } catch { dismiss(); return; }
      if (!closed && advance && activeRoute === 'home' && state.selected[0] === 0 && !busy) {
        request('film-end', 1);
      } else if (!busy) dismiss();
      return;
    }
    settling = true;
    const still = new Image();
    still.src = 'assets/scenes/' + file + '-end.webp';
    still.alt = '';
    try { await still.decode(); } catch { dismiss(); return; }
    if (closed) return;
    scene.replaceChildren(still);
    video.removeAttribute('src');
    video.load();
    scene.hidden = false;
  }

  scene.hidden = true;
  video.addEventListener('playing', () => {
    scene.hidden = false;
    if (stop) stop.hidden = false;
  }, {once: true});
  video.addEventListener('ended', () => void holdLastFrame(true), {once: true});
  video.addEventListener('error', dismiss, {once: true});
  reduce.addEventListener('change', dismiss);
  document.addEventListener('visibilitychange', hideInBackground);
  startedFilms.set(index, () => {
    if (closed || settling) return;
    if (scene.hidden) { dismiss(); return; }
    pauseIntro();
    return index === 0 ? dismiss : holdLastFrame;
  });
  video.src = 'assets/scenes/' + file + (matchMedia('(max-width: 700px)').matches ? '-mobile' : '') + '.mp4';
  video.play().catch(dismiss);
}

const detailLayers = [], cabinLayers = [];
for (const [step, list] of sceneOptions.entries()) {
  list.forEach((item, index) => {
    if (!item.group) throw Error('Unknown service: ' + item.path);
    const control = make('button', ['tk', 'wc', 'mc'][step], step === 0 ? track : controls[step]);
    control.type = 'button';
    const number = String(index + 1).padStart(2, '0');
    if (step === 0) {
      control.innerHTML = '<small aria-hidden="true">' + number + '</small><span>' + item.label + '</span>'
        + (item.sub ? '<span class="ticker-sub">' + item.sub + '</span>' : '');
      const layer = make('div', 'paint', $('#layers'));
      layer.style.backgroundColor = tones[index];
      const photo = make('div', index < 2 ? 'overview-photo film-frame' : 'overview-photo', layer);
      photo.classList.toggle('overview-wide', index >= 2 && wideServicePhotos.has(item.path));
      picture(item.file, photo, index !== 0);
      layers.push(layer);
    } else {
      control.innerHTML = '<div><b>' + number + ' ' + item.label + '</b><small>' + item.sub + '</small></div>';
      picture(item.file, control);
      const layer = make('div', 'shot', $('#frame'));
      layer.classList.add(step === 1 ? 'wide-scene' : 'cabin-work');
      if (item.focus) layer.style.setProperty('--work-focus', item.focus + '%');
      picture(item.file, layer);
      (step === 1 ? detailLayers : cabinLayers).push(layer);
    }
    control.onclick = () => request('option', index);
    buttons[step].push(control);
  });
}

function radius(x, y) {
  return Math.hypot(Math.max(x, geometry.w - x), Math.max(y, geometry.h - y));
}
function circle(el, r, x, y) { el.style.clipPath = 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'; }
function setLayers(list, index) {
  list.forEach((el, i) => {
    el.hidden = i !== index;
    for (const prop of ['clip-path', 'z-index', 'opacity', 'transform', 'filter']) el.style.removeProperty(prop);
  });
}

function renderCamera() {
  const {ox, oy} = geometry;
  world.style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + (1 + 1.23 * state.zoom) + ') translate(' + (-ox) + 'px,' + (-oy) + 'px)';
}
function hub() {
  const {ox, oy, hubX, hubY} = geometry, scale = 1 + 1.23 * state.zoom;
  return [ox + (hubX - ox) * scale, oy + (hubY - oy) * scale];
}
function renderTicker() {
  track.style.transform = 'translateX(' + (geometry.w / 2 - state.position * geometry.spacing) + 'px)';
  buttons[0].forEach((el, i) => {
    const delta = clamp(Math.abs(i - state.position));
    el.style.left = i * geometry.spacing + 'px';
    el.style.opacity = 1 - .52 * delta;
    el.style.transform = 'scale(' + (1 - .14 * delta) + ')';
  });
}
function layout() {
  const w = innerWidth, h = innerHeight, mobile = w <= 600, tablet = w <= 1100;
  const header = $('.header').getBoundingClientRect().bottom;
  const cy = tablet ? header + (mobile ? .34 : .40) * (h - header) : .46 * h;
  const k = Math.min(w * (mobile ? .94 : tablet ? .8 : .55), h * .38 * 3296 / 961) / 3296;
  const left = w / 2 - 1878 * k, top = cy - 1104 * k, oy = top + 1601 * k;
  const hubX = left + 903 * k, hubY = top + 1333 * k, target = w * (tablet ? .5 : .36);
  geometry = {w, h, cy, ox: (2.23 * hubX - target) / 1.23, oy, hubX, hubY, spacing: mobile ? 130 : 242};
  $('#ticker').style.top = Math.min(h - 184, tablet ? oy + 46 : Math.max(.57 * h, oy) + 32) + 'px';
  placeMobileControls();
  $('#wheelCards').style.top = tablet ? '' : Math.max(header + 16, h / 2 - 182) + 'px';
  renderCamera(); renderTicker();
}

function placeMobileControls() {
  const dark = $('#dark');
  if (!geometry || geometry.w > 600 || dark.hidden || state.step === 3) return;
  const active = controls[state.step];
  if (active.hidden) return;
  if (state.step === 0) {
    const tickerLimit = $('.selection').getBoundingClientRect().top - active.offsetHeight - 8;
    active.style.top = Math.max($('.header').offsetHeight, Math.min(geometry.oy + 46, tickerLimit)) + 'px';
  } else {
    dark.style.setProperty('--scene-copy-bottom', (dark.clientHeight - active.getBoundingClientRect().top + 8) + 'px');
  }
}

function updateSelection() {
  const item = sceneOptions[state.step]?.[state.selected[state.step]];
  for (const [step, options] of buttons.entries()) {
    options.forEach((node, i) => node.setAttribute('aria-pressed', String(i === state.selected[step])));
  }
  if (!item) return;
  const {description} = servicePresentation(item.path, item);
  $('#selected-name').textContent = item.name;
  $('#selected-description').textContent = description;
  const sceneNote = $('#selection-scene');
  sceneNote.hidden = state.step === 0 && !item.sub;
  sceneNote.textContent = item.sub ? item.sub + ' · Иллюстрация' : '';
  $('#selected-link').href = serviceHref(item.path);
  $('#selected-link').dataset.servicePath = item.path;
  $('#dark').dataset.step = state.step;
  $('#dark').classList.toggle('has-overview-photo', state.step === 0);
  if (state.step === 2) {
    const rail = controls[2], card = buttons[2][state.selected[2]];
    const r = rail.getBoundingClientRect(), c = card.getBoundingClientRect();
    if (c.right > r.right || c.left < r.left) rail.scrollLeft += c.left - r.left - 3;
  }
}

const navOrder = ['services', 'works', 'home', 'details', 'interior', 'articles', 'contacts'];
function paintHeader(from, to) {
  const key = value => value.startsWith('service/') ? 'services' : value;
  const start = navOrder.indexOf(key(from)), end = navOrder.indexOf(key(to));
  $$('[data-nav]').forEach(link => {
    if (link.dataset.nav === key(to)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  return tween(440, t => {
    const links = $('.tabs').querySelectorAll('a');
    const first = links[start], last = links[end], pill = $('.pill');
    pill.style.width = (first.offsetWidth + (last.offsetWidth - first.offsetWidth) * t) + 'px';
    pill.style.transform = 'translateX(' + (first.offsetLeft + (last.offsetLeft - first.offsetLeft) * t) + 'px)';
  }, out);
}

function showControls(previous, next) {
  controls.forEach((node, i) => {
    node.hidden = i !== next;
    node.inert = i !== next;
  });
  if (next === 3 || previous === next) return;
  const items = next ? [...controls[next].children] : [controls[next]];
  items.forEach((node, i) => {
    node.style.opacity = '0';
    void tween(next === 2 ? 200 : 500, t => { node.style.opacity = String(t); }, out, 100 + i * 75);
  });
}

async function changeOption(next, sameFrame = false) {
  const step = state.step, old = state.selected[step];
  if (step === 3 || next === old) return;
  const settleFilm = step === 0 ? startedFilms.get(old)?.() : null;
  if (!sameFrame && step === 0 && old + next === 1) {
    const copy = $('.selection');
    selectionMotion?.cancel();
    let swapped = false;
    const midpoint = .4;
    // Both shots stay at a fixed scale; the brief dip hides the change of angle.
    await tween(480, t => {
      if (t >= midpoint && !swapped) {
        swapped = true;
        state.selected[step] = next;
        updateSelection();
        setLayers(layers, next);
        void settleFilm?.();
      }
      const opacity = String(swapped ? cubic((t - midpoint) / (1 - midpoint)) : 1 - cubic(t / midpoint));
      layers[swapped ? next : old].style.opacity = opacity;
      copy.style.opacity = opacity;
      state.position = old + (next - old) * cubic(t);
      renderTicker();
    });
    layers[next].style.opacity = '';
    copy.style.opacity = '';
    return;
  }
  state.selected[step] = next;
  updateSelection();
  if (!reduce.matches && !sameFrame) {
    selectionMotion?.cancel();
    selectionMotion = $('.selection').animate([
      {opacity: .46, transform: 'translateY(7px)'},
      {opacity: 1, transform: 'translateY(0)'}
    ], {duration: 420, easing: 'cubic-bezier(.22,1,.36,1)'});
  }
  const list = [layers, detailLayers, cabinLayers][step];
  const incoming = list[next];
  incoming.hidden = false;
  incoming.style.zIndex = '2';
  list[old].style.zIndex = '1';
  if (sameFrame) {
    setLayers(list, next);
    await tween(480, t => { state.position = old + (next - old) * t; renderTicker(); }, cubic);
  } else if (step === 0) {
    const x = geometry.w * .5, y = geometry.cy;
    circle(incoming, 0, x, y);
    await Promise.all([
      tween(620, t => { state.position = old + (next - old) * t; renderTicker(); }, cubic),
      tween(530, t => circle(incoming, radius(x, y) * curve(paintCurve, t, true) / 316, x, y), undefined, 100)
    ]);
  } else if (step === 1) {
    const direction = Math.sign(next - old);
    const push = t => {
      incoming.style.clipPath = direction > 0 ? `inset(0 0 0 ${100 * (1 - t)}%)` : `inset(0 ${100 * (1 - t)}% 0 0)`;
      incoming.style.transform = `translateX(${direction * 12 * (1 - t)}%) scale(${1 + .06 * (1 - t)})`;
      list[old].style.transform = `translateX(${-direction * 7 * t}%) scale(${1 + .14 * t})`;
    };
    push(0);
    await tween(560, push, cubic);
  } else {
    const focus = t => {
      incoming.style.opacity = String(t);
      incoming.style.transform = `scale(${1 + .065 * (1 - t)})`;
      incoming.style.filter = `blur(${5 * (1 - t)}px)`;
      list[old].style.filter = `blur(${4 * t}px)`;
    };
    focus(0);
    await tween(510, focus, out);
  }
  setLayers(list, next);
  void settleFilm?.();
  if (step === 0 && !pending) showSceneFilm(next);
}

function animateZoom(next, delay = 0) {
  const from = state.zoom;
  return tween(1250, t => { state.zoom = from + (next - from) * t; renderCamera(); }, quart, delay);
}
async function revealInterior(step, delay) {
  const collection = step === 1 ? detailLayers : cabinLayers;
  setLayers([...detailLayers, ...cabinLayers], [...detailLayers, ...cabinLayers].indexOf(collection[state.selected[step]]));
  overlay.hidden = false;
  const [x0, y0] = hub();
  circle(overlay, 0, x0, y0);
  await tween(650, t => {
    const [x, y] = hub();
    const value = curve(cabinCurve, t, true);
    circle(overlay, radius(x, y) * value / 330, x, y);
    $('#frame').style.transformOrigin = x + 'px ' + y + 'px';
    $('#frame').style.transform = 'scale(' + (330 / value) ** .45 + ')';
  }, undefined, delay);
  overlay.style.clipPath = '';
  $('#frame').style.transform = '';
}

async function verticalArrival(from, next) {
  const all = [...detailLayers, ...cabinLayers];
  const layerAt = step => (step === 1 ? detailLayers : cabinLayers)[state.selected[step]];
  const incoming = layerAt(next), outgoing = from ? layerAt(from) : null;
  const direction = next === 2 ? 1 : -1;
  setLayers(all, outgoing ? all.indexOf(outgoing) : -1);
  incoming.hidden = false;
  incoming.style.zIndex = '2';
  overlay.hidden = false;
  const arrival = t => {
    const edge = 100 * (1 - t);
    incoming.style.clipPath = direction > 0 ? `inset(${edge}% 0 0 0)` : `inset(0 0 ${edge}% 0)`;
    incoming.style.transform = `translateY(${direction * 14 * (1 - t)}%) scale(${1 + .17 * (1 - t)})`;
    if (outgoing) outgoing.style.transform = `translateY(${-direction * 6 * t}%) scale(${1 + .14 * t})`;
  };
  arrival(0);
  await tween(760, arrival, cubic, from ? 0 : 210);
  setLayers(all, all.indexOf(incoming));
}

function diagonalSheet(panel, t, entering) {
  const offset = (entering ? 112 * (1 - t) : -112 * t);
  if (entering) {
    panel.style.clipPath = `polygon(${offset + 8 * (1 - t)}% 0,100% 0,100% 100%,${offset - 8 * (1 - t)}% 100%)`;
  } else {
    panel.style.clipPath = `polygon(0 0,${100 + offset + 8 * t}% 0,${100 + offset - 8 * t}% 100%,0 100%)`;
  }
}

async function changeStep(next, behindSheet = false) {
  const from = state.step;
  if (next === from) return;
  const panel = $('#light');
  if (behindSheet && next !== 3) {
    state.step = next;
    panel.hidden = true;
    panel.inert = true;
    $('#dark').inert = false;
    updateSelection();
    showControls(next, next);
    state.zoom = next ? 1 : 0;
    renderCamera();
    overlay.hidden = next === 0;
    overlay.style.clipPath = '';
    if (next) {
      const all = [...detailLayers, ...cabinLayers];
      setLayers(all, all.indexOf((next === 1 ? detailLayers : cabinLayers)[state.selected[next]]));
    }
    return;
  }
  state.step = next;
  if (next === 3) {
    panel.hidden = false; panel.inert = false; $('#dark').inert = true;
    diagonalSheet(panel, 0, true);
    await Promise.all([
      tween(970, t => diagonalSheet(panel, t, true), t => curve(wipeCurve, t)),
      tween(1220, t => { $('#topbox').style.transform = 'translateX(' + (-geometry.w * .23 * (1 - t)) + 'px)'; }, out)
    ]);
    panel.style.clipPath = '';
    $('#topbox').style.transform = '';
  } else {
    $('#dark').inert = false;
    updateSelection();
    showControls(from, next);
    if (from === 3) {
      panel.inert = true;
      state.zoom = next ? 1 : 0;
      renderCamera();
      overlay.hidden = next === 0;
      if (next) {
        const all = [...detailLayers, ...cabinLayers];
        setLayers(all, all.indexOf((next === 1 ? detailLayers : cabinLayers)[state.selected[next]]));
      }
      await tween(970, t => diagonalSheet(panel, t, false), t => curve(wipeCurve, t));
      panel.hidden = true;
      panel.style.clipPath = '';
    } else if (next === 2 || (from === 2 && next === 1)) {
      await Promise.all([from === 0 ? animateZoom(1) : null, verticalArrival(from, next)]);
    } else if (next === 1) {
      overlay.hidden = true;
      await Promise.all([animateZoom(1, from ? 0 : 350), revealInterior(next, from ? 210 : 520)]);
    } else {
      const close = overlay.hidden ? null : tween(650, t => {
        const [x, y] = hub();
        circle(overlay, radius(x, y) * (1 - t) ** 2, x, y);
      });
      await Promise.all([animateZoom(0), close]);
      overlay.hidden = true;
      overlay.style.clipPath = '';
    }
  }
}

function viewFor(route) {
  if (route === 'services') return $('#library');
  if (route === 'works') return $('#portfolio');
  if (route.startsWith('service/')) return $('#service-detail');
  return null;
}

function serviceEdge(anchor, t) {
  const edge = 112 * t;
  const skew = 9 * (1 - t);
  return `polygon(0 ${anchor * (1 - t) - edge + skew}%,100% ${anchor * (1 - t) - edge - skew}%,100% ${anchor * (1 - t) + edge - skew}%,0 ${anchor * (1 - t) + edge + skew}%)`;
}

function serviceMotion(panel, origin, entering) {
  if (reduce.matches) return Promise.resolve();
  const anchor = origin ? clamp(origin / geometry.h) * 100 : 61;
  const media = $('#library-detail-photo');
  const copy = $('.library-detail-copy');
  const paint = t => {
    const value = entering ? t : 1 - t;
    panel.style.clipPath = serviceEdge(anchor, value);
    media.style.transform = `scale(${1.105 - .105 * value}) translateY(${(1 - value) * 6}%)`;
    const text = out(clamp((value - .34) / .66));
    copy.style.opacity = String(text);
    copy.style.transform = `translateY(${14 * (1 - text)}px)`;
  };
  paint(0);
  return tween(entering ? 760 : 550, paint, cubic).finally(() => {
    panel.style.clipPath = '';
    media.style.transform = '';
    copy.style.opacity = '';
    copy.style.transform = '';
  });
}

async function changeRoute(next) {
  const from = activeRoute;
  if (from === next) return;
  if (from === 'services') library.closeSuggestions();
  const settleFilm = from === 'home' ? startedFilms.get(state.selected[0])?.() : null;
  const outgoing = viewFor(from), incoming = viewFor(next);
  const dark = $('#dark'), light = $('#light');
  const header = paintHeader(from, next);
  const isService = next.startsWith('service/');
  const detail = isService ? library.openService(next.slice(7)) : null;
  if (next === 'works') void library.prepareWorks();
  if (incoming === outgoing && incoming) {
    activeRoute = next;
    await Promise.all([header, detail?.ready]);
    detail?.play();
    return;
  }
  if (incoming) {
    incoming.hidden = false;
    incoming.inert = false;
    dark.inert = true;
    light.inert = true;
    if (outgoing) outgoing.inert = true;
    incoming.style.zIndex = '28';
    const reveal = t => {
      const edge = (1 - t) * 100;
      incoming.style.clipPath = next === 'works' ? `inset(${edge}% 0 0 0)` : `inset(0 0 0 ${edge}%)`;
    };
    if (isService) {
      if (!reduce.matches) incoming.style.clipPath = serviceEdge(61, 0);
      await Promise.race([detail?.ready ?? Promise.resolve(), new Promise(resolve => setTimeout(resolve, 160))]);
      await Promise.all([header, serviceMotion(incoming, serviceOrigin, true)]);
      serviceOrigin = undefined;
      if (!pending) detail?.play();
    } else if (from.startsWith('service/') && next === 'services') {
      incoming.style.zIndex = '26';
      outgoing.style.zIndex = '29';
      const link = library.lastServiceLink();
      const rect = link?.getBoundingClientRect();
      const target = rect && rect.top > $('.header').offsetHeight && rect.bottom < geometry.h
        ? rect.top + rect.height / 2 : undefined;
      await Promise.all([header, serviceMotion(outgoing, target, false)]);
      outgoing.style.zIndex = '';
      if (focusStep) link?.focus({preventScroll: true});
    } else {
      if (!reduce.matches) reveal(0);
      await Promise.all([header, tween(680, reveal, cubic)]);
    }
    incoming.style.clipPath = '';
    incoming.style.zIndex = '';
    if (outgoing) outgoing.hidden = true;
    if (outgoing === $('#service-detail')) library.leaveService();
  } else {
    const stage = changeStep(routes.indexOf(next), Boolean(outgoing));
    if (outgoing) {
      outgoing.inert = true;
      await Promise.all([header, stage, tween(720, t => diagonalSheet(outgoing, t, false), t => curve(wipeCurve, t))]);
      outgoing.hidden = true;
      outgoing.style.clipPath = '';
      if (outgoing === $('#service-detail')) library.leaveService();
      dark.inert = next === 'contacts';
      light.inert = next !== 'contacts';
    } else await Promise.all([header, stage]);
  }
  activeRoute = next;
  if (from === 'works') library.leaveWorks();
  void settleFilm?.();
  if (focusStep && !(next === 'services' && from.startsWith('service/') && document.activeElement?.matches('[data-last-opened]')) && !document.activeElement?.closest('.header')) {
    const key = next.startsWith('service/') ? 'services' : next;
    const focusTarget = matchMedia('(max-width: 600px)').matches ? $('.mobile-menu summary') : $(`.tabs [data-nav="${key}"]`);
    focusTarget?.focus({preventScroll: true});
  }
  focusStep = false;
}

function routeFromHash() {
  const route = location.hash.slice(1);
  if (!route && history.state?.servicePath && library.hasService(history.state.servicePath)) {
    return 'service' + history.state.servicePath;
  }
  return [...routes, 'services', 'works'].includes(route) || (route.startsWith('service/') && library.hasService(route.slice(7)))
    ? route : 'home';
}

function request(type, value) {
  if (type !== 'route' && pending?.[0] === 'route') return;
  pending = [type, value];
  if (!busy) void run();
}
async function run() {
  busy = true;
  try {
    while (pending) {
      const [type, value] = pending;
      pending = null;
      if (type === 'route') await changeRoute(value);
      else if (!viewFor(activeRoute) && state.step !== 3) {
        const i = type === 'shift' ? state.selected[state.step] + value : value;
        await changeOption(Math.max(0, Math.min(sceneOptions[state.step].length - 1, i)), type === 'film-end');
      }
    }
  } finally { busy = false; }
}

$('.header').append($('#header').content.cloneNode(true));
const mobileMenu = $('.mobile-menu');
const mobileToggle = mobileMenu.querySelector('summary');
mobileMenu.querySelector('nav').append(...$$('.header .tabs a').map(link => link.cloneNode(true)));
mobileMenu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !mobileMenu.open) return;
  event.preventDefault();
  event.stopPropagation();
  mobileMenu.open = false;
  mobileToggle.focus();
});
document.addEventListener('pointerdown', event => {
  if (mobileMenu.open && !mobileMenu.contains(event.target)) mobileMenu.open = false;
});
mobileMenu.addEventListener('click', event => {
  if (event.target.closest('a')) {
    mobileMenu.open = false;
    if (event.detail === 0) mobileToggle.focus();
  }
});
$$('[data-site-footer]').forEach(node => node.replaceWith($('#site-footer').content.cloneNode(true)));
const shellURL = new URL(location.href);
shellURL.hash = '';
if (location.protocol !== 'file:') {
  const base = document.createElement('base');
  base.href = shellURL.href;
  document.head.prepend(base);
  $$('[data-nav="services"]').forEach(link => { link.href = localPageHref('/services'); });
}
function navigateService(path) {
  const hash = '#service' + path;
  if (location.protocol !== 'file:' && library.hasService(path)) {
    const url = localPageHref(path);
    if (location.pathname !== url || location.hash) history.pushState({servicePath: path}, '', url);
    request('route', 'service' + path);
  } else if (location.pathname !== shellURL.pathname) {
    history.pushState(null, '', new URL(hash, shellURL));
    request('route', 'service' + path);
  } else location.hash = hash;
}
document.addEventListener('click', event => {
  const link = event.target.closest('a[href^="#"], a[data-service-path], a[data-nav="services"]');
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (link.dataset.nav === 'works' && activeRoute === 'works' && library.backWork()) {
    event.preventDefault();
    return;
  }
  if (event.detail === 0) focusStep = true;
  if (link.dataset.nav === 'services') {
    event.preventDefault();
    if (location.pathname !== shellURL.pathname) {
      history.pushState(null, '', new URL('#services', shellURL));
      request('route', 'services');
    } else location.hash = '#services';
    return;
  }
  const path = link.dataset.servicePath;
  if (path || link.hash.startsWith('#service/')) {
    const rect = link.getBoundingClientRect();
    serviceOrigin = rect.top + rect.height / 2;
  }
  if (path) {
    event.preventDefault();
    navigateService(path);
  } else if (location.pathname !== shellURL.pathname) {
    event.preventDefault();
    history.pushState(null, '', new URL(link.hash, shellURL));
    request('route', routeFromHash());
  }
});
window.addEventListener('hashchange', () => request('route', routeFromHash()));
window.addEventListener('popstate', () => { if (location.protocol !== 'file:') request('route', routeFromHash()); });
$('#dark').addEventListener('wheel', event => {
  if (event.ctrlKey || Math.abs(event.deltaY) < 5 || event.target.closest('#matCards, .tabs')) return;
  event.preventDefault();
  if (performance.now() - lastGesture < 650) return;
  lastGesture = performance.now();
  request('shift', Math.sign(event.deltaY));
}, {passive: false});
$('#dark').addEventListener('touchstart', event => { touch = event.touches[0]?.clientX; }, {passive: true});
$('#dark').addEventListener('touchend', event => {
  if (event.target.closest('button,a,#matCards,.tabs')) return;
  const delta = event.changedTouches[0].clientX - touch;
  if (Math.abs(delta) > 50) request('shift', -Math.sign(delta));
}, {passive: true});
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest('input,textarea,select,.header')) return;
  if (activeRoute === 'works' && event.key === 'Escape' && library.backWork()) {
    event.preventDefault();
    return;
  }
  const sign = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-1, ArrowDown:1}[event.key];
  if (sign && activeRoute === 'works' && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    if (library.shiftWork(sign)) event.preventDefault();
  } else if (sign && !viewFor(activeRoute) && state.step !== 3) {
    event.preventDefault(); request('shift', sign);
  }
});
const pointer = $('#arrow');
$('#dark').addEventListener('pointermove', event => {
  const left = event.clientX < geometry.w / 2;
  pointer.style.opacity = state.step === 0 && !event.target.closest('button,a,header,aside') && !reduce.matches ? '1' : '0';
  pointer.style.transform = 'translate(' + (event.clientX + 16) + 'px,' + (event.clientY + 12) + 'px) rotate(' + (left ? 180 : 0) + 'deg)';
});
$('#dark').addEventListener('pointerleave', () => { pointer.style.opacity = '0'; });
$('#dark').addEventListener('click', event => {
  if (state.step === 0 && !event.target.closest('button,a,header,aside')) request('shift', event.clientX < geometry.w / 2 ? -1 : 1);
});
updateSelection();
setLayers(layers, 0);
void paintHeader('home', 'home');
layout();
window.addEventListener('resize', layout);
window.addEventListener('resize', () => { if (!busy) void paintHeader(activeRoute, activeRoute); });
const sceneLayoutObserver = new ResizeObserver(placeMobileControls);
for (const node of [$('.selection'), ...controls]) sceneLayoutObserver.observe(node);
$('#app').inert = false;
const initialRoute = routeFromHash();
request('route', initialRoute);
void tween(700, t => { $('#app').style.opacity = String(t); }, out).then(() => {
  if (initialRoute === 'home' && activeRoute === 'home' && !busy && state.selected[0] === 0) showSceneFilm(0);
});
