const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const home = $('#home');
const workButtons = [];
const filters = ['Все услуги', ...groups.map(group => group.name), 'По маркам'];
const catalogEntries = new Map([...groups, ...brands].flatMap(group =>
  group.entries.map(([label, path]) => [path, {label, group}])));
let view = 'home';
let work = 0;
let filter = 0;
let activeView;
let viewAnimation;
let touch;
let lastWheel = 0;
let lastWheelAt = 0;
function picture(src, alt = '') {
  const image = new Image();
  image.src = 'assets/' + src;
  image.alt = alt;
  return image;
}

const detailPlayer = createClipPlayer($('.service-stage'));
const homeCamera = createConfiguratorCamera($('.home-stage'));
const homeGroupNames = ['Кузовной ремонт', 'Покраска', 'Тюнинг', 'Детейлинг', 'Полировка',
  'Химчистка', 'Мойка', 'Другие услуги', 'По маркам'];
const homeGroupButtons = [];
const homeOptions = $('#home-options');
const homeBrand = $('#home-brand');
let homeGroup = 0;
let homeSelection = '';

function renderHomeOptions() {
  const current = homeGroup === groups.length ? brands[Number(homeBrand.value)] : groups[homeGroup];
  homeOptions.replaceChildren();
  for (const [index, [label, path]] of current.entries.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'config-option';
    const number = document.createElement('span');
    number.className = 'config-number';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = String(index + 1).padStart(2, '0');
    const name = document.createElement('span');
    name.textContent = label;
    button.append(number, name);
    button.dataset.path = path;
    button.setAttribute('aria-pressed', String(path === homeSelection));
    button.addEventListener('click', () => selectHomeService(path));
    homeOptions.append(button);
  }
  homeOptions.scrollLeft = 0;
  updateRailButtons();
}

function updateRailButtons() {
  const options = [...homeOptions.children];
  const active = options.findIndex(button => button.dataset.path === homeSelection);
  $('.rail-prev').disabled = active <= 0;
  $('.rail-next').disabled = active === options.length - 1;
}

function selectHomeService(path) {
  homeSelection = path;
  const entry = catalogEntries.get(path);
  const shot = servicePresentation(path, entry);
  $('#home-service-title').textContent = entry.label;
  $('#home-service-description').textContent = shot.description;
  $('#home-service-link').href = '#service' + path;
  $('#home-zone').textContent = shot.zone;
  $('#home-copy').hidden = false;
  $('.config-caption').hidden = false;
  home.classList.add('has-selection');
  $$('#home-options button').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.path === path)));
  const selected = homeOptions.querySelector('[aria-pressed="true"]');
  if (selected) {
    const center = selected.offsetLeft + selected.offsetWidth / 2 - homeOptions.clientWidth / 2;
    homeOptions.scrollTo({left: center, behavior: reduced.matches ? 'instant' : 'smooth'});
  }
  updateRailButtons();
  void homeCamera.move(shot.shot, () => { $('#home-zone').textContent = 'Иллюстрация недоступна'; });
}

function selectHomeGroup(index) {
  homeGroup = index;
  homeGroupButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  $('#home-brand-field').hidden = index !== groups.length;
  renderHomeOptions();
  selectHomeService(homeOptions.firstElementChild.dataset.path);
}

for (const [index, label] of homeGroupNames.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.setAttribute('aria-pressed', String(index === homeGroup));
  button.addEventListener('click', () => selectHomeGroup(index));
  homeGroupButtons.push(button);
  $('#home-groups').append(button);
}
brands.forEach(({name}, index) => homeBrand.add(new Option(name, String(index))));
homeBrand.addEventListener('change', () => selectHomeGroup(groups.length));
renderHomeOptions();

function selectWork(index) {
  if (!works[index]) return;
  work = index;
  const item = works[index];
  workButtons.forEach((button, i) => {
    button.setAttribute('aria-pressed', i === index);
  });
  const image = picture(item.photo, item.car + ': ' + item.title.toLowerCase());
  $('#work-car').textContent = item.car;
  $('#work-title').textContent = item.title;
  $('#work-link').href = site + '/vypolnennye-raboty/' + item.path;
  image.decode().then(() => {
    if (work === index) $('.work-photo').replaceChildren(image);
  }).catch(() => {});
}

const normalize = value => value.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim();
function renderCatalog() {
  const terms = normalize($('#query').value).split(/\s+/).filter(Boolean);
  const chosen = filter === 0 ? (terms.length ? [...groups, ...brands] : groups)
    : filter === filters.length - 1 ? brands : [groups[filter - 1]];
  const result = $('#results');
  result.replaceChildren();
  let count = 0;
  for (const group of chosen) {
    const matches = group.entries.filter(([label, path]) =>
      terms.every(term => normalize(label + ' ' + group.name + ' ' + path).includes(term)));
    if (!matches.length) continue;
    count += matches.length;
    const section = document.createElement('section');
    section.className = 'group';
    const heading = document.createElement('h3');
    heading.textContent = group.name;
    const list = document.createElement('ul');
    list.className = 'services-list';
    for (const [label, path] of matches) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#service' + path;
      link.dataset.source = site + path;
      link.textContent = label;
      link.insertAdjacentHTML('beforeend', icon('up'));
      item.append(link);
      list.append(item);
    }
    section.append(heading, list);
    result.append(section);
  }
  $('#result-count').textContent = count ? 'Найдено: ' + count : 'Ничего не найдено';
  if (!count) {
    const reset = document.createElement('button');
    reset.className = 'button secondary';
    reset.textContent = 'Сбросить поиск';
    reset.addEventListener('click', () => {
      $('#query').value = '';
      setFilter(0);
      $('#query').focus();
    });
    result.append(reset);
  }
}

