// The overview-to-detail move uses the same quartic camera easing as VANTA R.
const cameraQuart = t => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
const cameraCubic = t => 1 - (1 - t) ** 3;
const cameraMix = (a, b, t) => a + (b - a) * t;
const photoCache = new Map();
const overviewTargets = {
  nose: [.13, .57], bumper: [.12, .65], rear: [.86, .59],
  light: [.16, .55], grille: [.11, .60], hood: [.26, .49], arch: [.28, .61],
  gloss: [.57, .55], finish: [.62, .55], door: [.51, .58], dent: [.57, .55],
  roof: [.52, .43], glass: [.53, .47], sill: [.50, .72]
};
const closeups = {
  full: ['profile', .50, .58, 1, 'exterior'],
  structure: ['profile', .48, .68, 1.35, 'exterior'],
  nose: ['front', .21, .59, 1.04, 'exterior'],
  rear: ['paint', .82, .67, 1.06, 'exterior'],
  bumper: ['front', .20, .66, 1.14, 'exterior'],
  hood: ['roof', .29, .47, 1.09, 'exterior'],
  door: ['lacquer', .51, .58, 1, 'exterior'],
  dent: ['lacquer', .65, .56, 1.16, 'exterior'],
  arch: ['front-detail', .25, .65, 1.04, 'exterior'],
  sill: ['profile', .47, .71, 1.66, 'exterior'],
  light: ['front-detail', .15, .55, 1.13, 'exterior'],
  grille: ['front', .16, .64, 1.37, 'exterior'],
  gloss: ['paint', .63, .49, 1, 'exterior'],
  finish: ['lacquer', .53, .49, 1, 'exterior'],
  glass: ['roof', .45, .45, 1.2, 'exterior'],
  roof: ['roof', .51, .43, 1, 'exterior'],
  cabin: ['interior', .49, .48, 1, 'interior'],
  seats: ['seats', .47, .49, 1, 'interior'],
  leather: ['leather', .47, .47, 1, 'interior'],
  alcantara: ['../scenes/alcantara', .43, .47, 1, 'interior'],
  wash: ['water', .27, .49, 1, 'exterior'],
  moto: ['moto', .50, .54, 1, 'motorcycle'],
  retro: ['../scenes/retro', .50, .58, 1, 'classic'],
};

function preloadScene(shot) {
  if (!photoCache.has(shot.src)) {
    const image = new Image();
    image.src = shot.src;
    photoCache.set(shot.src, image.decode().then(() => image).catch(error => {
      photoCache.delete(shot.src);
      throw error;
    }));
  }
  return photoCache.get(shot.src);
}

function createConfiguratorCamera(stage) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(max-width:760px)');
  let version = 0;
  let raf = 0;
  const overview = {
    name: 'full', src: 'assets/studio/profile.webp', family: 'exterior',
    focalX: .50, focalY: .58, zoom: 1
  };
  let current = {node: stage.firstElementChild, shot: overview, pose: neutral(overview)};
  let desired = overview;
  let active;
  const opening = current.node;

  function neutral(shot) {
    return {zoom: shot.zoom, x: 0, y: 0};
  }

  function paint(frame, pose) {
    frame.pose = pose;
    frame.node.style.transform = `translate3d(${pose.x}px, ${pose.y}px, 0) scale(${pose.zoom})`;
  }

  const blend = (from, to, t) => ({
    zoom: cameraMix(from.zoom, to.zoom, t), x: cameraMix(from.x, to.x, t), y: cameraMix(from.y, to.y, t)
  });

  function aim(frame, x, y, zoom, aimX = .48, aimY = .49) {
    const {clientWidth: w, clientHeight: h} = stage;
    const image = frame.node.querySelector('img');
    const ratio = image.naturalWidth / image.naturalHeight || 16 / 9;
    const imageW = Math.max(w, h * ratio), imageH = imageW / ratio;
    const position = (size, panel, point, target) => {
      const onScreen = (panel - size) / 2 + size * point;
      const wanted = panel * target - panel * .5 - (onScreen - panel * .5) * zoom;
      const edge = (zoom - 1) * panel / 2;
      return Math.max(-edge, Math.min(edge, wanted));
    };
    return {zoom, x: position(imageW, w, x, aimX), y: position(imageH, h, y, aimY)};
  }

  function finish(frame) {
    if (!frame) return;
    cancelAnimationFrame(raf);
    active = null;
    current = frame;
    frame.node.style.opacity = '1';
    const base = frame.node === opening || frame.shot.zoom === 1 ? neutral(frame.shot)
      : aim(frame, frame.shot.focalX, frame.shot.focalY, frame.shot.zoom);
    paint(frame, base);
    stage.replaceChildren(frame.node);
    stage.dataset.scene = frame.shot.name;
    stage.dataset.phase = 'idle';
  }

  function freeze() {
    version++;
    cancelAnimationFrame(raf);
    if (active && Number(active.to.node.style.opacity) > .5) current = active.to;
    active = null;
    stage.replaceChildren(current.node);
    current.node.style.opacity = '1';
    stage.dataset.phase = 'idle';
  }

  async function move(name, onError) {
    const [image, focalX, focalY, zoom, family] = closeups[name] || closeups.full;
    const shot = {name, src: 'assets/studio/' + image + '.webp', focalX, focalY, zoom, family};
    freeze();
    desired = shot;
    const request = version;
    let node;
    try {
      if (name === 'full') node = opening;
      else {
        const source = await preloadScene(shot);
        node = document.createElement('div');
        node.className = 'camera-plate';
        const imageNode = source.cloneNode();
        imageNode.alt = '';
        node.append(imageNode);
      }
    } catch {
      if (request === version) onError?.();
      return;
    }
    if (request !== version) return;
    const incoming = {node, shot, pose: neutral(shot)};
    if (reducedMotion.matches || current.shot.name === shot.name || node === current.node) {
      finish(incoming);
      return;
    }
    const from = current;
    const mobile = portrait.matches;
    const entersCabin = family === 'interior' && from.shot.family === 'exterior';
    const returnsWide = name === 'full';
    const [exitX, exitY] = entersCabin ? [.56, .46] : from.shot.src === overview.src
      ? overviewTargets[name] ?? [focalX, focalY] : [.48, .52];
    const exitZoom = from.node === opening ? (mobile ? 1.36 : 1.88) : from.pose.zoom + (mobile ? .08 : .16);
    const exitPose = aim(from, exitX, exitY, exitZoom);
    const nextPose = node === opening || zoom === 1 ? neutral(shot) : aim(incoming, focalX, focalY, zoom);
    const entryPose = returnsWide ? {...nextPose, zoom: 1.16}
      : aim(incoming, .50, .50, zoom + (entersCabin ? .28 : .09), .50, .50);
    const hold = returnsWide ? 100 : entersCabin ? 420 : 310;
    const fade = entersCabin ? 260 : 220;
    const duration = returnsWide ? 660 : entersCabin ? 1000 : 820;
    const startPose = {...from.pose};
    incoming.node.style.opacity = '0';
    paint(incoming, entryPose);
    stage.append(node);
    active = {to: incoming};
    stage.dataset.phase = 'approach';
    let start;
    function tick(now) {
      start ??= now;
      const elapsed = now - start;
      const clamp = t => Math.max(0, Math.min(1, t));
      const travel = cameraQuart(clamp(elapsed / (hold + fade * .58)));
      const reveal = cameraCubic(clamp((elapsed - hold) / fade));
      const settle = cameraCubic(clamp((elapsed - hold) / (duration - hold)));
      paint(from, blend(startPose, exitPose, travel));
      paint(incoming, blend(entryPose, nextPose, settle));
      incoming.node.style.opacity = String(reveal);
      if (elapsed >= hold) stage.dataset.phase = 'arrival';
      if (elapsed < duration) raf = requestAnimationFrame(tick);
      else finish(incoming);
    }
    raf = requestAnimationFrame(tick);
  }

  new ResizeObserver(() => {
    if (!active && current.node.isConnected && stage.clientWidth && stage.clientHeight) finish(current);
  }).observe(stage);
  portrait.addEventListener('change', () => { if (!active && stage.clientWidth) finish(current); });
  reducedMotion.addEventListener('change', () => { if (active && reducedMotion.matches) finish(active.to); });
  stage.dataset.scene = 'full';
  stage.dataset.phase = 'idle';
  for (const name of ['gloss', 'cabin', 'nose']) {
    void preloadScene({src: 'assets/studio/' + closeups[name][0] + '.webp'}).catch(() => {});
  }
  return {move, freeze, resume() { if (current.shot.name !== desired.name) void move(desired.name); }};
}