function setFilter(index) {
  filter = index;
  $$('#filters button').forEach((button, i) => button.setAttribute('aria-pressed', i === index));
  renderCatalog();
}

function showDetail(path) {
  const {label, group} = catalogEntries.get(path);
  const index = groups.indexOf(group);
  const presentation = servicePresentation(path, {group});
  $('#detail-title').textContent = label;
  $('#detail-description').textContent = presentation.description;
  $('#service-zone').textContent = presentation.zone;
  const related = $('#related');
  related.replaceChildren();
  const neighbors = group.entries.filter(([, entryPath]) => entryPath !== path);
  if (!neighbors.length) return presentation;
  const heading = document.createElement('h3');
  heading.textContent = index < 0 ? 'Услуги по марке' : group.name;
  const list = document.createElement('ul');
  list.className = 'services-list';
  for (const [title, entryPath] of neighbors) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = '#service' + entryPath;
    link.textContent = title;
    link.insertAdjacentHTML('beforeend', icon('arrow'));
    item.append(link);
    list.append(item);
  }
  related.append(heading, list);
  return presentation;
}

function route(shouldFocus) {
  const requested = location.hash.slice(1);
  const path = requested.startsWith('service/') ? requested.slice(7) : '';
  const next = catalogEntries.has(path) ? 'detail'
    : ['home', 'services', 'works', 'contacts'].includes(requested) ? requested : 'home';
  if (activeView && next === view && next !== 'detail') return;
  const presentation = next === 'detail' ? showDetail(path) : null;
  const old = activeView;
  if (!presentation && view === 'detail') detailPlayer.stop();
  if (next !== 'home' && view === 'home') homeCamera.freeze();
  const entering = document.getElementById(next);
  viewAnimation?.cancel();
  $$('.view').forEach(node => {
    node.hidden = node !== entering;
    node.inert = node !== entering;
  });
  entering.scrollTop = 0;
  if (next === 'home') homeCamera.resume();
  if (presentation) void detailPlayer.play(path, () => {
    $('#service-zone').textContent = 'Иллюстрация недоступна';
  });
  if (old && !reduced.matches && !presentation) {
    if (next === 'contacts' || view === 'contacts') {
      viewAnimation = entering.animate([
        {clipPath: 'inset(0 0 0 100%)'}, {clipPath: 'inset(0 0 0 0)'}
      ], {duration: 650, easing: 'cubic-bezier(.19,1,.22,1)'});
    } else {
      viewAnimation = entering.animate([
        {opacity: .6, transform: 'translateX(12px)'}, {opacity: 1, transform: 'translateX(0)'}
      ], {duration: 270, easing: 'ease-out'});
    }
  }
  $$('.tabs a').forEach(link => {
    if (link.dataset.page === (next === 'detail' ? 'services' : next)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  activeView = entering;
  view = next;
  if (shouldFocus) entering.querySelector('[tabindex="-1"]')?.focus({preventScroll: true});
}

function stepOption(direction) {
  if (view === 'home') {
    const options = [...homeOptions.children];
    const active = options.findIndex(button => button.dataset.path === homeSelection);
    const next = options[Math.max(0, Math.min(options.length - 1, active + direction))];
    if (!next || next.dataset.path === homeSelection) return;
    selectHomeService(next.dataset.path);
  }
  if (view === 'works') selectWork(work + direction);
}
$('.rail-prev').addEventListener('click', () => stepOption(-1));
$('.rail-next').addEventListener('click', () => stepOption(1));

for (const [index, label] of filters.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', () => setFilter(index));
  $('#filters').append(button);
}
for (const [index, item] of works.entries()) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = item.car;
  button.addEventListener('click', () => selectWork(index));
  workButtons.push(button);
  $('#work-options').append(button);
}
$('#query').addEventListener('input', () => setFilter(0));
window.addEventListener('hashchange', () => route(true));
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target.closest('input,textarea,select,button,a') || !['home', 'works'].includes(view)) return;
  const direction = {ArrowLeft:-1,ArrowRight:1}[event.key];
  if (!direction) return;
  event.preventDefault();
  stepOption(direction);
});
$('.config-figure').addEventListener('wheel', event => {
  if (event.ctrlKey || Math.abs(event.deltaY) < 3) return;
  const now = performance.now();
  if (now - lastWheelAt > 180 && now - lastWheel > 550) {
    stepOption(Math.sign(event.deltaY));
    lastWheel = now;
  }
  lastWheelAt = now;
}, {passive: true});
$('.config-figure').addEventListener('touchstart', event => {
  const {clientX, clientY} = event.touches[0];
  touch = event.touches.length === 1 ? [clientX, clientY] : null;
}, {passive: true});
$('.config-figure').addEventListener('touchend', event => {
  if (!touch) return;
  const dx = event.changedTouches[0].clientX - touch[0];
  const dy = event.changedTouches[0].clientY - touch[1];
  touch = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) stepOption(-Math.sign(dx));
}, {passive: true});
setFilter(0);
selectWork(0);
route(false);
